import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { parse } from 'csv-parse/sync';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.schoolId) throw new ForbiddenException('Access denied');

    return this.prisma.student.findMany({
      where: { schoolId: user.schoolId },
      include: {
        classes: { include: { class: true } },
        profiles: { include: { profile: true } },
      },
      orderBy: { lastName: 'asc' },
    });
  }

  async findById(id: string, userId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id },
      include: {
        classes: { include: { class: true } },
        profiles: { include: { profile: true } },
      },
    });
    if (!student) throw new NotFoundException('Student not found');
    await this.verifySchoolAccess(userId, student.schoolId);
    return student;
  }

  private async generateStudentCode(schoolId: string): Promise<string> {
    const school = await this.prisma.school.findUnique({ where: { id: schoolId } });
    if (!school) throw new NotFoundException('School not found');

    const prefix = school.code + '-';

    // Find the highest existing number for this school's student codes
    const lastStudent = await this.prisma.student.findFirst({
      where: {
        schoolId,
        studentCode: { startsWith: prefix },
      },
      orderBy: { studentCode: 'desc' },
      select: { studentCode: true },
    });

    let nextNum = 1;
    if (lastStudent) {
      const numPart = lastStudent.studentCode.replace(prefix, '');
      const parsed = parseInt(numPart, 10);
      if (!isNaN(parsed)) nextNum = parsed + 1;
    }

    return `${prefix}${nextNum.toString().padStart(3, '0')}`;
  }

  async create(userId: string, data: {
    firstName: string;
    lastName: string;
    pin: string;
  }) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.schoolId) throw new ForbiddenException('Access denied');

    // Validate PIN is exactly 4 digits
    if (!/^\d{4}$/.test(data.pin)) {
      throw new BadRequestException('PIN must be exactly 4 digits');
    }

    const studentCode = await this.generateStudentCode(user.schoolId);
    const hashedPin = await bcrypt.hash(data.pin, 10);
    return this.prisma.student.create({
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        studentCode,
        pin: hashedPin,
        l1Language: 'en',
        schoolId: user.schoolId,
      },
      include: {
        classes: { include: { class: true } },
        profiles: { include: { profile: true } },
      },
    });
  }

  async update(id: string, userId: string, data: {
    firstName?: string;
    lastName?: string;
    pin?: string;
    l1Language?: string | null;
  }) {
    const student = await this.prisma.student.findUnique({ where: { id } });
    if (!student) throw new NotFoundException('Student not found');
    await this.verifySchoolAccess(userId, student.schoolId);

    const updateData = { ...data };
    if (updateData.pin) {
      updateData.pin = await bcrypt.hash(updateData.pin, 10);
    }

    return this.prisma.student.update({
      where: { id },
      data: updateData,
      include: {
        classes: { include: { class: true } },
        profiles: { include: { profile: true } },
      },
    });
  }

  async remove(id: string, userId: string) {
    const student = await this.prisma.student.findUnique({ where: { id } });
    if (!student) throw new NotFoundException('Student not found');
    await this.verifySchoolAccess(userId, student.schoolId);

    await this.prisma.student.delete({ where: { id } });
    return { deleted: true };
  }

  async findByClass(classId: string, userId: string) {
    const cls = await this.prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundException('Class not found');
    await this.verifySchoolAccess(userId, cls.schoolId);

    return this.prisma.student.findMany({
      where: {
        classes: { some: { classId } },
      },
      include: {
        classes: { include: { class: true } },
        profiles: { include: { profile: true } },
      },
      orderBy: { lastName: 'asc' },
    });
  }

  async assignToClass(studentId: string, classId: string, userId: string) {
    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new NotFoundException('Student not found');

    const cls = await this.prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundException('Class not found');

    if (student.schoolId !== cls.schoolId) {
      throw new ForbiddenException('Student and class must belong to the same school');
    }

    await this.verifySchoolAccess(userId, student.schoolId);

    try {
      await this.prisma.classStudent.create({
        data: { studentId, classId },
      });
    } catch (e: any) {
      if (e.code === 'P2002') {
        throw new ConflictException('Student is already assigned to this class');
      }
      throw e;
    }

    return this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        classes: { include: { class: true } },
        profiles: { include: { profile: true } },
      },
    });
  }

  async unassignFromClass(studentId: string, classId: string, userId: string) {
    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new NotFoundException('Student not found');
    await this.verifySchoolAccess(userId, student.schoolId);

    await this.prisma.classStudent.delete({
      where: {
        studentId_classId: { studentId, classId },
      },
    }).catch(() => {
      throw new NotFoundException('Student is not assigned to this class');
    });

    return { unassigned: true };
  }

  async importCsv(classId: string, userId: string, fileBuffer: Buffer) {
    const cls = await this.prisma.class.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundException('Class not found');
    await this.verifySchoolAccess(userId, cls.schoolId);

    let records: any[];
    try {
      records = parse(fileBuffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch {
      throw new BadRequestException('Invalid CSV format');
    }

    const results: any[] = [];
    const errors: string[] = [];

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const firstName = row.firstName || row.first_name || row['First Name'];
      const lastName = row.lastName || row.last_name || row['Last Name'];
      const pin = row.pin || row.PIN || '1234';

      if (!firstName || !lastName) {
        errors.push(`Row ${i + 1}: missing required fields (firstName, lastName)`);
        continue;
      }

      // Validate PIN is exactly 4 digits
      if (!/^\d{4}$/.test(pin)) {
        errors.push(`Row ${i + 1}: PIN must be exactly 4 digits`);
        continue;
      }

      try {
        const studentCode = await this.generateStudentCode(cls.schoolId);
        const hashedPin = await bcrypt.hash(pin, 10);

        // Step 1: Create the student
        const student = await this.prisma.student.create({
          data: {
            firstName,
            lastName,
            studentCode,
            pin: hashedPin,
            l1Language: 'en',
            schoolId: cls.schoolId,
          },
        });

        // Step 2: Assign student to the class
        await this.prisma.classStudent.create({
          data: {
            studentId: student.id,
            classId,
          },
        });

        results.push(student);
      } catch (e: any) {
        if (e.code === 'P2002') {
          errors.push(`Row ${i + 1}: duplicate student code`);
        } else {
          errors.push(`Row ${i + 1}: ${e.message}`);
        }
      }
    }

    return { imported: results.length, errors };
  }

  async assignProfile(studentId: string, userId: string, data: {
    profileType: string;
    overrides?: Record<string, any>;
  }) {
    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new NotFoundException('Student not found');
    await this.verifySchoolAccess(userId, student.schoolId);

    const profile = await this.prisma.learnerProfile.findUnique({
      where: { type: data.profileType as any },
    });
    if (!profile) throw new NotFoundException(`Profile type "${data.profileType}" not found`);

    await this.prisma.studentProfile.upsert({
      where: {
        studentId_profileId: { studentId, profileId: profile.id },
      },
      create: {
        studentId,
        profileId: profile.id,
        overrides: data.overrides || {},
      },
      update: {
        overrides: data.overrides || {},
      },
    });

    return this.prisma.student.findUnique({
      where: { id: studentId },
      include: { profiles: { include: { profile: true } } },
    });
  }

  async removeProfile(studentId: string, userId: string, profileType: string) {
    const student = await this.prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw new NotFoundException('Student not found');
    await this.verifySchoolAccess(userId, student.schoolId);

    const profile = await this.prisma.learnerProfile.findUnique({
      where: { type: profileType as any },
    });
    if (!profile) throw new NotFoundException(`Profile type "${profileType}" not found`);

    await this.prisma.studentProfile.delete({
      where: {
        studentId_profileId: { studentId, profileId: profile.id },
      },
    }).catch(() => {
      throw new NotFoundException('Profile not assigned to this student');
    });

    return this.prisma.student.findUnique({
      where: { id: studentId },
      include: { profiles: { include: { profile: true } } },
    });
  }

  private async verifySchoolAccess(userId: string, schoolId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.schoolId !== schoolId) {
      throw new ForbiddenException('Access denied');
    }
  }
}
