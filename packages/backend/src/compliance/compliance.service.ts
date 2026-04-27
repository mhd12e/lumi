import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class ComplianceService {
  private readonly logger = new Logger(ComplianceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async exportStudentData(studentId: string, userId: string) {
    await this.verifyAccess(userId, studentId);

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        school: { select: { id: true, name: true } },
        classes: { include: { class: { select: { id: true, name: true, grade: true, subject: true } } } },
        profiles: { include: { profile: true } },
        documents: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            filename: true,
            category: true,
            mimeType: true,
            fileSize: true,
            extractionStatus: true,
            extractedText: true,
            createdAt: true,
            uploadedBy: { select: { id: true, name: true } },
          },
        },
        events: {
          orderBy: { createdAt: 'desc' },
          include: {
            adaptation: {
              select: { id: true, profileType: true, lesson: { select: { title: true } } },
            },
          },
        },
      },
    });

    if (!student) throw new NotFoundException('Student not found');

    const adaptations = await this.prisma.adaptation.findMany({
      where: { studentId },
      select: {
        id: true,
        profileType: true,
        status: true,
        createdAt: true,
        personalContext: true,
        lesson: { select: { title: true } },
      },
    });

    return {
      exportDate: new Date().toISOString(),
      student: {
        id: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
        studentCode: student.studentCode,
        l1Language: student.l1Language,
        teacherNotes: student.teacherNotes,
        createdAt: student.createdAt,
      },
      school: student.school,
      classes: student.classes.map((cs) => cs.class),
      learnerProfiles: student.profiles.map((p) => ({
        type: p.profile.type,
        overrides: p.overrides,
      })),
      documents: student.documents,
      engagementEvents: student.events.map((e) => ({
        eventType: e.eventType,
        lessonTitle: e.adaptation.lesson.title,
        profileType: e.adaptation.profileType,
        payload: e.payload,
        createdAt: e.createdAt,
      })),
      targetedAdaptations: adaptations,
    };
  }

  async deleteStudentData(studentId: string, userId: string) {
    await this.verifyAccess(userId, studentId);

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { documents: { select: { originalFileUrl: true } } },
    });
    if (!student) throw new NotFoundException('Student not found');

    // Delete document files from MinIO before the cascade wipes the rows.
    for (const doc of student.documents) {
      try {
        await this.storage.delete(doc.originalFileUrl);
      } catch (e) {
        this.logger.warn(`Failed to delete document ${doc.originalFileUrl} during erasure: ${e}`);
      }
    }

    // Log the deletion BEFORE deleting the student so we have a record of who/what.
    await this.prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'STUDENT_DATA_DELETED',
        resourceType: 'Student',
        resourceId: studentId,
        payload: {
          studentCode: student.studentCode,
          firstName: student.firstName,
          lastName: student.lastName,
          documentsDeleted: student.documents.length,
          deletedAt: new Date().toISOString(),
        },
      },
    });

    // Cascading FKs handle adaptations, events, classStudent, studentProfile, documents.
    await this.prisma.student.delete({ where: { id: studentId } });

    return { deleted: true, studentId };
  }

  private async verifyAccess(userId: string, studentId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ForbiddenException('Access denied');

    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new NotFoundException('Student not found');

    if (user.schoolId !== student.schoolId) {
      throw new ForbiddenException('Access denied');
    }
  }
}
