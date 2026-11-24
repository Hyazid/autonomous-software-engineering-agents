import { Module } from '@nestjs/common';
import { OrchestrationService } from './orchestration.service';
import { JobsModule } from '../jobs/jobs.module';
import { OrchestrationController } from './orchestration.controller';
@Module({
  imports: [JobsModule],
  providers: [OrchestrationService],
  exports: [OrchestrationService],
  controllers: [OrchestrationController],
})
export class OrchestrationModule {}
