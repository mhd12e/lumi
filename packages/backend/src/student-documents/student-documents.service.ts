import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { StudentDocumentCategory, ExtractionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ExtractionService } from '../extraction/extraction.service';
import { AuditService } from '../audit/audit.service';

// MIME types we attempt to extract text from for in-context preview.
// Other files are still accepted, stored, and passed to the LLM as input_file.
const TEXT_EXTRACTABLE_MIMES = new Set<string>([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/csv',
  'text/tab-separated-values',
  'application/json',
  'text/html',
  'text/xml',
]);

const IMAGE_MIMES = new Set<string>(['image/jpeg', 'image/png', 'image/jpg']);

// Full OpenAI input_file allowlist (PDF, rich docs, presentations, spreadsheets,
// text/code, plus images). Each file capped at 10 MB.
const SUPPORTED_MIMES = new Set<string>([
  ...TEXT_EXTRACTABLE_MIMES,
  ...IMAGE_MIMES,
  // Rich documents
  'application/msword',
  'application/rtf',
  'text/rtf',
  'application/vnd.oasis.opendocument.text',
  // Presentations
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  // Spreadsheets
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  // Other text/code
  'application/javascript',
  'application/typescript',
  'text/javascript',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per document

@Injectable()
export class StudentDocumentsService {
  private readonly logger = new Logger(StudentDocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly extraction: ExtractionService,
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
        extractionStatus: true,
        extractionError: true,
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
    if (!doc || doc.studentId !== studentId) {
      throw new NotFoundException('Document not found');
    }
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

    let doc = await this.prisma.studentDocument.create({
      data: {
        studentId,
        uploadedById: userId,
        originalFileUrl: key,
        filename: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        category: StudentDocumentCategory.OTHER,
        extractionStatus: ExtractionStatus.PENDING,
      },
    });

    await this.audit.log(userId, 'STUDENT_DOCUMENT_UPLOAD', 'StudentDocument', doc.id, {
      studentId,
      filename: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
    });

    // Best-effort local extraction for the teacher's preview. The full file is
    // always passed to the LLM as input_file at adapt time, so even types we
    // can't parse locally still inform the adaptation.
    if (TEXT_EXTRACTABLE_MIMES.has(file.mimetype)) {
      try {
        const extracted = await this.extraction.extract(file.buffer, file.mimetype, file.originalname);
        doc = await this.prisma.studentDocument.update({
          where: { id: doc.id },
          data: {
            extractedText: extracted as any,
            extractionStatus: ExtractionStatus.COMPLETED,
          },
        });
      } catch (err: any) {
        this.logger.warn(`Extraction failed for student document ${doc.id}: ${err.message}`);
        doc = await this.prisma.studentDocument.update({
          where: { id: doc.id },
          data: {
            extractionStatus: ExtractionStatus.COMPLETED,
            extractionError: String(err.message || err).substring(0, 500),
            extractedText: { kind: 'unparsed', note: 'Local preview unavailable — file will be read by AI directly.' } as any,
          },
        });
      }
    } else if (IMAGE_MIMES.has(file.mimetype)) {
      doc = await this.prisma.studentDocument.update({
        where: { id: doc.id },
        data: {
          extractionStatus: ExtractionStatus.COMPLETED,
          extractedText: { kind: 'image', note: 'Image document — visual reference only' } as any,
        },
      });
    } else {
      // Other supported formats (DOCX-but-failed, PPTX, XLSX, RTF, etc) — store and let the LLM read the file directly.
      doc = await this.prisma.studentDocument.update({
        where: { id: doc.id },
        data: {
          extractionStatus: ExtractionStatus.COMPLETED,
          extractedText: { kind: 'unparsed', note: 'Local preview unavailable — file will be read by AI directly.' } as any,
        },
      });
    }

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
    if (!doc || doc.studentId !== studentId) {
      throw new NotFoundException('Document not found');
    }
    await this.storage.delete(doc.originalFileUrl).catch((e) => {
      this.logger.warn(`Failed to delete document file ${doc.originalFileUrl}: ${e}`);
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
    if (!doc || doc.studentId !== studentId) {
      throw new NotFoundException('Document not found');
    }
    const buffer = await this.storage.getBuffer(doc.originalFileUrl);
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
  // A teacher can act on a student if either:
  //   • they have ADMIN role at the student's school, OR
  //   • they teach at least one class the student belongs to.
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
    if (!teachesAStudentClass) {
      throw new ForbiddenException('Access denied');
    }
    return { user, student };
  }
}

function cryptoRandom(): string {
  // Lightweight unique-id generator — avoids importing uuid in this file.
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
