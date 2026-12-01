import { Module } from '@nestjs/common';
import { VerificationService } from './verification.service';
import { TaskLogsModule } from '../task-logs/task-logs.module';
import { VerificationController } from './verification.controller';

@Module({
  imports: [TaskLogsModule],
  providers: [VerificationService],
  exports: [VerificationService],
  controllers: [VerificationController],
})
export class VerificationModule {}