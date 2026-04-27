import {
  Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Request,
  UseInterceptors, UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { StudentsService } from './students.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { AssignProfileDto } from './dto/assign-profile.dto';

@ApiTags('Students')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  @Get('students')
  @ApiOperation({ summary: 'List all students in the teacher\'s school' })
  findAll(@Request() req: any) {
    return this.students.findAll(req.user.sub);
  }

  @Get('students/:id')
  @ApiOperation({ summary: 'Get one student with profile, classes, and teacher notes' })
  findOne(@Param('id') id: string, @Request() req: any) {
    return this.students.findById(id, req.user.sub);
  }

  @Post('students')
  @ApiOperation({ summary: 'Create a student (no class assignment)' })
  create(@Request() req: any, @Body() dto: CreateStudentDto) {
    return this.students.create(req.user.sub, dto);
  }

  @Patch('students/:id')
  @ApiOperation({ summary: 'Update student' })
  update(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.students.update(id, req.user.sub, dto);
  }

  @Delete('students/:id')
  @ApiOperation({ summary: 'Delete student' })
  remove(@Param('id') id: string, @Request() req: any) {
    return this.students.remove(id, req.user.sub);
  }

  @Get('classes/:classId/students')
  @ApiOperation({ summary: 'List students in a class' })
  findByClass(@Param('classId') classId: string, @Request() req: any) {
    return this.students.findByClass(classId, req.user.sub);
  }

  @Post('classes/:classId/students/:studentId/assign')
  @ApiOperation({ summary: 'Assign a student to a class' })
  assignToClass(
    @Param('classId') classId: string,
    @Param('studentId') studentId: string,
    @Request() req: any,
  ) {
    return this.students.assignToClass(studentId, classId, req.user.sub);
  }

  @Delete('classes/:classId/students/:studentId/unassign')
  @ApiOperation({ summary: 'Unassign a student from a class' })
  unassignFromClass(
    @Param('classId') classId: string,
    @Param('studentId') studentId: string,
    @Request() req: any,
  ) {
    return this.students.unassignFromClass(studentId, classId, req.user.sub);
  }

  @Post('classes/:classId/students/import')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Import students from CSV and assign to class' })
  importCsv(
    @Param('classId') classId: string,
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.students.importCsv(classId, req.user.sub, file.buffer);
  }

  @Post('students/:id/profiles')
  @ApiOperation({ summary: 'Assign or update a learner profile for a student' })
  assignProfile(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: AssignProfileDto,
  ) {
    return this.students.assignProfile(id, req.user.sub, dto);
  }

  @Delete('students/:id/profiles/:profileType')
  @ApiOperation({ summary: 'Remove a learner profile from a student' })
  removeProfile(
    @Param('id') id: string,
    @Param('profileType') profileType: string,
    @Request() req: any,
  ) {
    return this.students.removeProfile(id, req.user.sub, profileType);
  }
}
