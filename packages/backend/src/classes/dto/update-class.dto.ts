import { IsOptional, IsString, Matches } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateClassDto {
  @ApiPropertyOptional({ example: '8A Science' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: '8', description: 'Numeric grade level' })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/, { message: 'Grade must be a number' })
  grade?: string;

  @ApiPropertyOptional({ example: 'Science' })
  @IsOptional()
  @IsString()
  subject?: string;
}
