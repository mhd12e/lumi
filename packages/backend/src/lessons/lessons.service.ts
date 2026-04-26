import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ExtractionService } from '../extraction/extraction.service';
import { v4 as uuid } from 'uuid';

@Injectable()
export class LessonsService {
  private readonly logger = new Logger(LessonsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly extraction: ExtractionService,
  ) {}

  async findByClass(classId: string, userId: string) {
    await this.verifyClassAccess(classId, userId);
    return this.prisma.lesson.findMany({
      where: { classId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { adaptations: true } },
      },
    });
  }

  async findById(id: string, userId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        class: true,
        adaptations: true,
      },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');
    await this.verifyClassAccess(lesson.classId, userId);
    return lesson;
  }

  async uploadFile(classId: string, userId: string, file: Express.Multer.File) {
    await this.verifyClassAccess(classId, userId);

    // Store file in MinIO
    const ext = file.originalname.split('.').pop();
    const key = `lessons/${uuid()}.${ext}`;
    await this.storage.upload(key, file.buffer, file.mimetype);
    const fileUrl = key;

    // Create lesson record
    const lesson = await this.prisma.lesson.create({
      data: {
        classId,
        teacherId: userId,
        title: file.originalname.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '),
        originalFileUrl: fileUrl,
        status: 'UPLOADED',
      },
    });

    // Run extraction (synchronous for now, will move to BullMQ queue later)
    try {
      await this.prisma.lesson.update({
        where: { id: lesson.id },
        data: { status: 'EXTRACTING' },
      });

      const extracted = await this.extraction.extract(file.buffer, file.mimetype, file.originalname);

      const updated = await this.prisma.lesson.update({
        where: { id: lesson.id },
        data: {
          title: extracted.title || lesson.title,
          extractedContent: extracted as any,
          status: 'EXTRACTED',
        },
      });

      return updated;
    } catch (error) {
      this.logger.error(`Extraction failed for lesson ${lesson.id}: ${error}`);
      await this.prisma.lesson.update({
        where: { id: lesson.id },
        data: { status: 'UPLOADED' },
      });
      throw error;
    }
  }

  async createFromText(classId: string, userId: string, data: { title: string; text: string }) {
    await this.verifyClassAccess(classId, userId);

    const buffer = Buffer.from(data.text, 'utf-8');
    const extracted = await this.extraction.extract(buffer, 'text/plain', data.title);

    return this.prisma.lesson.create({
      data: {
        classId,
        teacherId: userId,
        title: data.title,
        extractedContent: extracted as any,
        status: 'EXTRACTED',
      },
    });
  }

  async getExtraction(id: string, userId: string) {
    const lesson = await this.findById(id, userId);
    return {
      id: lesson.id,
      classId: lesson.classId,
      title: lesson.title,
      status: lesson.status,
      extractedContent: lesson.extractedContent,
    };
  }

  async updateExtraction(id: string, userId: string, data: { title?: string; extractedContent?: any }) {
    const lesson = await this.findById(id, userId);
    return this.prisma.lesson.update({
      where: { id: lesson.id },
      data: {
        ...(data.title && { title: data.title }),
        ...(data.extractedContent && { extractedContent: data.extractedContent }),
      },
    });
  }

  async remove(id: string, userId: string) {
    const lesson = await this.findById(id, userId);
    if (lesson.originalFileUrl) {
      await this.storage.delete(lesson.originalFileUrl).catch(() => {});
    }
    await this.prisma.lesson.delete({ where: { id } });
    return { deleted: true };
  }

  private async verifyClassAccess(classId: string, userId: string) {
    const cls = await this.prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundException('Class not found');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.schoolId !== cls.schoolId) {
      throw new ForbiddenException('Access denied');
    }
  }
}
