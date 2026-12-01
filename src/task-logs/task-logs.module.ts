import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TaskLogsService } from './task-logs.service';

@Module({
  imports: [PrismaModule],
  providers: [TaskLogsService],
  exports: [TaskLogsService],
})
export class TaskLogsModule {}