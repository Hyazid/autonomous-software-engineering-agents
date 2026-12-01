import { Module } from '@nestjs/common';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TaskLogsModule } from '../task-logs/task-logs.module';

@Module({
  imports: [TaskLogsModule],
  controllers: [TasksController],
  providers: [TasksService]
})
export class TasksModule {}
