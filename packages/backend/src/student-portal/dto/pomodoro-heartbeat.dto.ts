import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsString, Max, Min } from 'class-validator';

export class PomodoroHeartbeatDto {
  @ApiProperty({ description: 'true for focus phase, false for break' })
  @IsBoolean()
  isFocus!: boolean;

  @ApiProperty({ description: 'ISO timestamp when this phase ends' })
  @IsString()
  endsAt!: string;

  @ApiProperty({ description: 'Whether the timer is actively running' })
  @IsBoolean()
  isActive!: boolean;

  @ApiProperty({ description: 'Focus phase length in minutes', minimum: 1, maximum: 90 })
  @IsInt()
  @Min(1)
  @Max(90)
  focusMinutes!: number;

  @ApiProperty({ description: 'Break phase length in minutes', minimum: 1, maximum: 60 })
  @IsInt()
  @Min(1)
  @Max(60)
  breakMinutes!: number;
}
