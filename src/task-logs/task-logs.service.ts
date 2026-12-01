import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
@Injectable()
export class TaskLogsService {
    constructor (private readonly prisma:PrismaService){}
    async create(taskId:string, event:string, message:string, metadata?: Prisma.InputJsonValue){
        return this.prisma.taskLog.create({
            data:{
                taskId,event,message,metadata
            }
        })
    }
    async findByTask (taskId: string ){
        return this.prisma.taskLog.findMany({
            where:{taskId}, orderBy:{ createdAt:'asc'}
        })
    }
}
