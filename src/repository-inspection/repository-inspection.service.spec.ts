import { Test, TestingModule } from '@nestjs/testing';
import { RepositoryInspectionService } from './repository-inspection.service';

describe('RepositoryInspectionService', () => {
  let service: RepositoryInspectionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RepositoryInspectionService],
    }).compile();

    service = module.get<RepositoryInspectionService>(RepositoryInspectionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
