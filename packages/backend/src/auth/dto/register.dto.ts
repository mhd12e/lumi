import { IsEmail, IsString, IsOptional, MinLength, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'admin@school.edu' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SecurePass123!' })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @ApiProperty({ example: 'Jane Smith' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiPropertyOptional({ example: 'Al Noor International Academy' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  schoolName?: string;

  @ApiPropertyOptional({ example: 'ALNOOR-2026' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  schoolCode?: string;
}
