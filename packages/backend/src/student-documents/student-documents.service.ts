import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { StudentDocumentCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { AuditService } from '../audit/audit.service';

const SUPPORTED_MIMES = new Set<string>([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/rtf',
  'text/rtf',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/plain',
  'text/markdown',
  'text/csv',
  'text/tab-separated-values',
  'application/json',
  'text/html',
  'text/xml',
  'image/jpeg',
  'image/png',
  'image/jpg',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024;

@Injectable()
export class StudentDocumentsService {
  private readonly logger = new Logger(StudentDocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async list(studentId: string, userId: string) {
    await this.verifyStudentAccess(userId, studentId);
    return this.prisma.studentDocument.findMany({
      where: { studentId },
      select: {
        id: true,
        filename: true,
        mimeType: true,
        fileSize: true,
        category: true,
        createdAt: true,
        updatedAt: true,
        uploadedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOne(studentId: string, docId: string, userId: string) {
    await this.verifyStudentAccess(userId, studentId);
    const doc = await this.prisma.studentDocument.findUnique({
      where: { id: docId },
      include: { uploadedBy: { select: { id: true, name: true } } },
    });
    if (!doc || doc.studentId !== studentId) throw new NotFoundException('Document not found');
    await this.audit.log(userId, 'STUDENT_DOCUMENT_VIEW', 'StudentDocument', doc.id, {
      studentId,
      filename: doc.filename,
    });
    return doc;
  }

  async upload(studentId: string, userId: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded');
    if (!SUPPORTED_MIMES.has(file.mimetype)) {
      throw new BadRequestException(
        `Unsupported file type: ${file.mimetype}. Supported: PDF, DOC/DOCX/RTF/ODT, PPT/PPTX, XLS/XLSX, CSV/TSV, TXT/MD/HTML/JSON/XML, JPG, PNG.`,
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new BadRequestException(`File too large. Max ${MAX_FILE_BYTES / 1024 / 1024}MB.`);
    }

    await this.verifyStudentAccess(userId, studentId);

    const ext = (file.originalname.split('.').pop() || 'bin').toLowerCase();
    const key = `student-documents/${studentId}/${cryptoRandom()}.${ext}`;
    await this.storage.upload(key, file.buffer, file.mimetype);

    const doc = await this.prisma.studentDocument.create({
      data: {
        studentId,
        uploadedById: userId,
        storageKey: key,
        filename: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        category: StudentDocumentCategory.OTHER,
      },
    });

    await this.audit.log(userId, 'STUDENT_DOCUMENT_UPLOAD', 'StudentDocument', doc.id, {
      studentId,
      filename: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
    });

    return doc;
  }

  async updateCategory(
    studentId: string,
    docId: string,
    userId: string,
    category: StudentDocumentCategory,
  ) {
    await this.verifyStudentAccess(userId, studentId);
    const existing = await this.prisma.studentDocument.findUnique({ where: { id: docId } });
    if (!existing || existing.studentId !== studentId) {
      throw new NotFoundException('Document not found');
    }
    const updated = await this.prisma.studentDocument.update({
      where: { id: docId },
      data: { category },
    });
    await this.audit.log(userId, 'STUDENT_DOCUMENT_EDIT', 'StudentDocument', docId, {
      studentId,
      previousCategory: existing.category,
      newCategory: category,
    });
    return updated;
  }

  async remove(studentId: string, docId: string, userId: string) {
    await this.verifyStudentAccess(userId, studentId);
    const doc = await this.prisma.studentDocument.findUnique({ where: { id: docId } });
    if (!doc || doc.studentId !== studentId) throw new NotFoundException('Document not found');
    await this.storage.delete(doc.storageKey).catch((e) => {
      this.logger.warn(`Failed to delete document file ${doc.storageKey}: ${e}`);
    });
    await this.prisma.studentDocument.delete({ where: { id: docId } });
    await this.audit.log(userId, 'STUDENT_DOCUMENT_DELETE', 'StudentDocument', docId, {
      studentId,
      filename: doc.filename,
    });
    return { deleted: true };
  }

  async getFileBuffer(studentId: string, docId: string, userId: string) {
    await this.verifyStudentAccess(userId, studentId);
    const doc = await this.prisma.studentDocument.findUnique({ where: { id: docId } });
    if (!doc || doc.studentId !== studentId) throw new NotFoundException('Document not found');
    const buffer = await this.storage.getBuffer(doc.storageKey);
    return { buffer, mimeType: doc.mimeType, filename: doc.filename };
  }

  async updateNotes(studentId: string, userId: string, teacherNotes: string) {
    await this.verifyStudentAccess(userId, studentId);
    const previous = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { teacherNotes: true },
    });
    const updated = await this.prisma.student.update({
      where: { id: studentId },
      data: { teacherNotes },
      select: {
        id: true,
        teacherNotes: true,
        updatedAt: true,
      },
    });
    await this.audit.log(userId, 'STUDENT_NOTES_EDIT', 'Student', studentId, {
      previousLength: previous?.teacherNotes?.length ?? 0,
      newLength: teacherNotes.length,
    });
    return updated;
  }

  // ─── Authorization helper ─────────────────────────────────────────
  private async verifyStudentAccess(userId: string, studentId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ForbiddenException('Access denied');

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { classes: { include: { class: true } } },
    });
    if (!student) throw new NotFoundException('Student not found');

    if (student.schoolId !== user.schoolId) {
      throw new ForbiddenException('Access denied');
    }
    if (user.role === 'ADMIN') return { user, student };

    const teachesAStudentClass = student.classes.some(
      (cs) => cs.class.teacherId === userId,
    );
    if (!teachesAStudentClass) throw new ForbiddenException('Access denied');
    return { user, student };
  }
}

function cryptoRandom(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
