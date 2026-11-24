import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Processor('agent-workflow')
@Injectable()
export class WorkflowProcessor extends WorkerHost {
  private readonly logger = new Logger(WorkflowProcessor.name);
  constructor(private prisma: PrismaService) {
    super();
  }

  async process(job: Job):Promise<any>{
    const { taskId, featureId}= job.data;
    this.logger.log(`Processing job ${job.id} for task ${taskId} and feature ${featureId}`);
    //UPDATE TASK STATUS TO IN_PROGRESS
    await this.prisma.agentTask.update({where:{id:taskId}, data:{status:'RUNNING',startedAt:new Date()}});
    //UPDATE FEATURE STATUS TO IN_PROGRESS
    await this.prisma.feature.update({where:{id:featureId}, data:{status:'ANALYZING'}})
    try{
      // Simulate workflow execution
      await new Promise((resolve) => setTimeout(resolve, 5000));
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
      this.logger.log(`Task ${taskId} completed`);

      return result;
    }catch(error){
      await this.prisma.agentTask.update({
        where: { id: taskId },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          error: error instanceof Error ? error.message : String(error),
        },
      });
      throw error;
    }
  }
}
