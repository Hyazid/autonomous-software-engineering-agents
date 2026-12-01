
import { z } from 'zod';

export const ImplementationPlanSchema = z.object({
  summary: z.string().min(10).max(2000),

  steps: z.array(
    z.object({
      sequence: z.number().int().positive(),
      title: z.string().min(5).max(200),
      description: z.string().min(10).max(2000),

      // Files that already exist in the repository.
      affectedFiles: z.array(z.string()).max(20),

      // Files that the agent proposes to create.
      newFiles: z.array(z.string()).max(20),

      // Explicit mapping to the original acceptance criteria.
      acceptanceCriteriaCoverage: z.array(
        z.object({
          requirementCode: z.string().regex(/^REQ-\d{3}$/),
          criterionIndex: z.number().int().nonnegative(),
        }),
      ).min(1),
      
      requirementCodes: z.array(
        z.string().regex(/^REQ-\d{3}$/),
      ).min(1),
    }),
  ).min(1).max(30),
}).superRefine((plan, ctx) => {
  const sequences = plan.steps.map(step => step.sequence);

  if (
    new Set(sequences).size !== sequences.length ||
    sequences.some(sequence => sequence > plan.steps.length)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Step sequences must be consecutive, starting at 1',
    });
  }
});

export type ImplementationPlanData =
  z.infer<typeof ImplementationPlanSchema>;
export type ImplementationPlan = z.infer<
  typeof ImplementationPlanSchema
>;