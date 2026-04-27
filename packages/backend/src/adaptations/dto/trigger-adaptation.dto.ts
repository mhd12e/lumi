import { IsArray, IsString, ArrayMinSize } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class TriggerAdaptationDto {
  @ApiProperty({
    example: ['11111111-2222-3333-4444-555555555555'],
    description: 'IDs of students to generate personalized adaptations for. Each adaptation is built from the student\'s profile baseline (DYSLEXIA/ADHD or null), uploaded documents, and teacher notes.',
  })
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  studentIds: string[];
}

export class RegenerateWithHintDto {
  @ApiProperty({
    example: 'Make examples about football, she loves football',
    description: 'A teacher hint added to the system prompt for a single regeneration pass.',
  })
  @IsString()
  hint: string;
}
