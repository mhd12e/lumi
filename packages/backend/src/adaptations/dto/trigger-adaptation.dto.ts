import { IsArray, IsString, ArrayMinSize } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class TriggerAdaptationDto {
  @ApiProperty({
    example: ['DYSLEXIA', 'ADHD', 'AUTISM', 'ESL', 'VISUAL', 'HEARING'],
    description: 'Profile types to generate adaptations for',
  })
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  profileTypes: string[];
}
