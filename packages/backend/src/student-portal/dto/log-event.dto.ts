import { IsString, IsOptional, IsObject, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LogEventDto {
  @ApiProperty({ enum: ['VIEW', 'COMPLETE', 'CHECKPOINT_ANSWER', 'FEEDBACK'] })
  @IsString()
  eventType: string;

  @ApiPropertyOptional({ example: { rating: 'up', comment: 'Very helpful!' } })
  @IsOptional()
  @IsObject()
  payload?: any;
}
