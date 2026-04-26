import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { Prisma, ProfileType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../llm/llm.service';
import { TtsService } from '../tts/tts.service';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class AdaptationsService {
  private readonly logger = new Logger(AdaptationsService.name);
  private readonly promptsDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly tts: TtsService,
  ) {
    // Resolve prompts directory — works in both dev and Docker
    this.promptsDir = path.resolve(process.cwd(), '../../prompts');
    if (!fs.existsSync(this.promptsDir)) {
      this.promptsDir = path.resolve(process.cwd(), 'prompts');
    }
    if (!fs.existsSync(this.promptsDir)) {
      this.promptsDir = path.resolve(__dirname, '../../../prompts');
    }
  }

  async triggerAdaptation(
    lessonId: string,
    userId: string,
    profileTypes: string[],
  ) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!lesson) throw new NotFoundException('Lesson not found');
    await this.verifyAccess(userId, lesson.classId);

    if (!lesson.extractedContent) {
      throw new Error('Lesson has no extracted content — extract first');
    }

    // Update lesson status
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: { status: 'ADAPTING' },
    });

    // Flatten extracted content to readable text
    const contentText = this.flattenContent(lesson.extractedContent as any);

    const results: any[] = [];

    for (const profileType of profileTypes) {
      // Create or find existing adaptation record
      let adaptation = await this.prisma.adaptation.findFirst({
        where: { lessonId, profileType: profileType as ProfileType },
      });

      if (adaptation) {
        // Re-adapt: update existing
        adaptation = await this.prisma.adaptation.update({
          where: { id: adaptation.id },
          data: { status: 'PROCESSING', adaptedContent: Prisma.JsonNull },
        });
      } else {
        adaptation = await this.prisma.adaptation.create({
          data: {
            lessonId,
            profileType: profileType as ProfileType,
            status: 'PROCESSING',
          },
        });
      }

      try {
        // Load prompt template
        const systemPrompt = this.loadPrompt(profileType);

        // Call LLM
        this.logger.log(`Adapting lesson ${lessonId} for ${profileType}...`);
        const { content } = await this.llm.generateAdaptation(
          systemPrompt,
          contentText,
          profileType,
          userId,
        );

        // Store result
        adaptation = await this.prisma.adaptation.update({
          where: { id: adaptation.id },
          data: {
            adaptedContent: content,
            status: 'COMPLETED',
          },
        });

        this.logger.log(`Adaptation completed for ${profileType}`);

        // Auto-generate TTS audio for profiles that need it (not HEARING)
        if (profileType !== 'HEARING') {
          try {
            const ttsText = this.tts.flattenContentForTts(content);
            if (ttsText.length > 0) {
              this.logger.log(`Generating TTS for ${profileType}...`);
              await this.tts.generateAudio(
                adaptation.id,
                ttsText,
                profileType,
              );
              // ElevenLabs returns audio + alignment in one call — already stored on adaptation
              adaptation = await this.prisma.adaptation.findUnique({ where: { id: adaptation.id } }) as any;
              this.logger.log(`TTS completed for ${profileType}`);
            }
          } catch (ttsErr: any) {
            this.logger.warn(`TTS failed for ${profileType}: ${ttsErr.message} — adaptation saved without audio`);
          }
        }

        results.push(adaptation);
      } catch (error: any) {
        this.logger.error(`Adaptation failed for ${profileType}: ${error.message}`);
        await this.prisma.adaptation.update({
          where: { id: adaptation!.id },
          data: { status: 'FAILED' },
        });
        results.push({ ...adaptation!, status: 'FAILED', error: error.message });
      }
    }

    // Update lesson status
    const allCompleted = results.every((r) => r.status === 'COMPLETED');
    await this.prisma.lesson.update({
      where: { id: lessonId },
      data: { status: allCompleted ? 'ADAPTED' : 'EXTRACTED' },
    });

    return results;
  }

  async findByLesson(lessonId: string, userId: string) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!lesson) throw new NotFoundException('Lesson not found');
    await this.verifyAccess(userId, lesson.classId);

    return this.prisma.adaptation.findMany({
      where: { lessonId },
      orderBy: { profileType: 'asc' },
    });
  }

  async findById(id: string, userId: string) {
    const adaptation = await this.prisma.adaptation.findUnique({
      where: { id },
      include: { lesson: true },
    });
    if (!adaptation) throw new NotFoundException('Adaptation not found');
    await this.verifyAccess(userId, adaptation.lesson.classId);
    return adaptation;
  }

  async update(id: string, userId: string, data: { adaptedContent?: any }) {
    const adaptation = await this.findById(id, userId);
    return this.prisma.adaptation.update({
      where: { id },
      data: {
        adaptedContent: data.adaptedContent,
      },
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
      throw new Error('No adapted content to generate audio from');
    }
    if (adaptation.profileType === 'HEARING') {
      throw new Error('Hearing impairment profile does not use TTS');
    }

    const text = this.tts.flattenContentForTts(adaptation.adaptedContent);
    await this.tts.generateAudio(id, text, adaptation.profileType);
    const updated = await this.prisma.adaptation.findUnique({ where: { id } });
    return updated;
  }

  private loadPrompt(profileType: string): string {
    const profileMap: Record<string, string> = {
      DYSLEXIA: 'dyslexia.md',
      ADHD: 'adhd.md',
      AUTISM: 'autism.md',
      ESL: 'esl.md',
      VISUAL: 'visual-impairment.md',
      HEARING: 'hearing-impairment.md',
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
      for (const para of section.paragraphs || []) {
        parts.push(para + '\n');
      }
      for (const list of section.lists || []) {
        for (const item of list) {
          parts.push(`- ${item}`);
        }
        parts.push('');
      }
    }
    return parts.join('\n');
  }

  private async verifyAccess(userId: string, classId: string) {
    const cls = await this.prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundException('Class not found');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.schoolId !== cls.schoolId) {
      throw new ForbiddenException('Access denied');
    }
  }
}
