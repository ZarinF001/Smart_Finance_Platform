export { authService } from './auth.service.js';
export { categoryService } from './category.service.js';
export { incomeService } from './income.service.js';
export { expenseService } from './expense.service.js';
export { transactionService } from './transaction.service.js';
export { assistantService } from './assistant.service.js';
export { forecastService } from './forecast.service.js';
export { analysisService } from './analysis.service.js';
export { reportService } from './report.service.js';

export default {
  authService: (await import('./auth.service.js')).authService,
  categoryService: (await import('./category.service.js')).categoryService,
  incomeService: (await import('./income.service.js')).incomeService,
  expenseService: (await import('./expense.service.js')).expenseService,
  transactionService: (await import('./transaction.service.js')).transactionService,
  assistantService: (await import('./assistant.service.js')).assistantService,
  forecastService: (await import('./forecast.service.js')).forecastService,
  analysisService: (await import('./analysis.service.js')).analysisService,
  reportService: (await import('./report.service.js')).reportService,
};
