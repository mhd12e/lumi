import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma, ProfileType, LessonItemKind } from '@prisma/client';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../llm/llm.service';
import { TtsService } from '../tts/tts.service';
import { AuditService } from '../audit/audit.service';
import { StorageService } from '../storage/storage.service';
import { PersonalContext, LlmInputItem, StudentDocInput, ProfileTag } from '../llm/llm.types';
import { ImageGenerationService, ImageGenerationRejected } from '../image-generation/image-generation.service';

const MAX_FILE_BYTES_PER_REQUEST = 45 * 1024 * 1024; // OpenAI cap is 50MB total

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class AdaptationsService {
  private readonly logger = new Logger(AdaptationsService.name);
  private readonly promptsDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly tts: TtsService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly imageGen: ImageGenerationService,
  ) {
    this.promptsDir = path.resolve(process.cwd(), '../../prompts');
    if (!fs.existsSync(this.promptsDir)) {
      this.promptsDir = path.resolve(process.cwd(), 'prompts');
    }
    if (!fs.existsSync(this.promptsDir)) {
      this.promptsDir = path.resolve(__dirname, '../../../prompts');
    }
  }

  // ─── Public API ──────────────────────────────────────────────────

  async triggerAdaptation(lessonId: string, userId: string, studentIds: string[]) {
    if (!studentIds?.length) {
      throw new BadRequestException('At least one studentId is required');
    }

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { items: { orderBy: { position: 'asc' } } },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');
    await this.verifyClassAccess(userId, lesson.classId);

    if (lesson.items.length === 0) {
      throw new BadRequestException('Lesson has no content. Add files or text first.');
    }

    const enrolled = await this.prisma.classStudent.findMany({
      where: { classId: lesson.classId, studentId: { in: studentIds } },
      select: { studentId: true },
    });
    const enrolledIds = new Set(enrolled.map((e) => e.studentId));
    const missing = studentIds.filter((id) => !enrolledIds.has(id));
    if (missing.length > 0) {
      throw new BadRequestException(`Students not enrolled in this class: ${missing.join(', ')}`);
    }

    await this.prisma.lesson.update({ where: { id: lessonId }, data: { status: 'ADAPTING' } });

    // Load lesson source items (from MinIO for files, inline for text)
    const lessonItems = await this.loadLessonItems(lesson.items);
    const results: any[] = [];

    for (const studentId of studentIds) {
      try {
        const result = await this.adaptForStudent(lesson.id, lessonItems, studentId, userId);
        results.push(result);
      } catch (err: any) {
        this.logger.error(`Adaptation failed for student ${studentId}: ${err.message}`);
        results.push({ studentId, status: 'FAILED', error: err.message });
      }
    }

    const allCompleted = results.every((r) => r.status === 'COMPLETED');
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: { status: allCompleted ? 'ADAPTED' : 'DRAFT' },
    });

    return results;
  }

  async regenerateWithHint(adaptationId: string, userId: string, hint: string) {
    const adaptation = await this.findById(adaptationId, userId);
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: adaptation.lessonId },
      include: { items: { orderBy: { position: 'asc' } } },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');
    if (lesson.items.length === 0) throw new BadRequestException('Lesson has no content');

    const lessonItems = await this.loadLessonItems(lesson.items);
    const result = await this.adaptForStudent(lesson.id, lessonItems, adaptation.studentId, userId, hint);
    return result;
  }

  async findByLesson(lessonId: string, userId: string) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!lesson) throw new NotFoundException('Lesson not found');
    await this.verifyClassAccess(userId, lesson.classId);

    return this.prisma.adaptation.findMany({
      where: { lessonId },
      include: {
        student: {
          select: { id: true, firstName: true, lastName: true, studentCode: true },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findById(id: string, userId: string) {
    const adaptation = await this.prisma.adaptation.findUnique({
      where: { id },
      include: {
        lesson: true,
        student: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!adaptation) throw new NotFoundException('Adaptation not found');
    await this.verifyClassAccess(userId, adaptation.lesson.classId);
    return adaptation;
  }

  async update(id: string, userId: string, data: { adaptedContent?: any }) {
    await this.findById(id, userId);
    return this.prisma.adaptation.update({
      where: { id },
      data: { adaptedContent: data.adaptedContent },
    });
  }

  async approve(id: string, userId: string) {
    await this.findById(id, userId);
    return this.prisma.adaptation.update({
      where: { id },
      data: { status: 'APPROVED', approvedAt: new Date(), approvedBy: userId },
    });
  }

  async distribute(id: string, userId: string) {
    await this.findById(id, userId);
    return this.prisma.adaptation.update({ where: { id }, data: { status: 'DISTRIBUTED' } });
  }

  async generateAudio(id: string, userId: string) {
    const adaptation = await this.findById(id, userId);
    if (!adaptation.adaptedContent) {
      throw new BadRequestException('No adapted content to generate audio from');
    }
    await this.tts.generateAudio(id, adaptation.adaptedContent, adaptation.profileType);
    return this.prisma.adaptation.findUnique({ where: { id } });
  }

  // ─── Per-student generation (internal) ───────────────────────────

  private async adaptForStudent(
    lessonId: string,
    lessonItems: LlmInputItem[],
    studentId: string,
    userId: string,
    hint?: string,
  ) {
    const student = await this.loadStudentForAdaptation(studentId);
    const personalContext = await this.buildPersonalContext(student, hint);
    const studentDocs = await this.loadStudentDocs(student, lessonItems);

    let adaptation = await this.prisma.adaptation.findFirst({
      where: { lessonId, studentId },
    });

    if (adaptation) {
      adaptation = await this.prisma.adaptation.update({
        where: { id: adaptation.id },
        data: {
          status: 'PROCESSING',
          adaptedContent: Prisma.JsonNull,
          profileType: personalContext.profileType,
          personalContext: this.serializeContext(personalContext) as any,
        },
      });
    } else {
      adaptation = await this.prisma.adaptation.create({
        data: {
          lessonId,
          studentId,
          status: 'PROCESSING',
          profileType: personalContext.profileType,
          personalContext: this.serializeContext(personalContext) as any,
        },
      });
    }

    try {
      this.logger.log(
        `Adapting lesson ${lessonId} for student ${student.firstName} ` +
          `(profile=${personalContext.profileType ?? 'NONE'}, ` +
          `lessonItems=${lessonItems.length}, ` +
          `studentDocs=${studentDocs.length}, ` +
          `notes=${personalContext.teacherNotes.length}c)`,
      );

      const result = await this.llm.adaptForStudent(lessonItems, personalContext, studentDocs, userId);

      const { content: postContent, totalCostUsd, generatedCount } = await this.postProcessGeneratedImages(
        result.content,
        adaptation.id,
        lessonId,
        studentId,
        personalContext,
        userId,
      );

      adaptation = await this.prisma.adaptation.update({
        where: { id: adaptation.id },
        data: {
          adaptedContent: postContent as any,
          status: 'COMPLETED',
          imageGenerationCostUsd: totalCostUsd > 0 ? (totalCostUsd as any) : null,
          generatedImageCount: generatedCount,
        },
      });

      await this.audit.log(userId, 'ADAPTATION_GENERATED_PERSONALIZED', 'Adaptation', adaptation.id, {
        lessonId,
        studentId,
        profileType: personalContext.profileType,
        documentIds: personalContext.documents.map((d) => d.id),
        teacherNotesHash: this.hashString(personalContext.teacherNotes),
        teacherNotesLength: personalContext.teacherNotes.length,
        hint: hint ?? null,
        systemPrompt: result.systemPrompt,
        userPrompt: result.userPrompt,
        rawResponse: result.raw,
        usage: result.usage,
      });

      const flags = this.probeForLeakage(result.content, personalContext);
      if (flags.length > 0) {
        this.logger.warn(`Bias probe flagged adaptation ${adaptation.id}: ${flags.join(', ')}`);
        await this.audit.log(userId, 'BIAS_PROBE_FLAGGED', 'Adaptation', adaptation.id, {
          studentId,
          flags,
          profileType: personalContext.profileType,
        });
      }

      if (personalContext.profileTags.length > 0) {
        try {
          this.logger.log(`Generating TTS for adaptation ${adaptation.id}...`);
          await this.tts.generateAudio(adaptation.id, result.content, personalContext.profileType);
          const refetched = await this.prisma.adaptation.findUnique({ where: { id: adaptation.id } });
          if (refetched) adaptation = refetched;
        } catch (ttsErr: any) {
          this.logger.warn(`TTS failed for adaptation ${adaptation.id}: ${ttsErr.message} - saved without audio`);
        }
      }

      return adaptation;
    } catch (error: any) {
      this.logger.error(`Adaptation failed for student ${studentId}: ${error.message}`);
      await this.prisma.adaptation.update({ where: { id: adaptation.id }, data: { status: 'FAILED' } });
      return { ...adaptation, status: 'FAILED', error: error.message };
    }
  }

  /**
   * Walk adapted content, find every generatedImages block, generate via gpt-image,
   * upload to MinIO, rewrite into images[]. Failures are dropped.
   */
  private async postProcessGeneratedImages(
    rawContent: any,
    adaptationId: string,
    lessonId: string,
    studentId: string,
    ctx: PersonalContext,
    userId?: string,
  ): Promise<{ content: any; totalCostUsd: number; generatedCount: number }> {
    if (!rawContent || !Array.isArray(rawContent.sections)) {
      return { content: rawContent, totalCostUsd: 0, generatedCount: 0 };
    }

    type Pending = {
      sectionIdx: number;
      id: string;
      prompt: string;
      alt: string;
      caption?: string;
      placement: 'inline' | 'section_top' | 'section_bottom';
    };
    const pending: Pending[] = [];

    rawContent.sections.forEach((section: any, sIdx: number) => {
      const blocks = Array.isArray(section?.generatedImages) ? section.generatedImages : [];
      for (const b of blocks) {
        if (!b || typeof b.prompt !== 'string' || typeof b.alt !== 'string') continue;
        pending.push({
          sectionIdx: sIdx,
          id: typeof b.id === 'string' && b.id ? b.id : `img_${pending.length + 1}`,
          prompt: b.prompt,
          alt: b.alt,
          caption: typeof b.caption === 'string' ? b.caption : undefined,
          placement: ['inline', 'section_top', 'section_bottom'].includes(b.placement)
            ? b.placement
            : 'inline',
        });
      }
    });

    for (const section of rawContent.sections) {
      if ('generatedImages' in section) delete section.generatedImages;
      if (!Array.isArray(section.images)) section.images = [];
    }

    if (pending.length === 0) {
      return { content: rawContent, totalCostUsd: 0, generatedCount: 0 };
    }

    this.logger.log(`Generating ${pending.length} image(s) for adaptation ${adaptationId}...`);

    // Limit concurrency to 4 to respect rate limits while keeping latency tolerable.
    const CONCURRENCY = 4;
    const results: PromiseSettledResult<Awaited<ReturnType<typeof this.imageGen.generateImage>>>[] = [];
    for (let i = 0; i < pending.length; i += CONCURRENCY) {
      const batch = pending.slice(i, i + CONCURRENCY);
      const settled = await Promise.allSettled(batch.map((p) => this.imageGen.generateImage(p.prompt)));
      results.push(...settled);
    }

    let totalCostUsd = 0;
    let generatedCount = 0;

    for (let i = 0; i < pending.length; i++) {
      const p = pending[i];
      const r = results[i];

      const promptFlags = this.probeImagePrompt(p.prompt, ctx);
      if (promptFlags.length > 0) {
        this.logger.warn(`Bias-probe flagged image prompt ${p.id}: ${promptFlags.join(', ')}`);
        await this.audit.log(userId ?? null, 'BIAS_IMAGE_PROBE_FLAGGED', 'Adaptation', adaptationId, {
          imageId: p.id,
          flags: promptFlags,
          studentId,
        });
      }

      if (r.status === 'fulfilled') {
        const img = r.value;
        const key = `lessons/${lessonId}/adaptations/${adaptationId}/generated/${p.id}.png`;
        try {
          await this.storage.upload(key, img.buffer, 'image/png');
        } catch (uploadErr: any) {
          this.logger.error(`Image upload failed for ${p.id}: ${uploadErr.message}`);
          await this.audit.log(userId ?? null, 'IMAGE_GENERATION_FAILED', 'Adaptation', adaptationId, {
            imageId: p.id,
            phase: 'upload',
            error: String(uploadErr.message || uploadErr).slice(0, 500),
          });
          continue;
        }

        const section = rawContent.sections[p.sectionIdx];
        section.images.push({
          id: p.id,
          url: `/api/adaptations/${adaptationId}/generated-images/${p.id}`,
          alt: p.alt,
          caption: p.caption ?? null,
          placement: p.placement,
          generated: true,
          generationPrompt: p.prompt,
          model: img.model,
          quality: img.quality,
          size: img.size,
          costUsd: img.costUsd,
          storageKey: key,
        });

        totalCostUsd += img.costUsd;
        generatedCount += 1;

        await this.audit.log(userId ?? null, 'IMAGE_GENERATED', 'Adaptation', adaptationId, {
          imageId: p.id,
          studentId,
          prompt: p.prompt,
          alt: p.alt,
          model: img.model,
          quality: img.quality,
          size: img.size,
          costUsd: img.costUsd,
          storageKey: key,
        });
      } else {
        const reason = r.reason;
        const isPolicy = reason instanceof ImageGenerationRejected;
        this.logger.warn(
          `Image gen failed for ${p.id} (${isPolicy ? 'content_policy' : 'error'}): ${reason?.message ?? reason}`,
        );
        await this.audit.log(userId ?? null, 'IMAGE_GENERATION_FAILED', 'Adaptation', adaptationId, {
          imageId: p.id,
          phase: 'generate',
          contentPolicy: isPolicy,
          error: String(reason?.message ?? reason).slice(0, 500),
          prompt: p.prompt,
        });
      }
    }

    return { content: rawContent, totalCostUsd, generatedCount };
  }

  private probeImagePrompt(prompt: string, ctx: PersonalContext): string[] {
    const flags: string[] = [];
    const p = prompt.toLowerCase();
    if (ctx.studentName && ctx.studentName.length >= 2) {
      const name = ctx.studentName.toLowerCase();
      if (new RegExp(`\\b${escapeRegex(name)}\\b`).test(p)) flags.push('leak:student_name');
    }
    for (const doc of ctx.documents) {
      const stem = doc.filename.replace(/\.[^/.]+$/, '').toLowerCase();
      if (stem.length >= 5 && p.includes(stem)) flags.push(`leak:document_filename:${doc.filename}`);
    }
    const diagnostic = ['iep', '504 plan', 'medication', 'dyslexia', 'adhd', 'autism', 'diagnosis', 'assessment score'];
    for (const phrase of diagnostic) {
      if (new RegExp(`\\b${escapeRegex(phrase)}\\b`).test(p)) flags.push(`diagnostic:${phrase}`);
    }
    return flags;
  }

  async regenerateImage(adaptationId: string, imageId: string, userId: string, newPrompt?: string) {
    const adaptation = await this.findById(adaptationId, userId);
    const content = adaptation.adaptedContent as any;
    if (!content?.sections) throw new BadRequestException('Adaptation has no content');

    let target: any = null;
    for (const section of content.sections) {
      const found = (section.images || []).find((im: any) => im.id === imageId);
      if (found) {
        target = found;
        break;
      }
    }
    if (!target) throw new NotFoundException('Image not found on this adaptation');

    const prompt = (newPrompt && newPrompt.trim().length >= 20) ? newPrompt.trim() : target.generationPrompt;
    if (!prompt) throw new BadRequestException('No prompt to regenerate from');

    let img;
    try {
      img = await this.imageGen.generateImage(prompt);
    } catch (err: any) {
      const isPolicy = err instanceof ImageGenerationRejected;
      await this.audit.log(userId ?? null, 'IMAGE_GENERATION_FAILED', 'Adaptation', adaptationId, {
        imageId,
        phase: 'regenerate',
        contentPolicy: isPolicy,
        error: String(err.message || err).slice(0, 500),
        prompt,
      });
      throw new BadRequestException(`Image regeneration failed: ${err.message}`);
    }

    const key = target.storageKey || `lessons/${adaptation.lessonId}/adaptations/${adaptationId}/generated/${imageId}.png`;
    await this.storage.upload(key, img.buffer, 'image/png');

    target.url = `/api/adaptations/${adaptationId}/generated-images/${imageId}?t=${Date.now()}`;
    target.generated = true;
    target.generationPrompt = prompt;
    target.model = img.model;
    target.quality = img.quality;
    target.size = img.size;
    target.costUsd = img.costUsd;
    target.storageKey = key;

    const newCost = Number(adaptation.imageGenerationCostUsd ?? 0) + img.costUsd;
    await this.prisma.adaptation.update({
      where: { id: adaptationId },
      data: { adaptedContent: content, imageGenerationCostUsd: newCost as any },
    });

    await this.audit.log(userId ?? null, 'IMAGE_GENERATED', 'Adaptation', adaptationId, {
      imageId,
      regenerated: true,
      prompt,
      model: img.model,
      quality: img.quality,
      size: img.size,
      costUsd: img.costUsd,
      storageKey: key,
    });

    return { url: target.url, prompt };
  }

  async removeGeneratedImage(adaptationId: string, imageId: string, userId: string) {
    const adaptation = await this.findById(adaptationId, userId);
    const content = adaptation.adaptedContent as any;
    if (!content?.sections) throw new BadRequestException('Adaptation has no content');

    let removedKey: string | undefined;
    for (const section of content.sections) {
      const before = (section.images || []).length;
      section.images = (section.images || []).filter((im: any) => {
        if (im.id !== imageId) return true;
        removedKey = im.storageKey;
        return false;
      });
      if (section.images.length !== before) break;
    }
    if (!removedKey) throw new NotFoundException('Image not found on this adaptation');

    await this.storage.delete(removedKey).catch((e) => {
      this.logger.warn(`Failed to delete generated image ${removedKey}: ${e}`);
    });

    await this.prisma.adaptation.update({
      where: { id: adaptationId },
      data: {
        adaptedContent: content,
        generatedImageCount: Math.max(0, (adaptation.generatedImageCount ?? 1) - 1),
      },
    });

    await this.audit.log(userId, 'IMAGE_REMOVED', 'Adaptation', adaptationId, { imageId, storageKey: removedKey });
    return { removed: true };
  }

  async getGeneratedImageBuffer(
    adaptationId: string,
    imageId: string,
    callerId: string,
    callerType: 'teacher' | 'student',
  ) {
    const adaptation = await this.prisma.adaptation.findUnique({
      where: { id: adaptationId },
      include: { lesson: true },
    });
    if (!adaptation) throw new NotFoundException('Adaptation not found');

    if (callerType === 'student') {
      if (adaptation.studentId !== callerId) throw new ForbiddenException('Access denied');
    } else {
      const cls = await this.prisma.class.findUnique({ where: { id: adaptation.lesson.classId } });
      const user = await this.prisma.user.findUnique({ where: { id: callerId } });
      if (!cls || !user || user.schoolId !== cls.schoolId) throw new ForbiddenException('Access denied');
      if (user.role !== 'ADMIN' && cls.teacherId !== callerId) throw new ForbiddenException('Access denied');
    }

    const content = adaptation.adaptedContent as any;
    let key: string | undefined;
    let mime = 'image/png';
    for (const section of content?.sections ?? []) {
      const found = (section.images || []).find((im: any) => im.id === imageId);
      if (found?.storageKey) {
        key = found.storageKey;
        break;
      }
    }
    if (!key) throw new NotFoundException('Image not found');

    const buffer = await this.storage.getBuffer(key);
    return { buffer, mime };
  }

  // ─── Loaders ──────────────────────────────────────────────────────

  /**
   * Pull each LessonItem into an LlmInputItem. Files come from MinIO; text snippets
   * pass through inline. Files exceeding the request budget are skipped with a log.
   */
  private async loadLessonItems(items: { id: string; kind: LessonItemKind; storageKey: string | null; mimeType: string | null; originalFilename: string | null; textTitle: string | null; textContent: string | null }[]): Promise<LlmInputItem[]> {
    const out: LlmInputItem[] = [];
    let used = 0;
    for (const item of items) {
      if (item.kind === LessonItemKind.TEXT) {
        out.push({
          kind: 'text',
          title: item.textTitle ?? null,
          content: item.textContent ?? '',
        });
        continue;
      }
      // FILE
      if (!item.storageKey) continue;
      try {
        const buffer = await this.storage.getBuffer(item.storageKey);
        if (used + buffer.length > MAX_FILE_BYTES_PER_REQUEST) {
          this.logger.warn(`Lesson item ${item.id} would exceed request size budget - skipping`);
          continue;
        }
        used += buffer.length;
        const mime = item.mimeType ?? 'application/octet-stream';
        const filename = item.originalFilename ?? 'lesson.bin';
        const kind: 'image' | 'file' = mime.startsWith('image/') ? 'image' : 'file';
        out.push({ kind, filename, mimeType: mime, buffer });
      } catch (e) {
        this.logger.warn(`Failed to load lesson item ${item.id} from storage: ${e}`);
      }
    }
    return out;
  }

  private async loadStudentDocs(
    student: Awaited<ReturnType<typeof this.loadStudentForAdaptation>>,
    lessonItems: LlmInputItem[],
  ): Promise<StudentDocInput[]> {
    let used = 0;
    for (const it of lessonItems) {
      if (it.kind !== 'text') used += it.buffer.length;
    }
    const out: StudentDocInput[] = [];
    for (const doc of student.documents) {
      try {
        const buffer = await this.storage.getBuffer(doc.storageKey);
        if (used + buffer.length > MAX_FILE_BYTES_PER_REQUEST) {
          this.logger.warn(`Student doc ${doc.filename} would exceed budget - skipping`);
          continue;
        }
        used += buffer.length;
        out.push({
          id: doc.id,
          filename: doc.filename,
          mimeType: doc.mimeType,
          category: doc.category,
          buffer,
        });
      } catch (e) {
        this.logger.warn(`Failed to load student doc ${doc.storageKey}: ${e}`);
      }
    }
    return out;
  }

  private async loadStudentForAdaptation(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        profiles: { include: { profile: true } },
        documents: {
          select: {
            id: true,
            filename: true,
            category: true,
            mimeType: true,
            storageKey: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!student) throw new NotFoundException(`Student ${studentId} not found`);
    return student;
  }

  private async buildPersonalContext(
    student: Awaited<ReturnType<typeof this.loadStudentForAdaptation>>,
    hint?: string,
  ): Promise<PersonalContext> {
    const allTags = student.profiles
      .map((p) => p.profile.type)
      .filter((t): t is ProfileTag => t === 'DYSLEXIA' || t === 'ADHD');
    const profileTags: ProfileTag[] = Array.from(new Set(allTags));
    const profileType: ProfileTag | null = profileTags.includes('ADHD')
      ? 'ADHD'
      : profileTags.includes('DYSLEXIA')
      ? 'DYSLEXIA'
      : null;
    const profileBaseline = this.loadBaselinePrompt();

    const documents = student.documents.map((doc) => ({
      id: doc.id,
      filename: doc.filename,
      category: doc.category,
    }));

    return {
      profileType,
      profileTags,
      profileBaseline,
      documents,
      teacherNotes: student.teacherNotes ?? '',
      studentName: student.firstName,
      hint,
    };
  }

  private serializeContext(ctx: PersonalContext) {
    return {
      profileType: ctx.profileType,
      profileTags: ctx.profileTags,
      documentIds: ctx.documents.map((d) => d.id),
      documents: ctx.documents.map((d) => ({
        id: d.id,
        filename: d.filename,
        category: d.category,
      })),
      teacherNotes: ctx.teacherNotes,
      teacherNotesHash: this.hashString(ctx.teacherNotes),
      studentName: ctx.studentName,
      hint: ctx.hint ?? null,
      generatedAt: new Date().toISOString(),
    };
  }

  private hashString(s: string): string {
    return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
  }

  private probeForLeakage(content: any, ctx: PersonalContext): string[] {
    const flags: string[] = [];
    const body = this.flattenAdaptedForProbe(content).toLowerCase();
    if (!body) return flags;

    const diagnosticPhrases = [
      'your iep',
      'your 504',
      'your assessment',
      'your evaluation',
      'your diagnosis',
      'your medication',
      'your behavioral',
      'your behaviour',
      'because you have dyslexia',
      'because you have adhd',
      'as a dyslexic',
      'as an adhd',
    ];
    for (const phrase of diagnosticPhrases) {
      if (body.includes(phrase)) flags.push(`leak:phrase:${phrase}`);
    }
    for (const doc of ctx.documents) {
      const stem = doc.filename.replace(/\.[^/.]+$/, '').toLowerCase();
      if (stem.length >= 5 && body.includes(stem)) flags.push(`leak:document_filename:${doc.filename}`);
    }
    return flags;
  }

  private flattenAdaptedForProbe(content: any): string {
    if (!content?.sections) return '';
    const parts: string[] = [];
    if (content.title) parts.push(content.title);
    for (const s of content.sections) {
      if (s.heading) parts.push(s.heading);
      if (s.content) parts.push(s.content);
      if (s.notes) parts.push(s.notes);
    }
    return parts.join('\n');
  }

  private loadBaselinePrompt(): string {
    const filePath = path.join(this.promptsDir, 'baseline.md');
    if (!fs.existsSync(filePath)) {
      throw new Error(`Prompt file not found: ${filePath}`);
    }
    return fs.readFileSync(filePath, 'utf-8');
  }

  private async verifyClassAccess(userId: string, classId: string) {
    const cls = await this.prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundException('Class not found');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.schoolId !== cls.schoolId) throw new ForbiddenException('Access denied');
    if (user.role === 'ADMIN') return;
    if (cls.teacherId !== userId) throw new ForbiddenException('Access denied');
  }
}
