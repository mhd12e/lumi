import { IsString, MinLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateStudentDto {
  @ApiProperty({ example: 'Layla' })
  @IsString()
  @MinLength(1)
  firstName: string;

  @ApiProperty({ example: 'Al-Rashid' })
  @IsString()
  @MinLength(1)
  lastName: string;

  @ApiProperty({ example: '1234', description: 'Exactly 4 digits' })
  @IsString()
  @Matches(/^\d{4}$/, { message: 'PIN must be exactly 4 digits' })
  pin: string;
}
