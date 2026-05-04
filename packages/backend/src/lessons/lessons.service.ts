import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { LessonItemKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { v4 as uuid } from 'uuid';

const MAX_LESSON_FILE_BYTES = 50 * 1024 * 1024; // OpenAI per-file cap

@Injectable()
export class LessonsService {
  private readonly logger = new Logger(LessonsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  // ─── Lesson CRUD ──────────────────────────────────────────────────

  async findByClass(classId: string, userId: string) {
    await this.verifyClassAccess(classId, userId);
    return this.prisma.lesson.findMany({
      where: { classId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { adaptations: true, items: true } },
      },
    });
  }

  async findById(id: string, userId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id },
      include: {
        class: true,
        items: { orderBy: { position: 'asc' } },
        adaptations: true,
      },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');
    await this.verifyClassAccess(lesson.classId, userId);
    return lesson;
  }

  async create(classId: string, userId: string, data: { title: string; description?: string }) {
    await this.verifyClassAccess(classId, userId);
    if (!data.title?.trim()) {
      throw new BadRequestException('Title is required');
    }
    return this.prisma.lesson.create({
      data: {
        classId,
        teacherId: userId,
        title: data.title.trim(),
        description: data.description?.trim() ?? '',
      },
    });
  }

  async update(
    id: string,
    userId: string,
    data: { title?: string; description?: string },
  ) {
    const lesson = await this.findById(id, userId);
    return this.prisma.lesson.update({
      where: { id: lesson.id },
      data: {
        ...(data.title && { title: data.title.trim() }),
        ...(data.description !== undefined && { description: data.description.trim() }),
      },
    });
  }

  async remove(id: string, userId: string) {
    const lesson = await this.findById(id, userId);
    // Delete all stored objects; DB cascade handles row deletion.
    for (const item of lesson.items) {
      if (item.storageKey) {
        await this.storage.delete(item.storageKey).catch((e) => {
          this.logger.warn(`Failed to delete storage object ${item.storageKey}: ${e}`);
        });
      }
    }
    await this.prisma.lesson.delete({ where: { id } });
    return { deleted: true };
  }

  // ─── LessonItem CRUD ──────────────────────────────────────────────

  async addFile(lessonId: string, userId: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded');
    if (file.size > MAX_LESSON_FILE_BYTES) {
      throw new BadRequestException(
        `File too large. Max ${MAX_LESSON_FILE_BYTES / 1024 / 1024} MB per file.`,
      );
    }
    const lesson = await this.findById(lessonId, userId);

    const ext = (file.originalname.split('.').pop() || 'bin').toLowerCase();
    const key = `lessons/${lesson.id}/${uuid()}.${ext}`;
    await this.storage.upload(key, file.buffer, file.mimetype);

    const nextPosition = (lesson.items.at(-1)?.position ?? -1) + 1;

    return this.prisma.lessonItem.create({
      data: {
        lessonId: lesson.id,
        uploadedById: userId,
        kind: LessonItemKind.FILE,
        position: nextPosition,
        storageKey: key,
        originalFilename: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
      },
    });
  }

  async addText(
    lessonId: string,
    userId: string,
    data: { title?: string; content: string },
  ) {
    const lesson = await this.findById(lessonId, userId);
    if (!data.content?.trim()) {
      throw new BadRequestException('Text content is required');
    }
    const nextPosition = (lesson.items.at(-1)?.position ?? -1) + 1;

    return this.prisma.lessonItem.create({
      data: {
        lessonId: lesson.id,
        uploadedById: userId,
        kind: LessonItemKind.TEXT,
        position: nextPosition,
        textTitle: data.title?.trim() || null,
        textContent: data.content.trim(),
      },
    });
  }

  async updateItem(
    lessonId: string,
    itemId: string,
    userId: string,
    data: { title?: string | null; content?: string; position?: number },
  ) {
    const item = await this.findItem(lessonId, itemId, userId);
    if (item.kind !== LessonItemKind.TEXT && (data.title !== undefined || data.content !== undefined)) {
      throw new BadRequestException('Cannot edit content of a file item; replace the file instead.');
    }
    return this.prisma.lessonItem.update({
      where: { id: item.id },
      data: {
        ...(data.title !== undefined && { textTitle: data.title?.trim() || null }),
        ...(data.content !== undefined && { textContent: data.content.trim() }),
        ...(data.position !== undefined && { position: data.position }),
      },
    });
  }

  async removeItem(lessonId: string, itemId: string, userId: string) {
    const item = await this.findItem(lessonId, itemId, userId);
    if (item.storageKey) {
      await this.storage.delete(item.storageKey).catch((e) => {
        this.logger.warn(`Failed to delete storage object ${item.storageKey}: ${e}`);
      });
    }
    await this.prisma.lessonItem.delete({ where: { id: item.id } });
    return { deleted: true };
  }

  async getItemBuffer(lessonId: string, itemId: string, userId: string) {
    const item = await this.findItem(lessonId, itemId, userId);
    if (item.kind !== LessonItemKind.FILE || !item.storageKey) {
      throw new BadRequestException('Only file items can be downloaded');
    }
    const buffer = await this.storage.getBuffer(item.storageKey);
    return {
      buffer,
      mimeType: item.mimeType ?? 'application/octet-stream',
      filename: item.originalFilename ?? 'download.bin',
    };
  }

  // ─── Helpers ──────────────────────────────────────────────────────

  private async findItem(lessonId: string, itemId: string, userId: string) {
    const lesson = await this.findById(lessonId, userId);
    const item = lesson.items.find((i) => i.id === itemId);
    if (!item) throw new NotFoundException('Lesson item not found');
    return item;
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
