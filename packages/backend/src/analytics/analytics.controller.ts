import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('classes/:classId')
  @ApiOperation({ summary: 'Get class engagement summary' })
  getClassEngagement(@Param('classId') classId: string, @Request() req: any) {
    return this.analytics.getClassEngagement(classId, req.user.sub);
  }

  @Get('lessons/:lessonId')
  @ApiOperation({ summary: 'Get lesson engagement detail' })
  getLessonEngagement(@Param('lessonId') lessonId: string, @Request() req: any) {
    return this.analytics.getLessonEngagement(lessonId, req.user.sub);
  }

  @Get('students/:studentId')
  @ApiOperation({ summary: 'Get student progress' })
  getStudentProgress(@Param('studentId') studentId: string) {
    return this.analytics.getStudentProgress(studentId);
  }
}
