import { IsString, IsOptional, MinLength, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AddTextItemDto {
  @ApiPropertyOptional({ example: 'Section 1: Background' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiProperty({ example: 'Photosynthesis is the process...' })
  @IsString()
  @MinLength(1)
  content: string;
}
