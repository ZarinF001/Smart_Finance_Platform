import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  chatWithAssistant,
  confirmAssistantTransaction,
  getExpenseForecast,
} from '../controllers/assistant.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import {
  assistantChatSchema,
  assistantConfirmSchema,
} from '../validations/assistant.validation.js';

const router = Router();
router.use(authenticate);
router.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many assistant requests. Please wait a minute and try again.',
  },
}));

router.get('/forecast', getExpenseForecast);
router.post('/chat', validateBody(assistantChatSchema), chatWithAssistant);
router.post('/confirm', validateBody(assistantConfirmSchema), confirmAssistantTransaction);

export default router;