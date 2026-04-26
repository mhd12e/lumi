import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateLessonTextDto {
  @ApiProperty({ example: 'class-uuid-here' })
  @IsString()
  classId: string;

  @ApiProperty({ example: 'Photosynthesis' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiProperty({ example: 'Photosynthesis is the process by which plants...' })
  @IsString()
  @MinLength(10)
  text: string;
}
