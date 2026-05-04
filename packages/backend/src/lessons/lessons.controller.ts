import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  Request,
  Res,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { LessonsService } from './lessons.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { AddTextItemDto } from './dto/add-text-item.dto';
import { UpdateItemDto } from './dto/update-item.dto';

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

  @Post('classes/:classId/lessons')
  @ApiOperation({ summary: 'Create an empty lesson (add files/text afterwards)' })
  create(
    @Param('classId') classId: string,
    @Request() req: any,
    @Body() dto: CreateLessonDto,
  ) {
    return this.lessons.create(classId, req.user.sub, dto);
  }

  @Get('lessons/:id')
  @ApiOperation({ summary: 'Get lesson with items + adaptations' })
  findById(@Param('id') id: string, @Request() req: any) {
    return this.lessons.findById(id, req.user.sub);
  }

  @Patch('lessons/:id')
  @ApiOperation({ summary: 'Update lesson title / description' })
  update(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: UpdateLessonDto,
  ) {
    return this.lessons.update(id, req.user.sub, dto);
  }

  @Delete('lessons/:id')
  @ApiOperation({ summary: 'Delete a lesson and all its files' })
  remove(@Param('id') id: string, @Request() req: any) {
    return this.lessons.remove(id, req.user.sub);
  }

  // ─── Items (files + text snippets) ─────────────────────────────────

  @Post('lessons/:id/items/file')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Attach a file to the lesson' })
  addFile(
    @Param('id') id: string,
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.lessons.addFile(id, req.user.sub, file);
  }

  @Post('lessons/:id/items/text')
  @ApiOperation({ summary: 'Attach a pasted text snippet to the lesson' })
  addText(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: AddTextItemDto,
  ) {
    return this.lessons.addText(id, req.user.sub, dto);
  }

  @Patch('lessons/:id/items/:itemId')
  @ApiOperation({ summary: 'Edit a text item or reorder any item' })
  updateItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Request() req: any,
    @Body() dto: UpdateItemDto,
  ) {
    return this.lessons.updateItem(id, itemId, req.user.sub, dto);
  }

  @Delete('lessons/:id/items/:itemId')
  @ApiOperation({ summary: 'Detach an item from the lesson (deletes file from storage if applicable)' })
  removeItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Request() req: any,
  ) {
    return this.lessons.removeItem(id, itemId, req.user.sub);
  }

  @Get('lessons/:id/items/:itemId/file')
  @ApiOperation({ summary: 'Stream the raw file for a FILE item' })
  async getItemFile(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Request() req: any,
    @Res() res: Response,
  ) {
    const { buffer, mimeType, filename } = await this.lessons.getItemBuffer(
      id,
      itemId,
      req.user.sub,
    );
    res.set({
      'Content-Type': mimeType,
      'Content-Length': buffer.length,
      'Content-Disposition': `inline; filename="${encodeURIComponent(filename)}"`,
      'Cache-Control': 'private, max-age=300',
    });
    res.send(buffer);
  }
}
