import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { TaskLogsService } from '../../task-logs/task-logs.service';

@Processor('agent-workflow')
@Injectable()
export class WorkflowProcessor extends WorkerHost {
  private readonly logger = new Logger(WorkflowProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly taskLogs: TaskLogsService,
  ) {
    super();
  }

  async process(job: Job): Promise<any> {
    const { taskId, featureId } = job.data;

    this.logger.log(`Processing task ${taskId}`);

    try {
      // 1. Record task start
      await this.prisma.agentTask.update({
        where: { id: taskId },
        data: {
          status: 'RUNNING',
          startedAt: new Date(),
        },
      });

      await this.taskLogs.create(
        taskId,
        'TASK_STARTED',
        'Worker started task execution',
        { bullJobId: job.id },
      );

      // 2. Update feature status
      await this.prisma.feature.update({
        where: { id: featureId },
        data: { status: 'ANALYZING' },
      });

      await this.taskLogs.create(
        taskId,
        'ANALYSIS_STARTED',
        'Feature analysis started',
      );

      // 3. Simulate execution
      await new Promise((resolve) => setTimeout(resolve, 3000));

      await this.taskLogs.create(
        taskId,
        'ANALYSIS_COMPLETED',
        'Feature analysis simulation completed',
      );

      // 4. Save task result
      const result = {
        message: 'Workflow simulation completed',
        taskId,
        featureId,
        completedAt: new Date().toISOString(),
      };

      await this.prisma.agentTask.update({
        where: { id: taskId },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          result,
        },
      });

      await this.taskLogs.create(
        taskId,
        'TASK_COMPLETED',
        'Workflow simulation completed successfully',
        { result },
      );

      this.logger.log(`Task ${taskId} completed`);

      return result;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);

      await this.prisma.agentTask.update({
        where: { id: taskId },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          error: message,
        },
      });

      await this.taskLogs.create(
        taskId,
        'TASK_FAILED',
        message,
      );

      throw error;
    }
  }
}
