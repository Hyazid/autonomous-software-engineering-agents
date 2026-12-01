

import {
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';

import { PlanningService } from './planning.service';

@Controller('features')
export class PlanningController {
  constructor(
    private readonly planningService: PlanningService,
  ) {}

  @Post(':featureId/plan')
  generatePlan(@Param('featureId') featureId: string) {
    return this.planningService.generatePlan(featureId);
  }

  @Get(':featureId/plans')
  getPlans(@Param('featureId') featureId: string) {
    return this.planningService.getPlans(featureId);
  }
}
