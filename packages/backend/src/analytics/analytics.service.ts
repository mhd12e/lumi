import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getClassEngagement(classId: string, userId: string) {
    await this.verifyClassAccess(classId, userId);

    const cls = await this.prisma.class.findUnique({
      where: { id: classId },
      include: {
        students: {
          include: {
            student: {
              select: { id: true, firstName: true, lastName: true, studentCode: true },
            },
          },
          orderBy: { student: { lastName: 'asc' } },
        },
        lessons: {
          select: { id: true, title: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!cls) throw new NotFoundException('Class not found');

    // Get all engagement events for this class's adaptations
    const lessonIds = cls.lessons.map((l) => l.id);
    const adaptations = await this.prisma.adaptation.findMany({
      where: { lessonId: { in: lessonIds }, status: 'DISTRIBUTED' },
      select: { id: true, lessonId: true, profileType: true },
    });
    const adaptationIds = adaptations.map((a) => a.id);

    const events = await this.prisma.engagementEvent.findMany({
      where: { adaptationId: { in: adaptationIds } },
    });

    // Build per-student summary
    const students = cls.students.map((cs) => cs.student);
    const studentSummaries = students.map((student) => {
      const studentEvents = events.filter((e) => e.studentId === student.id);
      const viewedLessons = new Set(
        studentEvents
          .filter((e) => e.eventType === 'VIEW')
          .map((e) => adaptations.find((a) => a.id === e.adaptationId)?.lessonId)
      );
      const completedLessons = new Set(
        studentEvents
          .filter((e) => e.eventType === 'COMPLETE')
          .map((e) => adaptations.find((a) => a.id === e.adaptationId)?.lessonId)
      );
      const feedbackEvents = studentEvents.filter((e) => e.eventType === 'FEEDBACK');
      const positiveFeedback = feedbackEvents.filter(
        (e) => (e.payload as any)?.rating === 'up'
      ).length;

      return {
        id: student.id,
        name: `${student.firstName} ${student.lastName}`,
        studentCode: student.studentCode,
        lessonsViewed: viewedLessons.size,
        lessonsCompleted: completedLessons.size,
        totalLessons: cls.lessons.length,
        completionRate: cls.lessons.length > 0
          ? Math.round((completedLessons.size / cls.lessons.length) * 100)
          : 0,
        feedbackCount: feedbackEvents.length,
        positiveFeedback,
        totalEvents: studentEvents.length,
      };
    });

    return {
      classId: cls.id,
      className: cls.name,
      totalStudents: students.length,
      totalLessons: cls.lessons.length,
      lessons: cls.lessons,
      students: studentSummaries,
      summary: {
        avgCompletionRate: studentSummaries.length > 0
          ? Math.round(
              studentSummaries.reduce((sum, s) => sum + s.completionRate, 0) / studentSummaries.length
            )
          : 0,
        totalEvents: events.length,
      },
    };
  }

  async getLessonEngagement(lessonId: string, userId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { class: true },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');
    await this.verifyClassAccess(lesson.classId, userId);

    const adaptations = await this.prisma.adaptation.findMany({
      where: { lessonId },
      select: { id: true, profileType: true, status: true },
    });
    const adaptationIds = adaptations.map((a) => a.id);

    const events = await this.prisma.engagementEvent.findMany({
      where: { adaptationId: { in: adaptationIds } },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, studentCode: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Group by student
    const studentMap = new Map<string, any>();
    for (const event of events) {
      if (!studentMap.has(event.studentId)) {
        studentMap.set(event.studentId, {
          student: event.student,
          viewed: false,
          completed: false,
          viewedAt: null,
          completedAt: null,
          checkpointAnswers: 0,
          feedback: null,
        });
      }
      const entry = studentMap.get(event.studentId);
      if (event.eventType === 'VIEW') {
        entry.viewed = true;
        if (!entry.viewedAt) entry.viewedAt = event.createdAt;
      }
      if (event.eventType === 'COMPLETE') {
        entry.completed = true;
        entry.completedAt = event.createdAt;
      }
      if (event.eventType === 'CHECKPOINT_ANSWER') {
        entry.checkpointAnswers++;
      }
      if (event.eventType === 'FEEDBACK') {
        entry.feedback = event.payload;
      }
    }

    return {
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      className: lesson.class.name,
      adaptations: adaptations.map((a) => ({ profileType: a.profileType, status: a.status })),
      students: Array.from(studentMap.values()),
      summary: {
        totalStudents: studentMap.size,
        viewed: Array.from(studentMap.values()).filter((s) => s.viewed).length,
        completed: Array.from(studentMap.values()).filter((s) => s.completed).length,
      },
    };
  }

  async getStudentProgress(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { profiles: { include: { profile: true } } },
    });
    if (!student) throw new NotFoundException('Student not found');

    const events = await this.prisma.engagementEvent.findMany({
      where: { studentId },
      include: {
        adaptation: {
          select: { id: true, lessonId: true, profileType: true, lesson: { select: { title: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const completedLessons = new Set(
      events.filter((e) => e.eventType === 'COMPLETE').map((e) => e.adaptation.lessonId)
    );
    const viewedLessons = new Set(
      events.filter((e) => e.eventType === 'VIEW').map((e) => e.adaptation.lessonId)
    );

    // Calculate streak (consecutive days with at least one event)
    const eventDates = [...new Set(events.map((e) => e.createdAt.toISOString().split('T')[0]))].sort().reverse();
    let streak = 0;
    const today = new Date().toISOString().split('T')[0];
    for (let i = 0; i < eventDates.length; i++) {
      const expected = new Date();
      expected.setDate(expected.getDate() - i);
      const expectedDate = expected.toISOString().split('T')[0];
      if (eventDates[i] === expectedDate) {
        streak++;
      } else {
        break;
      }
    }

    return {
      studentId,
      name: `${student.firstName} ${student.lastName}`,
      profiles: student.profiles.map((p) => p.profile.type),
      lessonsViewed: viewedLessons.size,
      lessonsCompleted: completedLessons.size,
      streak,
      totalEvents: events.length,
      recentActivity: events.slice(0, 20).map((e) => ({
        eventType: e.eventType,
        lessonTitle: e.adaptation.lesson.title,
        profileType: e.adaptation.profileType,
        createdAt: e.createdAt,
      })),
    };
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
