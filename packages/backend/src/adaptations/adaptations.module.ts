import { Module } from '@nestjs/common';
import { AdaptationsService } from './adaptations.service';
import { AdaptationsController } from './adaptations.controller';
import { LlmModule } from '../llm/llm.module';
import { TtsModule } from '../tts/tts.module';
import { AuditModule } from '../audit/audit.module';
import { StorageModule } from '../storage/storage.module';
import { ImageGenerationModule } from '../image-generation/image-generation.module';

@Module({
  imports: [LlmModule, TtsModule, AuditModule, StorageModule, ImageGenerationModule],
  controllers: [AdaptationsController],
  providers: [AdaptationsService],
  exports: [AdaptationsService],
})
export class AdaptationsModule {}
