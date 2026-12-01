import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import {WorkflowProcessor} from './workflow.processor/workflow.processor';
import { TaskLogsModule } from '../task-logs/task-logs.module';
@Module({
    imports:[
        BullModule.registerQueue({
            name:'agent-workflow',
        }),
        TaskLogsModule,
    ],
    providers:[WorkflowProcessor],
    exports:[BullModule]
    
})
export class JobsModule {}
