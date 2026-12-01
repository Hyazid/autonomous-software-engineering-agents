import {
  Controller,
  Post,
  Param,
} from '@nestjs/common';

import { FeatureAnalysisService } from
  './feature-analysis.service';

@Controller('features')
export class FeatureAnalysisController {
  constructor(
    private readonly featureAnalysis: FeatureAnalysisService,
  ) {}

  @Post(':featureId/analyze')
  analyze(@Param('featureId') featureId: string) {
    return this.featureAnalysis.analyze(featureId);
  }
}