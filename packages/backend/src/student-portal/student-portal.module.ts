import { Module } from '@nestjs/common';
import { StudentPortalService } from './student-portal.service';
import { StudentPortalController } from './student-portal.controller';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [StorageModule],
  controllers: [StudentPortalController],
  providers: [StudentPortalService],
})
export class StudentPortalModule {}
