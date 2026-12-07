import { Router } from 'express';
import {
  getDashboardVisualizations,
  getFinancialStatement,
} from '../controllers/report.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateQuery } from '../middlewares/validate.middleware.js';
import {
  dashboardReportQuerySchema,
  statementReportQuerySchema,
} from '../validations/report.validation.js';

const router = Router();

router.use(authenticate);

router.get('/dashboard', validateQuery(dashboardReportQuerySchema), getDashboardVisualizations);
router.get('/statement', validateQuery(statementReportQuerySchema), getFinancialStatement);

export default router;
