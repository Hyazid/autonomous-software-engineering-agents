
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { LlmModule } from '../llm/llm.module';
import { RepositoryInspectionModule } from '../repository-inspection/repository-inspection.module';

import { PlanningController } from './planning.controller';
import { PlanningService } from './planning.service';
import { PlanValidationService } from './plan-validation.service';

@Module({
  imports: [
    PrismaModule,
    LlmModule,
    RepositoryInspectionModule,
  ],
  controllers: [PlanningController],
  providers: [PlanningService, PlanValidationService],
  exports: [PlanningService, PlanValidationService],
})
export class PlanningModule {}
