import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
@Injectable()
export class OrchestrationService {
  constructor(
    @InjectQueue('agent-workflow') private readonly workflowQueue: Queue,
  ) {}
  async submitworkflow(feature :string){
    const job = await this.workflowQueue.add('workflow-job', { feature, submitedAt: new Date().toISOString() });
 return { jobId: job.id , status:'QUEUED', feature};
 };
}
