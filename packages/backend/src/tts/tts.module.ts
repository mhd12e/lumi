import { Module } from '@nestjs/common';
import { TtsService } from './tts.service';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [StorageModule],
  providers: [TtsService],
  exports: [TtsService],
})
export class TtsModule {}
