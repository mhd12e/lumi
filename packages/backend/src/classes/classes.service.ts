import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ClassesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllByTeacher(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.class.findMany({
      where: { schoolId: user.schoolId },
      include: {
        teacher: { select: { id: true, name: true, email: true } },
        _count: { select: { students: true, lessons: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string, userId: string) {
    const cls = await this.prisma.class.findUnique({
      where: { id },
      include: {
        teacher: { select: { id: true, name: true, email: true } },
        students: {
          include: {
            student: {
              include: { profiles: { include: { profile: true } } },
            },
          },
          orderBy: { student: { lastName: 'asc' } },
        },
        _count: { select: { lessons: true } },
      },
    });
    if (!cls) throw new NotFoundException('Class not found');

    await this.verifySchoolAccess(userId, cls.schoolId);
    return cls;
  }

  async create(userId: string, data: { name: string; grade: string; subject: string }) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.class.create({
      data: {
        ...data,
        schoolId: user.schoolId,
        teacherId: userId,
      },
      include: {
        teacher: { select: { id: true, name: true, email: true } },
        _count: { select: { students: true, lessons: true } },
      },
    });
  }

  async update(id: string, userId: string, data: { name?: string; grade?: string; subject?: string }) {
    const cls = await this.prisma.class.findUnique({ where: { id } });
    if (!cls) throw new NotFoundException('Class not found');
    await this.verifySchoolAccess(userId, cls.schoolId);

    return this.prisma.class.update({
      where: { id },
      data,
      include: {
        teacher: { select: { id: true, name: true, email: true } },
        _count: { select: { students: true, lessons: true } },
      },
    });
  }

  async remove(id: string, userId: string) {
    const cls = await this.prisma.class.findUnique({ where: { id } });
    if (!cls) throw new NotFoundException('Class not found');
    await this.verifySchoolAccess(userId, cls.schoolId);

    await this.prisma.class.delete({ where: { id } });
    return { deleted: true };
  }

  private async verifySchoolAccess(userId: string, schoolId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.schoolId !== schoolId) {
      throw new ForbiddenException('Access denied');
    }
  }
}
