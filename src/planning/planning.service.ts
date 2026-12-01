import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Inject,Logger,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { RepositoryInspectionService } from '../repository-inspection/repository-inspection.service';

import { LLM_PROVIDER } from '../llm/interfaces/llm-provider.interface';
import type { LlmProvider } from '../llm/interfaces/llm-provider.interface';
import { TaskLogsService } from '../task-logs/task-logs.service';

import {
  ImplementationPlanSchema,
} from './planning.schema';
import { PlanValidationService } from './plan-validation.service';
import { Prisma } from '@prisma/client';
type PlanStep = {
  sequence: number;
  title: string;
  description: string;
  affectedFiles: string[];
  newFiles: string[];
  requirementCodes: string[];
  acceptanceCriteriaCoverage: {
    requirementCode: string;
    criterionIndex: number;
  }[];
};

type GeneratedPlan = {
  summary: string;
  steps: PlanStep[];
};
@Injectable()
export class PlanningService {
  constructor(
    private readonly prisma: PrismaService,

    private readonly repositoryInspection:
      RepositoryInspectionService,
    private readonly planValidation: PlanValidationService,
    @Inject(LLM_PROVIDER)
    private readonly llm: LlmProvider,
    private readonly taskLogs: TaskLogsService,
  ) {}
  private readonly logger = new Logger(PlanningService.name);

private readonly MAX_REPAIR_ATTEMPTS = 2;

  async generatePlan(featureId: string, taskId?: string) {
    // 1. Load feature and requirements
    if(taskId){
      const task = await this.prisma.agentTask.findFirst({
        where: { id: taskId, featureId },
      });
      if (!task) {
        throw new NotFoundException('Task not found');
      }
    }
    const feature = await this.prisma.feature.findUnique({
      where: { id: featureId },
      include: {
        project: true,
        requirements: {
          orderBy: { code: 'asc' },
        },
      },
    });

    if (!feature) {
      throw new NotFoundException('Feature not found');
    }

    if (feature.requirements.length === 0) {
      throw new BadRequestException(
        'Feature has no requirements. Analyze it first.',
      );
    }

    // 2. Inspect the repository
    const repository = await this.repositoryInspection.inspect(
      feature.projectId,
    );

    // 3. Prepare LLM input
    
const systemPrompt = `
You are a senior software architect.

Generate a detailed implementation plan using the provided
feature requirements and repository context.

STRICT OUTPUT RULES:

1. Return valid JSON matching the provided JSON schema.
2. Every step MUST include:
   - sequence
   - title
   - description
   - affectedFiles
   - newFiles
   - requirementCodes
   - acceptanceCriteriaCoverage

3. affectedFiles:
   Only files that already exist in the repository.

4. newFiles:
   Only files that need to be created.
   Return an empty array [] if no new files are needed.

5. requirementCodes:
   Every requirement addressed by this step.

6. acceptanceCriteriaCoverage:
   Explicitly identify every acceptance criterion addressed.
   Use the requirement code and zero-based criterion index.

   Example:
   [
     {
       "requirementCode": "REQ-001",
       "criterionIndex": 0
     },
     {
       "requirementCode": "REQ-001",
       "criterionIndex": 1
     }
   ]

7. Every requirement must be covered.
8. Every acceptance criterion must be covered.
9. Never invent repository files.
10. Do not write code or execute commands.

If a step does not create new files, return:
"newFiles": []

Return JSON only.
`;



    const userPrompt = JSON.stringify({
      feature: {
        title: feature.title,
        description: feature.description,
      },

      requirements: feature.requirements.map(requirement => ({
        code: requirement.code,
        description: requirement.description,
        type: requirement.type,
        acceptanceCriteria: requirement.acceptanceCriteria,
      })),

      repository: {
        name: repository.projectName,
        framework: repository.framework,
        language: repository.language,
        packageManager: repository.packageManager,
        sourceStructure: repository.sourceStructure,
        testFiles: repository.testFiles,
        gitBranch: repository.gitBranch,
        gitStatus: repository.gitStatus,
      },
      newFiles: {
        type: 'array',
        items: { type: 'string' },
        },
        acceptanceCriteriaCoverage: {
        type: 'array',
        items: {
            type: 'object',
            properties: {
            requirementCode: { type: 'string' },
            criterionIndex: { type: 'integer' },
            },
            required: ['requirementCode', 'criterionIndex'],
        },
        },
    });

    // 4. Generate structured plan
    
    // 4. Define the structured output schema
    const planJsonSchema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              sequence: { type: 'integer' },
              title: { type: 'string' },
              description: { type: 'string' },
              affectedFiles: {
                type: 'array',
                items: { type: 'string' },
              },
              newFiles: {
                type: 'array',
                items: { type: 'string' },
              },
              requirementCodes: {
                type: 'array',
                items: { type: 'string' },
              },
              acceptanceCriteriaCoverage: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    requirementCode: { type: 'string' },
                    criterionIndex: { type: 'integer' },
                  },
                  required: [
                    'requirementCode',
                    'criterionIndex',
                  ],
                },
              },
            },
            required: [
              'sequence',
              'title',
              'description',
              'affectedFiles',
              'newFiles',
              'requirementCodes',
              'acceptanceCriteriaCoverage',
            ],
          },
        },
      },
      required: ['summary', 'steps'],
    };

    // 5. Generate and automatically repair the plan
    let plan: GeneratedPlan | null = null;
    let validation: any = null;
    let previousPlan: GeneratedPlan | null = null;
    let lastErrors: string[] = [];
    let successfulAttempt = false;

    for (
      let attempt = 0;
      attempt <= this.MAX_REPAIR_ATTEMPTS;
      attempt++
    ) {
      this.logger.log(
        `Plan generation attempt ${attempt + 1}/${this.MAX_REPAIR_ATTEMPTS + 1}`,
        
      );
      await this.audit(
      taskId,
      'PLAN_ATTEMPT_STARTED',
      `Plan generation attempt ${attempt + 1}`,
      {
        attempt: attempt + 1,
        maxAttempts: this.MAX_REPAIR_ATTEMPTS + 1,
        isRepair: attempt > 0,
      },
    );

      const isRepair = attempt > 0;

      const currentUserPrompt = isRepair
        ? JSON.stringify({
            feature: {
              title: feature.title,
              description: feature.description,
            },
            requirements: feature.requirements.map(requirement => ({
              code: requirement.code,
              description: requirement.description,
              type: requirement.type,
              acceptanceCriteria: requirement.acceptanceCriteria,
            })),
            repository: {
              name: repository.projectName,
              framework: repository.framework,
              language: repository.language,
              packageManager: repository.packageManager,
              sourceStructure: repository.sourceStructure,
              testFiles: repository.testFiles,
              gitBranch: repository.gitBranch,
              gitStatus: repository.gitStatus,
            },
            previousPlan,
            validationErrors: lastErrors,
            repairInstructions: [
              'Return the complete corrected implementation plan.',
              'Fix every validation error.',
              'Preserve all previously valid acceptance criteria coverage.',
              'Do not remove valid requirement coverage.',
              'Do not invent requirement codes or criterion indexes.',
              'Do not invent repository files.',
              'Return JSON matching the required schema.',
            ],
          })
        : userPrompt;

      const response = await this.llm.generateStructured({
        messages: [
          {
            role: 'system',
            content: systemPrompt,
          },
          {
            role: 'user',
            content: currentUserPrompt,
          },
        ],
        temperature: 0.1,
        schema: planJsonSchema,
      });

      // Validate the response structure first
      const parsed = ImplementationPlanSchema.safeParse(response);

      if (!parsed.success) {
        lastErrors = parsed.error.issues.map(issue =>
          `${issue.path.join('.')}: ${issue.message}`,
        );

        this.logger.warn(
          `Plan schema validation failed: ${lastErrors.join('; ')}`,
        );

        continue;
      }

      const candidatePlan = parsed.data;

      // Check that previously valid coverage was not removed
      const preservationErrors: string[] = [];

      if (previousPlan) {
        const previousCoverage = new Set<string>();

        for (const step of previousPlan.steps) {
          for (const item of step.acceptanceCriteriaCoverage) {
            previousCoverage.add(
              `${item.requirementCode}:${item.criterionIndex}`,
            );
          }
        }

        const candidateCoverage = new Set<string>();

        for (const step of candidatePlan.steps) {
          for (const item of step.acceptanceCriteriaCoverage) {
            candidateCoverage.add(
              `${item.requirementCode}:${item.criterionIndex}`,
            );
          }
        }

        for (const key of previousCoverage) {
          if (!candidateCoverage.has(key)) {
            preservationErrors.push(
              `Repair removed previously covered criterion ${key}`,
            );
          }
        }
      }

      // Validate requirements, criteria and repository files
      const candidateValidation = this.planValidation.validate(
        feature.requirements,
        repository,
        candidatePlan,
      );

      const combinedErrors = [
        ...candidateValidation.errors,
        ...preservationErrors,
      ];

      // Keep the latest structurally valid plan
      plan = candidatePlan;
      previousPlan = candidatePlan;

      validation = {
        ...candidateValidation,
        valid: candidateValidation.valid &&
          preservationErrors.length === 0,
        errors: combinedErrors,
        repairAttempts: attempt,
        maxRepairAttempts: this.MAX_REPAIR_ATTEMPTS,
        checkedAt: new Date().toISOString(),
      };

      if (validation.valid) {
        successfulAttempt = true;

        this.logger.log(
          `Plan validated successfully after ${attempt} repair attempts`,
        );

        break;
      }

      lastErrors = combinedErrors;

      this.logger.warn(
        `Plan validation failed on attempt ${attempt + 1}: ${lastErrors.join('; ')}`,
      );
    }

    // 6. Ensure we have a structurally valid plan to persist
    if (!plan || !validation) {
      throw new BadRequestException({
        message: 'Unable to generate a structurally valid implementation plan',
        errors: lastErrors,
      });
    }

    if (!successfulAttempt) {
      this.logger.warn(
        'Maximum repair attempts reached. Plan remains invalid and cannot be approved.',
      );
    }


    // 7. Persist plan and requirement relationships
   const savedPlan = await this.prisma.$transaction(async tx => {
  const latestPlan = await tx.implementationPlan.findFirst({
    where: { featureId },
    orderBy: { version: 'desc' },
  });

  const version = (latestPlan?.version ?? 0) + 1;

  return tx.implementationPlan.create({
    data: {
      featureId,
      version,
      summary: plan.summary,
      status: 'DRAFT',
      validation,

      steps: {
        create: plan.steps.map(step => ({
          sequence: step.sequence,
          title: step.title,
          description: step.description,
          affectedFiles: step.affectedFiles,
          newFiles: step.newFiles,
          acceptanceCriteriaCoverage:
            step.acceptanceCriteriaCoverage,

          requirements: {
            create: step.requirementCodes.map(code => ({
              requirement: {
                connect: {
                  featureId_code: {
                    featureId,
                    code,
                  },
                },
              },
            })),
          },
        })),
      },
    },
    include: {
      steps: {
        include: {
          requirements: {
            include: { requirement: true },
          },
        },
        orderBy: { sequence: 'asc' },
      },
    },
  });
});


    await this.audit(
  taskId,
  'PLAN_SAVED',
  'Implementation plan saved',
  {
    planId: savedPlan.id,
    version: savedPlan.version,
    valid: validation.valid,
    repairAttempts: validation.repairAttempts,
  },
);

    return {
      featureId,
      plan: savedPlan,
      validation,
      requiresApproval: validation.valid,
    };
  }

  async approvePlan(featureId: string, planId: string) {
  // 1. Load feature and current requirements
  const feature = await this.prisma.feature.findUnique({
    where: { id: featureId },
    include: {
      project: true,
      requirements: {
        orderBy: { code: 'asc' },
      },
    },
  });

  if (!feature) {
    throw new NotFoundException('Feature not found');
  }

  // 2. Load the requested plan
  const plan = await this.prisma.implementationPlan.findFirst({
    where: {
      id: planId,
      featureId,
    },
    include: {
      steps: {
        include: {
          requirements: {
            include: {
              requirement: true,
            },
          },
        },
        orderBy: { sequence: 'asc' },
      },
    },
  });

  if (!plan) {
    throw new NotFoundException('Implementation plan not found');
  }

  if (plan.status !== 'DRAFT') {
    throw new BadRequestException(
      `Cannot approve a plan with status ${plan.status}`,
    );
  }

  // 3. Inspect the repository again
  const repository = await this.repositoryInspection.inspect(
    feature.projectId,
  );

  // 4. Reconstruct the plan for validation
  const generatedPlan: GeneratedPlan = {
    summary: plan.summary,
    steps: plan.steps.map(step => ({
      sequence: step.sequence,
      title: step.title,
      description: step.description,
      affectedFiles: step.affectedFiles,
      newFiles: step.newFiles,
      requirementCodes: step.requirements.map(
        relation => relation.requirement.code,
      ),
      acceptanceCriteriaCoverage:
        (step.acceptanceCriteriaCoverage ?? []) as {
          requirementCode: string;
          criterionIndex: number;
        }[],
    })),
  };

  // 5. Validate against current requirements and repository
  const result = this.planValidation.validate(
    feature.requirements,
    repository,
    generatedPlan,
  );

  const validation = {
    ...result,
    checkedAt: new Date().toISOString(),
    approvalRevalidation: true,
  };

  // 6. Save validation result, even when approval is rejected
  await this.prisma.implementationPlan.update({
    where: { id: planId },
    data: {
      validation,
    } as unknown as Prisma.ImplementationPlanUpdateInput,
  });

  if (!validation.valid) {
    throw new BadRequestException({
      message: 'Plan approval rejected. Validation failed.',
      errors: validation.errors,
    });
  }

  // 7. Approve only if it is still a DRAFT
  const updated = await this.prisma.implementationPlan.updateMany({
    where: {
      id: planId,
      featureId,
      status: 'DRAFT',
    },
    data: {
      status: 'APPROVED',
    },
  });

  if (updated.count === 0) {
    throw new BadRequestException(
      'Plan status changed before approval. Reload the plan.',
    );
  }

  return this.prisma.implementationPlan.findUnique({
    where: { id: planId },
    include: {
      steps: {
        include: {
          requirements: {
            include: { requirement: true },
          },
        },
        orderBy: { sequence: 'asc' },
      },
    },
  });
}










  async getPlans(featureId: string) {
    return this.prisma.implementationPlan.findMany({
      where: { featureId },
      include: {
        steps: {
          include: {
            requirements: {
              include: {
                requirement: true,
              },
            },
          },
          orderBy: {
            sequence: 'asc',
          },
        },
      },
      orderBy: {
        version: 'desc',
      },
    });
  }
  private async audit(
  taskId: string | undefined,
  event: string,
  message: string,
  metadata?: Record<string, unknown>,
) {
  if (!taskId) return;

  await this.taskLogs.create(
    taskId,
    event,
    message,
    metadata as Prisma.InputJsonValue,
  );
}





}
