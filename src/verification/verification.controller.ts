import { Controller, Post, Param } from '@nestjs/common';
import { VerificationService } from './verification.service';

@Controller('verification')
export class VerificationController {
  constructor(
    private readonly verificationService: VerificationService,
  ) {}

  @Post(':taskId')
  verifyTask(@Param('taskId') taskId: string) {
    return this.verificationService.verifyTask(taskId);
  }
}