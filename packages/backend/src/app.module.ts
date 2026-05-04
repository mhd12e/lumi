import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { MinioModule } from './minio/minio.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { SchoolsModule } from './schools/schools.module';
import { ClassesModule } from './classes/classes.module';
import { StudentsModule } from './students/students.module';
import { ProfilesModule } from './profiles/profiles.module';
import { StorageModule } from './storage/storage.module';
import { LessonsModule } from './lessons/lessons.module';
import { LlmModule } from './llm/llm.module';
import { AdaptationsModule } from './adaptations/adaptations.module';
import { StudentPortalModule } from './student-portal/student-portal.module';
import { TtsModule } from './tts/tts.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuditModule } from './audit/audit.module';
import { ComplianceModule } from './compliance/compliance.module';
import { AdminModule } from './admin/admin.module';
import { StudentDocumentsModule } from './student-documents/student-documents.module';
import { DemoModeGuard } from './common/demo-mode.guard';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    PrismaModule,
    RedisModule,
    MinioModule,
    HealthModule,
    AuthModule,
    UsersModule,
    SchoolsModule,
    ClassesModule,
    StudentsModule,
    ProfilesModule,
    StorageModule,
    LessonsModule,
    LlmModule,
    AdaptationsModule,
    StudentPortalModule,
    TtsModule,
    AnalyticsModule,
    AuditModule,
    ComplianceModule,
    AdminModule,
    StudentDocumentsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: DemoModeGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
