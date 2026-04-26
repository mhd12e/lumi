import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignProfileDto {
  @ApiProperty({ example: 'DYSLEXIA', enum: ['DYSLEXIA', 'ADHD', 'AUTISM', 'ESL', 'VISUAL', 'HEARING'] })
  @IsString()
  profileType: string;

  @ApiPropertyOptional({ example: { fontSize: '20px' } })
  @IsOptional()
  @IsObject()
  overrides?: Record<string, any>;
}
