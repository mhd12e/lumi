import { IsOptional, IsString, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Jane Smith' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ enum: ['TEACHER', 'ADMIN'] })
  @IsOptional()
  @IsEnum(['TEACHER', 'ADMIN'] as const)
  role?: 'TEACHER' | 'ADMIN';
}
