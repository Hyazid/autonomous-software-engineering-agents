import { Controller , Get , Param} from '@nestjs/common';
import { TasksService } from './tasks.service';
@Controller('tasks')
export class TasksController {
    constructor(private readonly taskService: TasksService){}
    @Get(':id')
    async findOne(@Param('id') id: string) {
        return this.taskService.findOne(id);
    }
    @Get(':id/logs')
    async findLogs(@Param('id') id: string) {
        return this.taskService.findLogs(id);
    }
    
}
