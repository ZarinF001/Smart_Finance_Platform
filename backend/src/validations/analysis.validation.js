import { z } from 'zod';

const now = new Date();

export const analysisPeriodQuerySchema = z.object({
  month: z
    .string()
    .optional()
    .transform((val) => (val ? Number(val) : now.getUTCMonth() + 1))
    .refine(
      (val) => Number.isInteger(val) && val >= 1 && val <= 12,
      'Month must be an integer between 1 and 12'
    ),
  year: z
    .string()
    .optional()
    .transform((val) => (val ? Number(val) : now.getUTCFullYear()))
    .refine(
      (val) => Number.isInteger(val) && val >= 2000 && val <= 2100,
      'Year must be an integer between 2000 and 2100'
    ),
});

export const unusualExpenseQuerySchema = analysisPeriodQuerySchema.extend({
  threshold: z
    .string()
    .optional()
    .default('2.0')
    .transform((val) => Number(val))
    .refine(
      (val) => !Number.isNaN(val) && val >= 1.2 && val <= 5.0,
      'Threshold must be a number between 1.2 and 5.0'
    ),
});
