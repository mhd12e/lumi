import { Module } from '@nestjs/common';
import { AdaptationsService } from './adaptations.service';
import { AdaptationsController } from './adaptations.controller';
import { LlmModule } from '../llm/llm.module';
import { TtsModule } from '../tts/tts.module';
import { AuditModule } from '../audit/audit.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [LlmModule, TtsModule, AuditModule, StorageModule],
  controllers: [AdaptationsController],
  providers: [AdaptationsService],
  exports: [AdaptationsService],
})
export class AdaptationsModule {}
