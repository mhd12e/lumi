import { Module } from '@nestjs/common';
import { AdaptationsService } from './adaptations.service';
import { AdaptationsController } from './adaptations.controller';
import { LlmModule } from '../llm/llm.module';
import { TtsModule } from '../tts/tts.module';

@Module({
  imports: [LlmModule, TtsModule],
  controllers: [AdaptationsController],
  providers: [AdaptationsService],
  exports: [AdaptationsService],
})
export class AdaptationsModule {}
