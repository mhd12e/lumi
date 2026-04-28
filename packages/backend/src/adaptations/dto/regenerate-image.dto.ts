import { IsOptional, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RegenerateImageDto {
  @ApiPropertyOptional({
    description: 'New prompt to use. If omitted, the existing prompt is reused.',
  })
  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(800)
  prompt?: string;
}
