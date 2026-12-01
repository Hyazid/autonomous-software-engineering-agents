import { z } from 'zod';

export const FeatureAnalysisSchema = z.object({
  summary: z.string().min(10).max(2000),

  assumptions: z.array(
    z.string().min(3),
  ).max(10),

  openQuestions: z.array(
    z.string().min(3),
  ).max(10),

  requirements: z.array(
    z.object({
      code: z.string().regex(/^REQ-\d{3}$/),

      description: z.string().min(10).max(1000),

      type: z.enum([
        'FUNCTIONAL',
        'TECHNICAL',
        'NON_FUNCTIONAL',
      ]),

      acceptanceCriteria: z.array(
        z.string().min(5),
      ).min(1).max(5),
    }),
  ).min(1).max(20),
});

export type FeatureAnalysis = z.infer<
  typeof FeatureAnalysisSchema
>;