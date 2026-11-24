import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import {WorkflowProcessor} from './workflow.processor/workflow.processor';
@Module({
    imports:[
        BullModule.registerQueue({
            name:'agent-workflow',
        })
    ],
    providers:[WorkflowProcessor],
    exports:[BullModule]
    
})
export class JobsModule {}
