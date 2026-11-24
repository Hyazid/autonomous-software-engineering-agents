import { Controller ,Body,Get,Post,Param} from '@nestjs/common';
import { FeaturesService } from './features.service';
import { CreateFeatureDto } from './dto/create-feature.dto';
@Controller()
export class FeaturesController {
  constructor(private featuresService: FeaturesService) {}
    @Post('projects/:projectId/features')
    create(@Param('projectId') projectId: string, @Body() dto: CreateFeatureDto) {
        return this.featuresService.create(projectId, dto);
    }
    @Get('projects/:projectId/features')
    findAllByProject(@Param('projectId') projectId: string) {
        return this.featuresService.findAllByProject(projectId);
    }
    @Get('projects/:projectId/features/:featureId')
    findOneByProject(@Param('projectId') projectId: string, @Param('featureId') featureId: string) {
        return this.featuresService.findOneByProject(projectId, featureId);
    }
    @Get('features/:featureId')
    findOne(@Param('featureId') featureId: string) {
        return this.featuresService.findOne(featureId);
    }
}
