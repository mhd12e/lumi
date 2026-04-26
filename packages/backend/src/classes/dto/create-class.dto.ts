import { IsString, MinLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateClassDto {
  @ApiProperty({ example: '8A Science' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiProperty({ example: '8', description: 'Numeric grade level' })
  @IsString()
  @Matches(/^\d+$/, { message: 'Grade must be a number' })
  grade: string;

  @ApiProperty({ example: 'Science' })
  @IsString()
  @MinLength(1)
  subject: string;
}
