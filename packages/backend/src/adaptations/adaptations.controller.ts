import { Controller, Get, Post, Patch, Param, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AdaptationsService } from './adaptations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TriggerAdaptationDto } from './dto/trigger-adaptation.dto';
import { UpdateAdaptationDto } from './dto/update-adaptation.dto';

@ApiTags('Adaptations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class AdaptationsController {
  constructor(private readonly adaptations: AdaptationsService) {}

  @Post('lessons/:lessonId/adapt')
  @ApiOperation({ summary: 'Trigger adaptation for selected profiles' })
  trigger(
    @Param('lessonId') lessonId: string,
    @Request() req: any,
    @Body() dto: TriggerAdaptationDto,
  ) {
    return this.adaptations.triggerAdaptation(lessonId, req.user.sub, dto.profileTypes);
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
}
