import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class StudentPortalService {
  private readonly logger = new Logger(StudentPortalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getMyLessons(studentId: string, classId?: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { classes: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const classIds = student.classes.map((cs) => cs.classId);

    // Adaptations are now student-targeted: pull every distributed one for this student
    const adaptations = await this.prisma.adaptation.findMany({
      where: {
        status: 'DISTRIBUTED',
        studentId,
        lesson: {
          classId: { in: classId ? classIds.filter((id) => id === classId) : classIds },
        },
      },
      include: {
        lesson: {
          select: { id: true, title: true, classId: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Get engagement events for progress tracking
    const events = await this.prisma.engagementEvent.findMany({
      where: {
        studentId,
        adaptationId: { in: adaptations.map((a) => a.id) },
      },
    });

    return adaptations.map((a) => {
      const adaptationEvents = events.filter((e) => e.adaptationId === a.id);
      const viewed = adaptationEvents.some((e) => e.eventType === 'VIEW');
      const completed = adaptationEvents.some((e) => e.eventType === 'COMPLETE');
      const feedback = adaptationEvents.find((e) => e.eventType === 'FEEDBACK');

      return {
        id: a.id,
        lessonTitle: a.lesson.title,
        lessonId: a.lesson.id,
        profileType: a.profileType,
        status: completed ? 'completed' : viewed ? 'in_progress' : 'new',
        createdAt: a.createdAt,
        hasAudio: !!a.audioUrl,
        feedbackGiven: !!feedback,
      };
    });
  }

  async getLesson(adaptationId: string, studentId: string) {
    const adaptation = await this.prisma.adaptation.findUnique({
      where: { id: adaptationId },
      include: {
        lesson: {
          select: { id: true, title: true, classId: true },
        },
      },
    });

    if (!adaptation) throw new NotFoundException('Lesson not found');
    if (adaptation.status !== 'DISTRIBUTED') throw new NotFoundException('Lesson not available');

    // Adaptations are student-targeted - only the assigned student can view this one
    if (adaptation.studentId !== studentId) throw new ForbiddenException('Access denied');

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { classes: true },
    });
    if (!student) throw new ForbiddenException('Access denied');
    const classIds = student.classes.map((cs) => cs.classId);
    if (!classIds.includes(adaptation.lesson.classId)) throw new ForbiddenException('Access denied');

    // Auto-log VIEW event
    const existingView = await this.prisma.engagementEvent.findFirst({
      where: { adaptationId, studentId, eventType: 'VIEW' },
    });
    if (!existingView) {
      await this.prisma.engagementEvent.create({
        data: {
          adaptationId,
          studentId,
          eventType: 'VIEW',
          payload: { viewedAt: new Date().toISOString() },
        },
      });
    }

    // Check completion and feedback status
    const completedEvent = await this.prisma.engagementEvent.findFirst({
      where: { adaptationId, studentId, eventType: 'COMPLETE' },
    });
    const feedbackEvent = await this.prisma.engagementEvent.findFirst({
      where: { adaptationId, studentId, eventType: 'FEEDBACK' },
    });

    // Surface the full tag set from the personalContext snapshot so the
    // student app can render correctly when a student has BOTH ADHD and
    // DYSLEXIA. Falls back to [profileType] for older adaptations.
    const ctxSnapshot = adaptation.personalContext as any;
    const profileTags: ('DYSLEXIA' | 'ADHD')[] = Array.isArray(ctxSnapshot?.profileTags)
      ? ctxSnapshot.profileTags.filter((t: string) => t === 'DYSLEXIA' || t === 'ADHD')
      : adaptation.profileType
      ? [adaptation.profileType as 'DYSLEXIA' | 'ADHD']
      : [];

    return {
      id: adaptation.id,
      lessonTitle: adaptation.lesson.title,
      profileType: adaptation.profileType,
      profileTags,
      adaptedContent: adaptation.adaptedContent,
      audioUrl: adaptation.audioUrl ? `/api/me/lessons/${adaptationId}/audio` : null,
      audioAlignment: adaptation.audioAlignment,
      isCompleted: !!completedEvent,
      hasFeedback: !!feedbackEvent,
    };
  }

  async getAudioKey(adaptationId: string, studentId: string, sectionIdx?: number): Promise<string | null> {
    const adaptation = await this.prisma.adaptation.findUnique({
      where: { id: adaptationId },
    });
    if (!adaptation) return null;

    // Backward-compat: if no sectionIdx or legacy alignment, return root audioUrl
    if (sectionIdx === undefined || !adaptation.audioAlignment) {
      return adaptation.audioUrl;
    }

    const alignment = adaptation.audioAlignment as any;
    // New per-section format: { method: 'elevenlabs_v2', sections: [{ audioUrl, words, structure }, ...] }
    if (alignment.method === 'elevenlabs_v2' && Array.isArray(alignment.sections)) {
      const section = alignment.sections[sectionIdx];
      return section?.audioUrl || null;
    }

    return adaptation.audioUrl;
  }

  async logEvent(
    adaptationId: string,
    studentId: string,
    eventType: string,
    payload: any,
  ) {
    // Verify adaptation exists
    const adaptation = await this.prisma.adaptation.findUnique({ where: { id: adaptationId } });
    if (!adaptation) throw new NotFoundException('Adaptation not found');

    // For COMPLETE and FEEDBACK, check if already exists
    if (eventType === 'COMPLETE' || eventType === 'FEEDBACK') {
      const existing = await this.prisma.engagementEvent.findFirst({
        where: { adaptationId, studentId, eventType: eventType as any },
      });
      if (existing) {
        // Update existing
        return this.prisma.engagementEvent.update({
          where: { id: existing.id },
          data: { payload },
        });
      }
    }

    return this.prisma.engagementEvent.create({
      data: {
        adaptationId,
        studentId,
        eventType: eventType as any,
        payload: payload || {},
      },
    });
  }

  async getMyClasses(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        classes: {
          include: {
            class: {
              include: {
                teacher: { select: { name: true } },
                _count: { select: { lessons: true } },
              },
            },
          },
        },
      },
    });
    if (!student) throw new NotFoundException('Student not found');

    const result = await Promise.all(
      student.classes.map(async (cs) => {
        const cls = cs.class;

        // Count distributed adaptations for this class and student (student-targeted)
        const totalAdaptations = await this.prisma.adaptation.count({
          where: {
            status: 'DISTRIBUTED',
            studentId,
            lesson: { classId: cls.id },
          },
        });

        // Count completed adaptations
        const completedAdaptations = await this.prisma.engagementEvent.count({
          where: {
            studentId,
            eventType: 'COMPLETE',
            adaptation: {
              status: 'DISTRIBUTED',
              studentId,
              lesson: { classId: cls.id },
            },
          },
        });

        // Count in-progress (viewed but not completed)
        const viewedAdaptations = await this.prisma.engagementEvent.count({
          where: {
            studentId,
            eventType: 'VIEW',
            adaptation: {
              status: 'DISTRIBUTED',
              studentId,
              lesson: { classId: cls.id },
            },
          },
        });

        return {
          classId: cls.id,
          className: cls.name,
          grade: cls.grade,
          subject: cls.subject,
          teacherName: cls.teacher?.name,
          totalLessons: cls._count.lessons,
          completedLessons: completedAdaptations,
          inProgressLessons: Math.max(0, viewedAdaptations - completedAdaptations),
        };
      }),
    );

    return result;
  }

  async getMyProgress(studentId: string) {
    // Get student's class IDs for counting total distributed lessons
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: { classes: true },
    });
    const classIds = student?.classes.map((cs) => cs.classId) || [];

    // Count total distributed adaptations targeted at this student
    const totalLessons = await this.prisma.adaptation.count({
      where: {
        status: 'DISTRIBUTED',
        studentId,
        lesson: { classId: { in: classIds } },
      },
    });

    const events = await this.prisma.engagementEvent.findMany({
      where: { studentId },
      include: {
        adaptation: {
          select: { id: true, lessonId: true, lesson: { select: { title: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const completedSet = new Set(events.filter(e => e.eventType === 'COMPLETE').map(e => e.adaptation.lessonId));
    const viewedSet = new Set(events.filter(e => e.eventType === 'VIEW').map(e => e.adaptation.lessonId));

    const eventDates = [...new Set(events.map(e => e.createdAt.toISOString().split('T')[0]))].sort().reverse();
    let streak = 0;
    for (let i = 0; i < eventDates.length; i++) {
      const expected = new Date();
      expected.setDate(expected.getDate() - i);
      if (eventDates[i] === expected.toISOString().split('T')[0]) streak++;
      else break;
    }

    const inProgress = viewedSet.size - completedSet.size;

    return {
      streak,
      completed: completedSet.size,
      inProgress: Math.max(0, inProgress),
      totalLessons,
      recentActivity: events.slice(0, 10).map(e => ({
        id: e.id,
        event: e.eventType === 'VIEW' ? 'Opened' :
               e.eventType === 'COMPLETE' ? 'Completed' :
               e.eventType === 'CHECKPOINT_ANSWER' ? 'Answered checkpoint' :
               e.eventType === 'FEEDBACK' ? 'Gave feedback' : e.eventType,
        lessonTitle: e.adaptation.lesson.title,
        date: e.createdAt.toISOString(),
      })),
    };
  }

  async searchImage(query: string): Promise<{ image: string | null; photographer: string | null; photographerUrl: string | null }> {
    const word = (query || '').trim().toLowerCase().slice(0, 50);
    if (!word) return { image: null, photographer: null, photographerUrl: null };

    const cacheKey = `pexels:${word}`;
    const client = this.redis.getClient();

    // Check cache
    try {
      const cached = await client.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch {
      // Redis down - proceed without cache
    }

    // Fetch from Pexels
    const apiKey = process.env.PEXELS_API_KEY;
    if (!apiKey) return { image: null, photographer: null, photographerUrl: null };

    try {
      const res = await fetch(
        `https://api.pexels.com/v1/search?query=${encodeURIComponent(word)}&orientation=landscape&size=small&per_page=1`,
        { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(8000) },
      );

      if (!res.ok) {
        this.logger.warn(`Pexels API returned ${res.status} for "${word}"`);
        return { image: null, photographer: null, photographerUrl: null };
      }

      const data = await res.json();
      const photo = data.photos?.[0];
      const result = photo
        ? { image: photo.src.small, photographer: photo.photographer, photographerUrl: photo.photographer_url }
        : { image: null, photographer: null, photographerUrl: null };

      // Cache in Redis (24h TTL)
      try {
        await client.setex(cacheKey, 86400, JSON.stringify(result));
      } catch {
        // Cache write failed - non-critical
      }

      return result;
    } catch (err: any) {
      this.logger.warn(`Pexels fetch failed for "${word}": ${err.message}`);
      return { image: null, photographer: null, photographerUrl: null };
    }
  }
}
