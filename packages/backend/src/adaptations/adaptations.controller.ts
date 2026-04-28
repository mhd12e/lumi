import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Request, Res } from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AdaptationsService } from './adaptations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TriggerAdaptationDto, RegenerateWithHintDto } from './dto/trigger-adaptation.dto';
import { UpdateAdaptationDto } from './dto/update-adaptation.dto';
import { RegenerateImageDto } from './dto/regenerate-image.dto';

@ApiTags('Adaptations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class AdaptationsController {
  constructor(private readonly adaptations: AdaptationsService) {}

  @Post('lessons/:lessonId/adapt')
  @ApiOperation({ summary: 'Trigger personalized adaptation for selected students' })
  trigger(
    @Param('lessonId') lessonId: string,
    @Request() req: any,
    @Body() dto: TriggerAdaptationDto,
  ) {
    return this.adaptations.triggerAdaptation(lessonId, req.user.sub, dto.studentIds);
  }

  @Post('adaptations/:id/regenerate')
  @ApiOperation({ summary: 'Regenerate this student\'s adaptation with a one-time teacher hint' })
  regenerate(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: RegenerateWithHintDto,
  ) {
    return this.adaptations.regenerateWithHint(id, req.user.sub, dto.hint);
  }

  @Get('lessons/:lessonId/adaptations')
  @ApiOperation({ summary: 'List adaptations for a lesson' })
  findByLesson(@Param('lessonId') lessonId: string, @Request() req: any) {
    return this.adaptations.findByLesson(lessonId, req.user.sub);
  }

  @Get('adaptations/:id')
  @ApiOperation({ summary: 'Get adaptation details' })
  findById(@Param('id') id: string, @Request() req: any) {
    return this.adaptations.findById(id, req.user.sub);
  }

  @Patch('adaptations/:id')
  @ApiOperation({ summary: 'Edit adaptation content' })
  update(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: UpdateAdaptationDto,
  ) {
    return this.adaptations.update(id, req.user.sub, dto);
  }

  @Post('adaptations/:id/approve')
  @ApiOperation({ summary: 'Approve adaptation for distribution' })
  approve(@Param('id') id: string, @Request() req: any) {
    return this.adaptations.approve(id, req.user.sub);
  }

  @Post('adaptations/:id/distribute')
  @ApiOperation({ summary: 'Distribute adaptation to students' })
  distribute(@Param('id') id: string, @Request() req: any) {
    return this.adaptations.distribute(id, req.user.sub);
  }

  @Post('adaptations/:id/generate-audio')
  @ApiOperation({ summary: 'Generate TTS audio for an adaptation' })
  generateAudio(@Param('id') id: string, @Request() req: any) {
    return this.adaptations.generateAudio(id, req.user.sub);
  }

  // ─── Generated images ───────────────────────────────────────────

  @Get('adaptations/:id/generated-images/:imageId')
  @ApiOperation({ summary: 'Stream a generated image (student or teacher of the class)' })
  async getImage(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
    @Request() req: any,
    @Res() res: Response,
  ) {
    const callerType: 'teacher' | 'student' = req.user?.type === 'student' ? 'student' : 'teacher';
    const { buffer, mime } = await this.adaptations.getGeneratedImageBuffer(
      id,
      imageId,
      req.user.sub,
      callerType,
    );
    res.set({
      'Content-Type': mime,
      'Content-Length': buffer.length,
      'Cache-Control': 'private, max-age=86400',
    });
    res.send(buffer);
  }

  @Post('adaptations/:id/generated-images/:imageId/regenerate')
  @ApiOperation({ summary: 'Regenerate a single image (optionally with a new prompt). Teacher only.' })
  regenerateImage(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
    @Request() req: any,
    @Body() dto: RegenerateImageDto,
  ) {
    return this.adaptations.regenerateImage(id, imageId, req.user.sub, dto.prompt);
  }

  @Delete('adaptations/:id/generated-images/:imageId')
  @ApiOperation({ summary: 'Remove a generated image from this adaptation. Teacher only.' })
  removeImage(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
    @Request() req: any,
  ) {
    return this.adaptations.removeGeneratedImage(id, imageId, req.user.sub);
  }
}
