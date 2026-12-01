import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { LlmModule } from '../llm/llm.module';
import { RepositoryInspectionModule } from
  '../repository-inspection/repository-inspection.module';

import { FeatureAnalysisService } from './feature-analysis.service';
import { FeatureAnalysisController } from './feature-analysis.controller';

@Module({
  imports: [
    PrismaModule,
    LlmModule,
    RepositoryInspectionModule,
    
  ],
  controllers: [FeatureAnalysisController],
  providers: [FeatureAnalysisService],
  exports: [FeatureAnalysisService],
})
export class FeatureAnalysisModule {}