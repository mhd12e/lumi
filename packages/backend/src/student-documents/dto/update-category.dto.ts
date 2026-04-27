import { IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const CATEGORIES = [
  'ASSESSMENT',
  'IEP',
  'MEDICAL',
  'BEHAVIORAL',
  'WORK_SAMPLE',
  'OTHER',
] as const;

export class UpdateCategoryDto {
  @ApiProperty({ enum: CATEGORIES })
  @IsIn(CATEGORIES as unknown as string[])
  category: (typeof CATEGORIES)[number];
}
