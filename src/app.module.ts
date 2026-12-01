import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ProjectsModule } from './projects/projects.module';
import { FeaturesModule } from './features/features.module';
import { OrchestrationModule } from './orchestration/orchestration.module';
import { JobsModule } from './jobs/jobs.module';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from './prisma/prisma.module';
import { TasksModule } from './tasks/tasks.module';
import { TaskLogsModule } from './task-logs/task-logs.module';
import { VerificationModule } from './verification/verification.module';
import { RepositoryInspectionModule } from './repository-inspection/repository-inspection.module';
import { FeatureAnalysisModule } from './feature-analysis/feature-analysis.module';
import { PlanningModule } from './planning/planning.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number(process.env.REDIS_PORT ?? 6379),
      },
    }),
    ProjectsModule,FeatureAnalysisModule, FeaturesModule, OrchestrationModule, JobsModule, PrismaModule, TasksModule, TaskLogsModule, VerificationModule, RepositoryInspectionModule, PlanningModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
