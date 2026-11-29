import { Router } from 'express';
import {
  getSpendingPatterns,
  getUnusualExpenses,
  getTopCategories,
  getFinancialHealthSummary,
} from '../controllers/analysis.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateQuery } from '../middlewares/validate.middleware.js';
import {
  analysisPeriodQuerySchema,
  unusualExpenseQuerySchema,
} from '../validations/analysis.validation.js';

const router = Router();

router.use(authenticate);

router.get('/patterns', validateQuery(analysisPeriodQuerySchema), getSpendingPatterns);
router.get('/unusual-expenses', validateQuery(unusualExpenseQuerySchema), getUnusualExpenses);
router.get('/top-categories', validateQuery(analysisPeriodQuerySchema), getTopCategories);
router.get('/health-summary', validateQuery(analysisPeriodQuerySchema), getFinancialHealthSummary);

export default router;
