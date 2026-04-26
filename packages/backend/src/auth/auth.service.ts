import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';

const PROFILE_CONFIGS: Record<string, any> = {
  DYSLEXIA: { maxWordsPerSentence: 12, font: 'OpenDyslexic', fontSize: '18px', lineHeight: 1.8, letterSpacing: '0.05em', background: '#FBF0D9', textColor: '#1a1a1a', maxLineWidth: '60ch', audioEnabled: true },
  ADHD: { chunkSize: 175, checkpointsEnabled: true, font: 'Inter', fontSize: '16px', progressBar: true, timerOption: true, streakTracking: true },
  AUTISM: { flagIdioms: true, literalLanguage: true, explicitStructure: true, font: 'Inter', fontSize: '16px', mutedColors: true, predictableLayout: true, lessonPreview: true },
  ESL: { simplifiedGrammar: true, bilingualGlossary: true, font: 'Noto Sans', fontSize: '16px', l1AudioEnabled: true, wordTranslation: true },
  VISUAL: { minFontSize: '24px', maxFontSize: '48px', contrastRatio: 7, semanticHtml: true, screenReaderOptimized: true, keyboardNavigation: true, audioVersion: true },
  HEARING: { transcriptionEnabled: true, visualFirst: true, closedCaptions: true, font: 'Inter', fontSize: '16px', iconGlossary: true },
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async getSetupStatus() {
    const count = await this.prisma.user.count();
    return { needsSetup: count === 0 };
  }

  async register(dto: {
    email: string;
    password: string;
    name: string;
    schoolName?: string;
    schoolCode?: string;
  }) {
    // Use a transaction to prevent race conditions on bootstrap
    return this.prisma.$transaction(async (tx) => {
      const userCount = await tx.user.count();

      if (userCount > 0) {
        throw new ForbiddenException('Registration is closed. Contact your administrator.');
      }

      // Bootstrap mode — first user becomes admin
      if (!dto.schoolName || !dto.schoolCode) {
        throw new BadRequestException('School name and school code are required for initial setup');
      }

      const existingSchool = await tx.school.findUnique({ where: { code: dto.schoolCode } });
      if (existingSchool) {
        throw new ConflictException('School code already exists');
      }

      // Create school
      const school = await tx.school.create({
        data: {
          name: dto.schoolName,
          code: dto.schoolCode,
        },
      });

      // Create admin user
      const passwordHash = await bcrypt.hash(dto.password, 10);
      const user = await tx.user.create({
        data: {
          email: dto.email,
          passwordHash,
          name: dto.name,
          role: 'ADMIN',
          schoolId: school.id,
        },
      });

      // Create learner profiles
      for (const [type, config] of Object.entries(PROFILE_CONFIGS)) {
        await tx.learnerProfile.upsert({
          where: { type: type as any },
          create: { type: type as any, config },
          update: { config },
        });
      }

      return this.generateTokens({ sub: user.id, role: user.role, type: 'teacher' });
    });
  }

  async login(dto: { email: string; password: string }) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.generateTokens({ sub: user.id, role: user.role, type: 'teacher' });
  }

  async studentLogin(dto: { studentCode: string; pin: string }) {
    const student = await this.prisma.student.findUnique({
      where: { studentCode: dto.studentCode },
    });
    if (!student) {
      throw new UnauthorizedException('Invalid student code or PIN');
    }

    const pinValid = await bcrypt.compare(dto.pin, student.pin);
    if (!pinValid) {
      throw new UnauthorizedException('Invalid student code or PIN');
    }

    return this.generateTokens({ sub: student.id, role: 'STUDENT', type: 'student' });
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwt.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
      });
      return this.generateTokens({ sub: payload.sub, role: payload.role, type: payload.type });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async getProfile(userId: string, type: string) {
    if (type === 'student') {
      const student = await this.prisma.student.findUnique({
        where: { id: userId },
        include: { classes: { include: { class: true } }, profiles: { include: { profile: true } }, school: true },
      });
      if (!student) throw new UnauthorizedException('Student not found');
      return { ...student, role: 'STUDENT', type: 'student' };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { school: true },
    });
    if (!user) throw new UnauthorizedException('User not found');
    const { passwordHash, ...result } = user;
    return { ...result, type: 'teacher' };
  }

  private generateTokens(payload: { sub: string; role: string; type: string }) {
    const accessToken = this.jwt.sign({ ...payload });
    const refreshToken = this.jwt.sign({ ...payload }, {
      secret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
      expiresIn: '7d' as any,
    });
    return { accessToken, refreshToken };
  }
}
