import { Module } from '@nestjs/common';
import { RepositoryInspectionService } from './repository-inspection.service';

@Module({
  providers: [RepositoryInspectionService],
  exports: [RepositoryInspectionService],
})
export class RepositoryInspectionModule {}