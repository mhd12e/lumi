import { Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  private async getAdminSchoolId(adminId: string): Promise<string> {
    const admin = await this.prisma.user.findUnique({ where: { id: adminId } });
    if (!admin) throw new NotFoundException('Admin not found');
    return admin.schoolId;
  }

  async getDashboard(adminId: string) {
    const schoolId = await this.getAdminSchoolId(adminId);
    const [teachers, students, classes, lessons, adaptations] = await Promise.all([
      this.prisma.user.count({ where: { schoolId } }),
      this.prisma.student.count({ where: { schoolId } }),
      this.prisma.class.count({ where: { schoolId } }),
      this.prisma.lesson.count({ where: { class: { schoolId } } }),
      this.prisma.adaptation.count({ where: { lesson: { class: { schoolId } } } }),
    ]);
    return { teachers, students, classes, lessons, adaptations };
  }

  async listTeachers(adminId: string) {
    const schoolId = await this.getAdminSchoolId(adminId);
    return this.prisma.user.findMany({
      where: { schoolId },
      select: {
        id: true, email: true, name: true, role: true, createdAt: true,
        _count: { select: { classes: true, lessons: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createTeacher(adminId: string, dto: { email: string; name: string; password: string }) {
    const schoolId = await this.getAdminSchoolId(adminId);

    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        name: dto.name,
        role: 'TEACHER',
        schoolId,
      },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });
    return user;
  }

  async updateRole(adminId: string, teacherId: string, role: 'TEACHER' | 'ADMIN') {
    const schoolId = await this.getAdminSchoolId(adminId);
    const target = await this.prisma.user.findUnique({ where: { id: teacherId } });
    if (!target || target.schoolId !== schoolId) throw new NotFoundException('User not found');

    // Prevent demoting the last admin
    if (target.role === 'ADMIN' && role === 'TEACHER') {
      const adminCount = await this.prisma.user.count({ where: { schoolId, role: 'ADMIN' } });
      if (adminCount <= 1) throw new BadRequestException('Cannot demote the last admin');
    }

    return this.prisma.user.update({
      where: { id: teacherId },
      data: { role },
      select: { id: true, email: true, name: true, role: true },
    });
  }

  async deleteTeacher(adminId: string, teacherId: string) {
    const schoolId = await this.getAdminSchoolId(adminId);
    const target = await this.prisma.user.findUnique({ where: { id: teacherId } });
    if (!target || target.schoolId !== schoolId) throw new NotFoundException('User not found');
    if (target.id === adminId) throw new BadRequestException('Cannot delete yourself');

    if (target.role === 'ADMIN') {
      const adminCount = await this.prisma.user.count({ where: { schoolId, role: 'ADMIN' } });
      if (adminCount <= 1) throw new BadRequestException('Cannot delete the last admin');
    }

    await this.prisma.user.delete({ where: { id: teacherId } });
    return { deleted: true };
  }

  async listStudents(adminId: string) {
    const schoolId = await this.getAdminSchoolId(adminId);
    return this.prisma.student.findMany({
      where: { schoolId },
      include: {
        classes: { include: { class: { select: { id: true, name: true } } } },
        profiles: { include: { profile: { select: { type: true } } } },
        _count: { select: { events: true } },
      },
      orderBy: { lastName: 'asc' },
    });
  }

  async deleteStudent(adminId: string, studentId: string) {
    const schoolId = await this.getAdminSchoolId(adminId);
    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student || student.schoolId !== schoolId) throw new NotFoundException('Student not found');

    await this.prisma.engagementEvent.deleteMany({ where: { studentId } });
    await this.prisma.studentProfile.deleteMany({ where: { studentId } });
    await this.prisma.student.delete({ where: { id: studentId } });
    return { deleted: true };
  }

  async getTeacherActivity(adminId: string, teacherId: string) {
    const schoolId = await this.getAdminSchoolId(adminId);
    const teacher = await this.prisma.user.findUnique({
      where: { id: teacherId },
      select: { id: true, name: true, email: true, role: true, schoolId: true, createdAt: true },
    });
    if (!teacher || teacher.schoolId !== schoolId) throw new NotFoundException('Teacher not found');

    const lessons = await this.prisma.lesson.findMany({
      where: { teacherId },
      select: { id: true, title: true, status: true, createdAt: true, _count: { select: { adaptations: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const classes = await this.prisma.class.findMany({
      where: { teacherId },
      select: { id: true, name: true, grade: true, subject: true, _count: { select: { students: true } } },
    });

    const totalAdaptations = lessons.reduce((sum, l) => sum + l._count.adaptations, 0);

    return {
      teacher,
      classes,
      lessons,
      summary: { totalClasses: classes.length, totalLessons: lessons.length, totalAdaptations },
    };
  }

  async getStudentActivity(adminId: string, studentId: string) {
    const schoolId = await this.getAdminSchoolId(adminId);
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        classes: { include: { class: { select: { name: true } } } },
        profiles: { include: { profile: { select: { type: true } } } },
      },
    });
    if (!student || student.schoolId !== schoolId) throw new NotFoundException('Student not found');

    const events = await this.prisma.engagementEvent.findMany({
      where: { studentId },
      include: {
        adaptation: { select: { profileType: true, lesson: { select: { title: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const completedLessons = new Set(events.filter((e) => e.eventType === 'COMPLETE').map((e) => e.adaptation.lesson.title));
    const viewedLessons = new Set(events.filter((e) => e.eventType === 'VIEW').map((e) => e.adaptation.lesson.title));

    return {
      student: {
        id: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
        studentCode: student.studentCode,
        classNames: student.classes.map((cs) => cs.class.name).join(', '),
        profiles: student.profiles.map((p) => p.profile.type),
      },
      summary: {
        lessonsViewed: viewedLessons.size,
        lessonsCompleted: completedLessons.size,
        totalEvents: events.length,
      },
      recentActivity: events.slice(0, 20).map((e) => ({
        eventType: e.eventType,
        lessonTitle: e.adaptation.lesson.title,
        profileType: e.adaptation.profileType,
        createdAt: e.createdAt,
      })),
    };
  }
}
