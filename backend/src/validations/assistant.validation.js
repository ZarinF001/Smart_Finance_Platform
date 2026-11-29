import { z } from 'zod';
import { PAYMENT_METHODS } from '../constants/index.js';

const assistantMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(2000),
});

export const assistantChatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(assistantMessageSchema).max(10).optional().default([]),
  dataUseConsent: z.literal(true, {
    errorMap: () => ({ message: 'Please accept the AI data-use notice before continuing.' }),
  }),
});

const transactionDraftSchema = z.object({
  amount: z.number().finite().positive().max(1000000000),
  category: z.string().trim().min(1).max(50),
  date: z.string().optional(),
  description: z.string().trim().max(250).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
});

export const assistantConfirmSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  data: transactionDraftSchema,
  dataUseConsent: z.literal(true, {
    errorMap: () => ({ message: 'Please accept the AI data-use notice before continuing.' }),
  }),
});