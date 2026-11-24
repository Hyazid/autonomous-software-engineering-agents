import { Injectable , NotFoundException} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFeatureDto } from './dto/create-feature.dto';
import {Queue} from 'bullmq';
import {InjectQueue} from '@nestjs/bullmq';
@Injectable()
export class FeaturesService {
  constructor(private prisma: PrismaService, @InjectQueue('agent-workflow') private agentWorkflowQueue: Queue) {}
    async create(projectId: string, dto: CreateFeatureDto) {
        const project = await this.prisma.project.findUnique({
            where: { id: projectId },
        });
        if (!project) {
            throw new NotFoundException(`Project with ID ${projectId} not found`);
        }
        const feature = await this.prisma.feature.create({
            data: {
                title: dto.title,
                description: dto.description,
                projectId,
                status:'QUEUED',
            },
        });
        //create task
        const task = await this.prisma.agentTask.create({
            data:{
                featureId: feature.id,
                status:'QUEUED',
            
            }
        });
        //submit task to BULLMQ
        const job = await this.agentWorkflowQueue.add('execute-feature',{taskId: task.id, featureId: feature.id, projectId},{attempts: 3, backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: true }, );
        // save BullMQ job id 
        await this.prisma.agentTask.update({where:{id:task.id},data:{bullJobId:job.id}});
        return {feature, task:{...task, bullJobId:String(job.id)}};
    }
    async findAllByProject(projectId: string) {
        const project = await this.prisma.project.findUnique({
            where: { id: projectId },
        });
        if (!project) {
            throw new NotFoundException(`Project with ID ${projectId} not found`);
        }
        return this.prisma.feature.findMany({
            where: { projectId },orderBy: { createdAt: 'desc' },
        });
    }
    async findOneByProject(projectId: string, featureId: string) {
        const project = await this.prisma.project.findUnique({
            where: { id: projectId },
        });
        if (!project) {
            throw new NotFoundException(`Project with ID ${projectId} not found`);
        }
        const feature = await this.prisma.feature.findFirst({
            where: { id: featureId, projectId },
        });
        if (!feature) {
            throw new NotFoundException(`Feature with ID ${featureId} not found in project ${projectId}`);
        }
        return feature;
    }
    async findOne(featureId: string) {
        const feature = await this.prisma.feature.findUnique({
            where: { id: featureId },include: { project: true, tasks: true },
        });
        if (!feature) {
            throw new NotFoundException(`Feature with ID ${featureId} not found`);
        }
        return feature;
    }
}
