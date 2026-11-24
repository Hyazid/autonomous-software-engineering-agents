import { Body, Controller, Post } from '@nestjs/common';
import { OrchestrationService } from './orchestration.service';
@Controller('orchestration')
export class OrchestrationController {
  constructor(private readonly orchestrationService: OrchestrationService) {}
  @Post('submit')
  async submit(@Body('feature') feature: string) {
    return this.orchestrationService.submitworkflow(feature);
  }
}
