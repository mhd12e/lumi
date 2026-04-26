import {
  Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Request,
  UseInterceptors, UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { LessonsService } from './lessons.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateLessonTextDto } from './dto/create-lesson-text.dto';
import { UpdateExtractionDto } from './dto/update-extraction.dto';

@ApiTags('Lessons')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class LessonsController {
  constructor(private readonly lessons: LessonsService) {}

  @Get('classes/:classId/lessons')
  @ApiOperation({ summary: 'List lessons in a class' })
  findByClass(@Param('classId') classId: string, @Request() req: any) {
    return this.lessons.findByClass(classId, req.user.sub);
  }

  @Post('lessons/upload')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        classId: { type: 'string' },
      },
    },
  })
  @ApiOperation({ summary: 'Upload a lesson file (PDF, DOCX, TXT)' })
  upload(
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
    @Body('classId') classId: string,
  ) {
    return this.lessons.uploadFile(classId, req.user.sub, file);
  }

  @Post('lessons/text')
  @ApiOperation({ summary: 'Create lesson from pasted text' })
  createFromText(
    @Request() req: any,
    @Body() dto: CreateLessonTextDto,
  ) {
    return this.lessons.createFromText(dto.classId, req.user.sub, dto);
  }

  @Get('lessons/:id')
  @ApiOperation({ summary: 'Get lesson details' })
  findById(@Param('id') id: string, @Request() req: any) {
    return this.lessons.findById(id, req.user.sub);
  }

  @Get('lessons/:id/extraction')
  @ApiOperation({ summary: 'Get extracted content preview' })
  getExtraction(@Param('id') id: string, @Request() req: any) {
    return this.lessons.getExtraction(id, req.user.sub);
  }

  @Patch('lessons/:id/extraction')
  @ApiOperation({ summary: 'Edit extracted content before adaptation' })
  updateExtraction(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: UpdateExtractionDto,
  ) {
    return this.lessons.updateExtraction(id, req.user.sub, dto);
  }

  @Delete('lessons/:id')
  @ApiOperation({ summary: 'Delete a lesson' })
  remove(@Param('id') id: string, @Request() req: any) {
    return this.lessons.remove(id, req.user.sub);
  }
}
