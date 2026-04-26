import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ClassesService } from './classes.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';

@ApiTags('Classes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('classes')
export class ClassesController {
  constructor(private readonly classes: ClassesService) {}

  @Get()
  @ApiOperation({ summary: 'List classes in teacher\'s school' })
  findAll(@Request() req: any) {
    return this.classes.findAllByTeacher(req.user.sub);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new class' })
  create(@Request() req: any, @Body() dto: CreateClassDto) {
    return this.classes.create(req.user.sub, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get class with students' })
  findById(@Param('id') id: string, @Request() req: any) {
    return this.classes.findById(id, req.user.sub);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update class' })
  update(@Param('id') id: string, @Request() req: any, @Body() dto: UpdateClassDto) {
    return this.classes.update(id, req.user.sub, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete class' })
  remove(@Param('id') id: string, @Request() req: any) {
    return this.classes.remove(id, req.user.sub);
  }
}
