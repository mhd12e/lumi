import { Controller, Get, Post, Param, Body, Query, UseGuards, Request, Res, Header } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { StudentPortalService } from './student-portal.service';
import { StorageService } from '../storage/storage.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { LogEventDto } from './dto/log-event.dto';

@ApiTags('Student Portal')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('me')
export class StudentPortalController {
  constructor(
    private readonly portal: StudentPortalService,
    private readonly storage: StorageService,
  ) {}

  @Get('classes')
  @ApiOperation({ summary: 'Get my assigned classes with progress' })
  getMyClasses(@Request() req: any) {
    return this.portal.getMyClasses(req.user.sub);
  }

  @Get('lessons')
  @ApiOperation({ summary: 'Get student\'s assigned lessons' })
  getMyLessons(@Request() req: any, @Query('classId') classId?: string) {
    return this.portal.getMyLessons(req.user.sub, classId);
  }

  @Get('lessons/:id')
  @ApiOperation({ summary: 'Get lesson content for student' })
  getLesson(@Param('id') id: string, @Request() req: any) {
    return this.portal.getLesson(id, req.user.sub);
  }

  @Post('lessons/:id/event')
  @ApiOperation({ summary: 'Log engagement event (view, complete, feedback)' })
  logEvent(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: LogEventDto,
  ) {
    return this.portal.logEvent(id, req.user.sub, dto.eventType, dto.payload);
  }

  @Get('progress')
  @ApiOperation({ summary: 'Get my progress and streak' })
  getMyProgress(@Request() req: any) {
    return this.portal.getMyProgress(req.user.sub);
  }

  @Get('image-search')
  @ApiOperation({ summary: 'Search Pexels for a word image' })
  searchImage(@Query('q') query: string) {
    return this.portal.searchImage(query);
  }

  @Get('lessons/:id/audio')
  @ApiOperation({ summary: 'Stream lesson audio (supports ?section=N)' })
  async getAudio(
    @Param('id') id: string,
    @Request() req: any,
    @Res() res: Response,
    @Query('section') sectionIdx?: string,
  ) {
    const audioKey = await this.portal.getAudioKey(id, req.user.sub, sectionIdx ? parseInt(sectionIdx) : undefined);
    if (!audioKey) {
      return res.status(404).json({ message: 'No audio available' });
    }
    const buffer = await this.storage.getBuffer(audioKey);
    res.set({
      'Content-Type': audioKey.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav',
      'Content-Length': buffer.length,
      'Cache-Control': 'public, max-age=86400',
    });
    res.send(buffer);
  }
}
