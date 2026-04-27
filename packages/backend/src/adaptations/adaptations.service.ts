import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma, ProfileType, Student } from '@prisma/client';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../llm/llm.service';
import { TtsService } from '../tts/tts.service';
import { AuditService } from '../audit/audit.service';
import { StorageService } from '../storage/storage.service';
import { PersonalContext, InputFile, StudentDocFile } from '../llm/llm.types';

const DOC_TEXT_TRUNCATION_CHARS = 2000;
const MAX_FILE_BYTES_PER_REQUEST = 45 * 1024 * 1024; // OpenAI cap is 50MB total — leave headroom

const EXT_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  txt: 'text/plain',
  md: 'text/markdown',
  rtf: 'application/rtf',
  odt: 'application/vnd.oasis.opendocument.text',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ppt: 'application/vnd.ms-powerpoint',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  html: 'text/html',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

function mimeFromUrl(url: string): string {
  const ext = (url.split('.').pop() || '').toLowerCase();
  return EXT_TO_MIME[ext] || 'application/octet-stream';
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

    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!lesson) throw new NotFoundException('Lesson not found');
    await this.verifyClassAccess(userId, lesson.classId);

    if (!lesson.extractedContent && !lesson.originalFileUrl) {
      throw new BadRequestException('Lesson has no content. Upload a file or paste text first.');
    }

    // Validate every studentId is enrolled in the lesson's class
    const enrolled = await this.prisma.classStudent.findMany({
      where: { classId: lesson.classId, studentId: { in: studentIds } },
      select: { studentId: true },
    });
    const enrolledIds = new Set(enrolled.map((e) => e.studentId));
    const missing = studentIds.filter((id) => !enrolledIds.has(id));
    if (missing.length > 0) {
      throw new BadRequestException(
        `Students not enrolled in this class: ${missing.join(', ')}`,
      );
    }

    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: { status: 'ADAPTING' },
    });

    const lessonText = this.flattenContent(lesson.extractedContent as any);
    const lessonFile = await this.loadLessonFile(lesson.originalFileUrl, lesson.title);
    const results: any[] = [];

    for (const studentId of studentIds) {
      try {
        const result = await this.adaptForStudent(lesson.id, lessonText, lessonFile, studentId, userId);
        results.push(result);
      } catch (err: any) {
        this.logger.error(`Adaptation failed for student ${studentId}: ${err.message}`);
        results.push({ studentId, status: 'FAILED', error: err.message });
      }
    }

    const allCompleted = results.every((r) => r.status === 'COMPLETED');
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: { status: allCompleted ? 'ADAPTED' : 'EXTRACTED' },
    });

    return results;
  }

  async regenerateWithHint(
    adaptationId: string,
    userId: string,
    hint: string,
  ) {
    const adaptation = await this.findById(adaptationId, userId);
    const lesson = adaptation.lesson;
    if (!lesson?.extractedContent && !lesson?.originalFileUrl) {
      throw new BadRequestException('Lesson has no content');
    }

    const lessonText = this.flattenContent(lesson.extractedContent as any);
    const lessonFile = await this.loadLessonFile(lesson.originalFileUrl, lesson.title);
    const result = await this.adaptForStudent(
      lesson.id,
      lessonText,
      lessonFile,
      adaptation.studentId,
      userId,
      hint,
    );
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
      data: {
        status: 'APPROVED',
        approvedAt: new Date(),
        approvedBy: userId,
      },
    });
  }

  async distribute(id: string, userId: string) {
    await this.findById(id, userId);
    return this.prisma.adaptation.update({
      where: { id },
      data: { status: 'DISTRIBUTED' },
    });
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
    lessonText: string,
    lessonFile: InputFile | null,
    studentId: string,
    userId: string,
    hint?: string,
  ) {
    const student = await this.loadStudentForAdaptation(studentId);
    const personalContext = await this.buildPersonalContext(student, hint);
    const studentDocFiles = await this.loadStudentDocFiles(student, lessonFile);

    // Upsert the per-(lesson, student) adaptation row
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
          `lessonFile=${lessonFile ? lessonFile.filename : 'none'}, ` +
          `docFiles=${studentDocFiles.filter((d) => d.hasFile).length}, ` +
          `notes=${personalContext.teacherNotes.length}c)`,
      );

      const result = await this.llm.adaptForStudent(
        lessonFile,
        lessonText,
        personalContext,
        studentDocFiles,
        userId,
      );

      adaptation = await this.prisma.adaptation.update({
        where: { id: adaptation.id },
        data: {
          adaptedContent: result.content as any,
          status: 'COMPLETED',
        },
      });

      // Audit the full prompt/response + the IDs of documents fed in + a hash of the notes.
      // Hash (not full text) keeps audit storage smaller while preserving "what was the state" provenance.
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

      // Lightweight bias / PII-leak probe on the adapted output. Flags (does not block) suspect adaptations.
      const flags = this.probeForLeakage(result.content, personalContext);
      if (flags.length > 0) {
        this.logger.warn(`Bias probe flagged adaptation ${adaptation.id}: ${flags.join(', ')}`);
        await this.audit.log(userId, 'BIAS_PROBE_FLAGGED', 'Adaptation', adaptation.id, {
          studentId,
          flags,
          profileType: personalContext.profileType,
        });
      }

      // Auto-generate TTS only for DYSLEXIA (the auto-narrate profile)
      if (personalContext.profileType === 'DYSLEXIA') {
        try {
          const ttsText = this.tts.flattenContentForTts(result.content);
          if (ttsText.length > 0) {
            this.logger.log(`Generating TTS for adaptation ${adaptation.id}...`);
            // Pass the full adapted content so TTS captures the narration structure
            await this.tts.generateAudio(adaptation.id, result.content, personalContext.profileType);
            const refetched = await this.prisma.adaptation.findUnique({
              where: { id: adaptation.id },
            });
            if (refetched) adaptation = refetched;
          }
        } catch (ttsErr: any) {
          this.logger.warn(
            `TTS failed for adaptation ${adaptation.id}: ${ttsErr.message} — saved without audio`,
          );
        }
      }

      return adaptation;
    } catch (error: any) {
      this.logger.error(`Adaptation failed for student ${studentId}: ${error.message}`);
      await this.prisma.adaptation.update({
        where: { id: adaptation.id },
        data: { status: 'FAILED' },
      });
      return { ...adaptation, status: 'FAILED', error: error.message };
    }
  }

  /**
   * Load the lesson's original file from MinIO. Returns null if no file is stored
   * (e.g. paste-text lessons). Skipped on size overrun — the LLM falls back to extracted text.
   */
  private async loadLessonFile(
    fileKey: string | null | undefined,
    title: string,
  ): Promise<InputFile | null> {
    if (!fileKey) return null;
    try {
      const buffer = await this.storage.getBuffer(fileKey);
      if (buffer.length > MAX_FILE_BYTES_PER_REQUEST) {
        this.logger.warn(`Lesson file ${fileKey} exceeds size cap — falling back to extracted text`);
        return null;
      }
      const mimeType = mimeFromUrl(fileKey);
      const ext = (fileKey.split('.').pop() || 'bin').toLowerCase();
      const safeName = `${title.replace(/[^a-zA-Z0-9._ -]/g, '').slice(0, 80) || 'lesson'}.${ext}`;
      return { buffer, mimeType, filename: safeName };
    } catch (e) {
      this.logger.warn(`Failed to load lesson file ${fileKey}: ${e}`);
      return null;
    }
  }

  /**
   * Load each of the student's documents from MinIO so they can be attached as input_file.
   * Documents whose file is missing (e.g. seeded fakes with sentinel paths) are still
   * passed along with their extracted text as a fallback.
   *
   * Total request size is bounded — once we exceed the budget (lesson file plus docs),
   * remaining docs fall back to text-only.
   */
  private async loadStudentDocFiles(
    student: Awaited<ReturnType<typeof this.loadStudentForAdaptation>>,
    lessonFile: InputFile | null,
  ): Promise<StudentDocFile[]> {
    let used = lessonFile?.buffer.length ?? 0;
    const out: StudentDocFile[] = [];
    for (const doc of student.documents) {
      const text = this.docTextToString(doc.extractedText);
      const baseDoc: StudentDocFile = {
        buffer: Buffer.alloc(0),
        mimeType: doc.mimeType,
        filename: doc.filename,
        category: doc.category,
        hasFile: false,
        extractedText: text.slice(0, DOC_TEXT_TRUNCATION_CHARS),
      };

      if (!doc.originalFileUrl || doc.originalFileUrl.startsWith('seeded/')) {
        out.push(baseDoc);
        continue;
      }

      try {
        const buffer = await this.storage.getBuffer(doc.originalFileUrl);
        if (used + buffer.length > MAX_FILE_BYTES_PER_REQUEST) {
          this.logger.warn(
            `Doc ${doc.filename} would exceed request size budget — falling back to text excerpt`,
          );
          out.push(baseDoc);
          continue;
        }
        used += buffer.length;
        out.push({ ...baseDoc, buffer, hasFile: true });
      } catch (e) {
        this.logger.warn(`Failed to load student doc ${doc.originalFileUrl}: ${e}`);
        out.push(baseDoc);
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
          where: { extractionStatus: 'COMPLETED' },
          select: {
            id: true,
            filename: true,
            category: true,
            extractedText: true,
            mimeType: true,
            originalFileUrl: true,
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
    // Pick the first assigned profile (DYSLEXIA or ADHD) if any
    const profileType = (student.profiles[0]?.profile.type as ProfileType | undefined) ?? null;
    const profileBaseline = profileType ? this.loadPrompt(profileType) : '';

    const documents = student.documents
      .map((doc) => {
        const text = this.docTextToString(doc.extractedText);
        if (!text) return null;
        return {
          id: doc.id,
          filename: doc.filename,
          category: doc.category,
          extractedText: text.slice(0, DOC_TEXT_TRUNCATION_CHARS),
        };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null);

    return {
      profileType,
      profileBaseline,
      documents,
      teacherNotes: student.teacherNotes ?? '',
      studentName: student.firstName,
      hint,
    };
  }

  private docTextToString(extractedText: any): string {
    if (!extractedText) return '';
    // Image stub: { kind: 'image', note: '...' } — skip
    if (extractedText.kind === 'image') return '';
    // Canonical lesson shape: { title, sections: [{ heading, paragraphs[], lists[] }] }
    if (extractedText.sections) {
      const parts: string[] = [];
      if (extractedText.title) parts.push(extractedText.title);
      for (const section of extractedText.sections) {
        if (section.heading) parts.push(section.heading);
        for (const p of section.paragraphs || []) parts.push(p);
        for (const list of section.lists || []) {
          for (const item of list) parts.push(`- ${item}`);
        }
      }
      return parts.join('\n');
    }
    if (typeof extractedText === 'string') return extractedText;
    return JSON.stringify(extractedText);
  }

  private serializeContext(ctx: PersonalContext) {
    // Snapshot stored on the Adaptation row so the teacher can later see "Why this version?"
    return {
      profileType: ctx.profileType,
      documentIds: ctx.documents.map((d) => d.id),
      documents: ctx.documents.map((d) => ({
        id: d.id,
        filename: d.filename,
        category: d.category,
        excerpt: d.extractedText.slice(0, 400),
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

  /**
   * Lightweight in-line bias / PII-leak probe.
   * Surfaces (does not block) adaptations that may have leaked diagnostic context
   * or document filenames into the student-facing output.
   */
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
      if (stem.length >= 5 && body.includes(stem)) {
        flags.push(`leak:document_filename:${doc.filename}`);
      }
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

  private loadPrompt(profileType: string): string {
    const profileMap: Record<string, string> = {
      DYSLEXIA: 'dyslexia.md',
      ADHD: 'adhd.md',
    };
    const filename = profileMap[profileType];
    if (!filename) throw new Error(`Unknown profile type: ${profileType}`);
    const filePath = path.join(this.promptsDir, filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Prompt file not found: ${filePath}`);
    }
    return fs.readFileSync(filePath, 'utf-8');
  }

  private flattenContent(content: { title?: string; sections?: any[] }): string {
    if (!content) return '';
    const parts: string[] = [];
    if (content.title) parts.push(`Title: ${content.title}\n`);
    for (const section of content.sections || []) {
      if (section.heading) parts.push(`## ${section.heading}\n`);
      for (const para of section.paragraphs || []) parts.push(para + '\n');
      for (const list of section.lists || []) {
        for (const item of list) parts.push(`- ${item}`);
        parts.push('');
      }
    }
    return parts.join('\n');
  }

  // ─── Authorization ──────────────────────────────────────────────
  // Teachers must teach the class; admins have school-wide access.
  private async verifyClassAccess(userId: string, classId: string) {
    const cls = await this.prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundException('Class not found');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.schoolId !== cls.schoolId) {
      throw new ForbiddenException('Access denied');
    }
    if (user.role === 'ADMIN') return;
    if (cls.teacherId !== userId) {
      throw new ForbiddenException('Access denied');
    }
  }
}
