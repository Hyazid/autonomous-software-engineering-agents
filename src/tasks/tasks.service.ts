import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {  TaskLogsService } from '../task-logs/task-logs.service';
@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService, private taskLogs: TaskLogsService) {}
  async findOne(id :string){
    const task = await this.prisma.agentTask.findUnique({
      where: { id }, include: { feature: { include: { project: true } } },
    });
    if (!task) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }
    return task;
  }
  async findLogs(id :string){
    const task = await this.prisma.agentTask.findUnique({
      where:{id},select:{id:true}
    });
  }
}
