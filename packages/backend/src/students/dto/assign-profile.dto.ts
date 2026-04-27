import { IsIn, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignProfileDto {
  @ApiProperty({ example: 'DYSLEXIA', enum: ['DYSLEXIA', 'ADHD'] })
  @IsIn(['DYSLEXIA', 'ADHD'])
  profileType: string;

  @ApiPropertyOptional({ example: { fontSize: '20px' } })
  @IsOptional()
  @IsObject()
  overrides?: Record<string, any>;
}
