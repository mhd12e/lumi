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
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { StudentDocumentCategory } from '@prisma/client';
import { StudentDocumentsService } from './student-documents.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { UpdateNotesDto } from './dto/update-notes.dto';

@ApiTags('Student Documents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('students/:studentId')
export class StudentDocumentsController {
  constructor(private readonly docs: StudentDocumentsService) {}

  @Get('documents')
  @ApiOperation({ summary: 'List documents for a student' })
  list(@Param('studentId') studentId: string, @Request() req: any) {
    return this.docs.list(studentId, req.user.sub);
  }

  @Post('documents')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Upload a document for a student (PDF, DOCX, TXT, JPG, PNG)' })
  upload(
    @Param('studentId') studentId: string,
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.docs.upload(studentId, req.user.sub, file);
  }

  @Get('documents/:docId')
  @ApiOperation({ summary: 'Get a single document with extracted text' })
  getOne(
    @Param('studentId') studentId: string,
    @Param('docId') docId: string,
    @Request() req: any,
  ) {
    return this.docs.getOne(studentId, docId, req.user.sub);
  }

  @Get('documents/:docId/file')
  @ApiOperation({ summary: 'Stream the raw document file' })
  async getFile(
    @Param('studentId') studentId: string,
    @Param('docId') docId: string,
    @Request() req: any,
    @Res() res: Response,
  ) {
    const { buffer, mimeType, filename } = await this.docs.getFileBuffer(
      studentId,
      docId,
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

  @Patch('documents/:docId')
  @ApiOperation({ summary: 'Update document category' })
  updateCategory(
    @Param('studentId') studentId: string,
    @Param('docId') docId: string,
    @Request() req: any,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.docs.updateCategory(
      studentId,
      docId,
      req.user.sub,
      dto.category as StudentDocumentCategory,
    );
  }

  @Delete('documents/:docId')
  @ApiOperation({ summary: 'Delete a document (removes from storage too)' })
  remove(
    @Param('studentId') studentId: string,
    @Param('docId') docId: string,
    @Request() req: any,
  ) {
    return this.docs.remove(studentId, docId, req.user.sub);
  }

  @Patch('notes')
  @ApiOperation({ summary: 'Update teacher notes for a student' })
  updateNotes(
    @Param('studentId') studentId: string,
    @Request() req: any,
    @Body() dto: UpdateNotesDto,
  ) {
    return this.docs.updateNotes(studentId, req.user.sub, dto.teacherNotes);
  }
}
