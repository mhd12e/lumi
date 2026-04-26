import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get school-wide dashboard stats' })
  getDashboard(@Request() req: any) {
    return this.admin.getDashboard(req.user.sub);
  }

  @Get('teachers')
  @ApiOperation({ summary: 'List all teachers' })
  listTeachers(@Request() req: any) {
    return this.admin.listTeachers(req.user.sub);
  }

  @Post('teachers')
  @ApiOperation({ summary: 'Create a new teacher' })
  createTeacher(@Request() req: any, @Body() dto: CreateTeacherDto) {
    return this.admin.createTeacher(req.user.sub, dto);
  }

  @Patch('teachers/:id/role')
  @ApiOperation({ summary: 'Change teacher role' })
  updateRole(@Request() req: any, @Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.admin.updateRole(req.user.sub, id, dto.role);
  }

  @Delete('teachers/:id')
  @ApiOperation({ summary: 'Delete a teacher' })
  deleteTeacher(@Request() req: any, @Param('id') id: string) {
    return this.admin.deleteTeacher(req.user.sub, id);
  }

  @Get('students')
  @ApiOperation({ summary: 'List all students' })
  listStudents(@Request() req: any) {
    return this.admin.listStudents(req.user.sub);
  }

  @Delete('students/:id')
  @ApiOperation({ summary: 'Delete a student' })
  deleteStudent(@Request() req: any, @Param('id') id: string) {
    return this.admin.deleteStudent(req.user.sub, id);
  }

  @Get('activity/teachers/:id')
  @ApiOperation({ summary: 'Get teacher activity detail' })
  getTeacherActivity(@Request() req: any, @Param('id') id: string) {
    return this.admin.getTeacherActivity(req.user.sub, id);
  }

  @Get('activity/students/:id')
  @ApiOperation({ summary: 'Get student activity detail' })
  getStudentActivity(@Request() req: any, @Param('id') id: string) {
    return this.admin.getStudentActivity(req.user.sub, id);
  }
}
