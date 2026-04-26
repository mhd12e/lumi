import { IsOptional, IsObject } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateAdaptationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  adaptedContent?: any;
}
