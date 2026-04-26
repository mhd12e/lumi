import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ComplianceService {
  constructor(private readonly prisma: PrismaService) {}

  async exportStudentData(studentId: string, userId: string) {
    await this.verifyAccess(userId, studentId);

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        school: { select: { id: true, name: true } },
        classes: { include: { class: { select: { id: true, name: true, grade: true, subject: true } } } },
        profiles: { include: { profile: true } },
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

    // Get adaptations targeted at this student
    const adaptations = await this.prisma.adaptation.findMany({
      where: { studentId },
      select: {
        id: true,
        profileType: true,
        status: true,
        createdAt: true,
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
        createdAt: student.createdAt,
      },
      school: student.school,
      classes: student.classes.map((cs) => cs.class),
      learnerProfiles: student.profiles.map((p) => ({
        type: p.profile.type,
        overrides: p.overrides,
      })),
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

    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new NotFoundException('Student not found');

    // Delete in order: events → student profiles → student
    // Cascade should handle most, but be explicit
    await this.prisma.engagementEvent.deleteMany({ where: { studentId } });
    await this.prisma.studentProfile.deleteMany({ where: { studentId } });
    await this.prisma.adaptation.updateMany({
      where: { studentId },
      data: { studentId: null },
    });

    // Log the deletion in audit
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
          deletedAt: new Date().toISOString(),
        },
      },
    });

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
