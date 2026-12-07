import { z } from 'zod';

export const dashboardReportQuerySchema = z.object({
  timeframe: z
    .enum(['3_months', '6_months', '1_year', 'all', '3m', '6m', '1y'])
    .optional()
    .default('6_months')
    .transform((val) => {
      if (val === '3m') return '3_months';
      if (val === '6m') return '6_months';
      if (val === '1y') return '1_year';
      return val;
    }),
  month: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine(
      (val) => val === undefined || (!isNaN(val) && val >= 1 && val <= 12),
      'Month must be an integer between 1 and 12'
    ),
  year: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine(
      (val) => val === undefined || (!isNaN(val) && val >= 2000 && val <= 2100),
      'Year must be an integer between 2000 and 2100'
    ),
});

export const statementReportQuerySchema = z.object({
  month: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine(
      (val) => val === undefined || (!isNaN(val) && val >= 1 && val <= 12),
      'Month must be an integer between 1 and 12'
    ),
  year: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine(
      (val) => val === undefined || (!isNaN(val) && val >= 2000 && val <= 2100),
      'Year must be an integer between 2000 and 2100'
    ),
  startDate: z
    .string()
    .optional()
    .refine(
      (val) => !val || !isNaN(Date.parse(val)),
      'startDate must be a valid date string'
    ),
  endDate: z
    .string()
    .optional()
    .refine(
      (val) => !val || !isNaN(Date.parse(val)),
      'endDate must be a valid date string'
    ),
  format: z.enum(['json', 'csv']).optional().default('json'),
});
