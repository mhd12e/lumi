import { IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateNotesDto {
  @ApiProperty({ description: 'Free-text observations about the student. Max 10,000 chars.' })
  @IsString()
  @MaxLength(10_000)
  teacherNotes: string;
}
