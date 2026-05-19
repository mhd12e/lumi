import { Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards, Request, Res, Header, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { StudentPortalService } from './student-portal.service';
import { StorageService } from '../storage/storage.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { LogEventDto } from './dto/log-event.dto';
import { PomodoroHeartbeatDto } from './dto/pomodoro-heartbeat.dto';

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

  @Get('pomodoro')
  @ApiOperation({ summary: 'Get my current Pomodoro session if active' })
  getPomodoro(@Request() req: any) {
    return this.portal.getPomodoro(req.user.sub);
  }

  @Put('pomodoro')
  @HttpCode(200)
  @ApiOperation({ summary: 'Start or heartbeat my Pomodoro session (TTL 15s)' })
  putPomodoro(@Request() req: any, @Body() dto: PomodoroHeartbeatDto) {
    return this.portal.upsertPomodoro(req.user.sub, dto);
  }

  @Delete('pomodoro')
  @HttpCode(204)
  @ApiOperation({ summary: 'Stop my Pomodoro session' })
  deletePomodoro(@Request() req: any) {
    return this.portal.deletePomodoro(req.user.sub);
  }

  @Get('lessons/:id/checkpoint-audio')
  @ApiOperation({ summary: 'Stream a checkpoint hint or reveal MP3' })
  async getCheckpointAudio(
    @Param('id') id: string,
    @Query('section') sectionIdx: string,
    @Query('checkpoint') cpIdx: string,
    @Query('kind') kind: string,
    @Query('level') level: string | undefined,
    @Res() res: Response,
  ) {
    const section = parseInt(sectionIdx ?? '', 10);
    const checkpoint = parseInt(cpIdx ?? '', 10);
    const lvlParsed = parseInt(level ?? '0', 10);
    const lvl = Number.isFinite(lvlParsed) && lvlParsed >= 0 ? lvlParsed : 0;
    if (!Number.isFinite(section) || !Number.isFinite(checkpoint) || (kind !== 'hint' && kind !== 'reveal' && kind !== 'question')) {
      return res.status(400).json({ message: 'Invalid section, checkpoint, or kind' });
    }
    const key = await this.portal.getCheckpointAudioKey(id, section, checkpoint, kind as 'hint' | 'reveal' | 'question', lvl);
    if (!key) return res.status(404).json({ message: 'No checkpoint audio' });
    const buffer = await this.storage.getBuffer(key);
    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': buffer.length,
      'Cache-Control': 'public, max-age=86400',
    });
    res.send(buffer);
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
