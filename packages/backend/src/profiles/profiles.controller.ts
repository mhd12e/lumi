import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProfilesService } from './profiles.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Profiles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get()
  @ApiOperation({ summary: 'List all learner profile types' })
  findAll() {
    return this.profiles.findAll();
  }

  @Get(':type')
  @ApiOperation({ summary: 'Get a learner profile by type' })
  findByType(@Param('type') type: string) {
    return this.profiles.findByType(type);
  }
}
