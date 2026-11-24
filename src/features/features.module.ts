import { Module } from '@nestjs/common';
import { FeaturesController } from './features.controller';
import { FeaturesService } from './features.service';
import { BullModule } from '@nestjs/bullmq';


@Module({
  imports:[BullModule.registerQueue({
    name: 'agent-workflow',
  })],
  controllers: [FeaturesController],
  providers: [FeaturesService]
})
export class FeaturesModule {}
