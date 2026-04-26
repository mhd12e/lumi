import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateRoleDto {
  @ApiProperty({ enum: ['TEACHER', 'ADMIN'] })
  @IsEnum(['TEACHER', 'ADMIN'] as const)
  role: 'TEACHER' | 'ADMIN';
}
