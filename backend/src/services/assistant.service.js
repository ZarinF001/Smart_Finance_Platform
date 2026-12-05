import mongoose from 'mongoose';
import { env } from '../config/env.js';
import Income from '../models/income.model.js';
import categoryService from './category.service.js';
import expenseService from './expense.service.js';
import forecastService from './forecast.service.js';
import incomeService from './income.service.js';
import { assistantConfirmSchema } from '../validations/assistant.validation.js';
import { createExpenseSchema } from '../validations/expense.validation.js';
import { createIncomeSchema } from '../validations/income.validation.js';
import { PAYMENT_METHODS } from '../constants/index.js';

const toolDeclarations = [
  {
    name: 'prepare_expense',
    description: 'Prepare an expense entry for the user to review and confirm. Never claim it is saved.',
    parameters: {
      type: 'OBJECT',
      properties: {
        amount: { type: 'NUMBER', description: 'Positive amount in BDT' },
        category: { type: 'STRING', description: 'A valid expense category' },
        date: { type: 'STRING', description: 'Optional date in YYYY-MM-DD format' },
        description: { type: 'STRING', description: 'Optional short description' },
        paymentMethod: { type: 'STRING', enum: PAYMENT_METHODS },
      },
      required: ['amount', 'category'],
    },
  },
  {
    name: 'prepare_income',
    description: 'Prepare an income entry for the user to review and confirm. Never claim it is saved.',
    parameters: {
      type: 'OBJECT',
      properties: {
        amount: { type: 'NUMBER', description: 'Positive amount in BDT' },
        category: { type: 'STRING', description: 'A valid income category' },
        date: { type: 'STRING', description: 'Optional date in YYYY-MM-DD format' },
        description: { type: 'STRING', description: 'Optional short description' },
      },
      required: ['amount', 'category'],
    },
  },
];

const systemInstruction = [
  'You are Split Easy, a personal finance assistant. Reply in the language used by the user.',
  'Use only the supplied aggregated finance context for statements about the user. Do not invent amounts or records.',
  'Forecasts are estimates; state uncertainty and do not present them as guaranteed financial advice.',
  'When the user asks to add income or an expense, call the matching prepare function only if amount and category are clear.',
  'The prepare function only creates a draft. Explicitly say it has NOT been saved and the user must confirm it.',
  'Never ask for passwords, API keys, or payment credentials.',
].join(' ');

const readResponseJson = async (response) => {
  try {
    return await response.json();
  } catch {
    throw new Error('Gemini returned an unreadable response.');
  }
};

const requestGemini = async (model, payload) => {
  let response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20000),
      }
    );
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      const timeoutError = new Error('Gemini request timed out. Please try again.');
      timeoutError.statusCode = 504;
      timeoutError.retryable = true;
      throw timeoutError;
    }
    const connectionError = new Error(
      'Could not connect to Gemini. Check the backend network connection and try again.'
    );
    connectionError.retryable = true;
    throw connectionError;
  }
  return { response, result: await readResponseJson(response) };
};

const isRetryableResponse = (status) =>
  status === 408 || status === 429 || status >= 500;

export const requestGeminiWithFallback = async (models, payload) => {
  if (models.length === 0) {
    throw new Error('No Gemini models are configured.');
  }

  for (let index = 0; index < models.length; index += 1) {
    try {
      const attempt = await requestGemini(models[index], payload);
      if (
        attempt.response.ok ||
        !isRetryableResponse(attempt.response.status) ||
        index === models.length - 1
      ) {
        return attempt;
      }
    } catch (error) {
      if (!error.retryable || index === models.length - 1) {
        throw error;
      }
    }
  }
};

class AssistantService {
  async chat(userId, { message, history = [] }) {
    if (!env.GEMINI_API_KEY) {
      const error = new Error('Gemini API is not configured. Add GEMINI_API_KEY to backend/.env and restart the backend.');
      error.statusCode = 503;
      throw error;
    }

    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const startOfNextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    const [forecast, incomeByCategory] = await Promise.all([
      forecastService.getMonthlyForecast(userId),
      Income.aggregate([
        { $match: { user: new mongoose.Types.ObjectId(userId), date: { $gte: startOfMonth, $lte: now, $lt: startOfNextMonth } } },
        { $group: { _id: '$category', total: { $sum: '$amount' } } },
      ]),
    ]);
    const financeContext = {
      currency: 'BDT',
      currentMonth: `${forecast.year}-${String(forecast.month).padStart(2, '0')}`,
      expenseForecast: forecast,
      currentMonthIncome: {
        total: Math.round(incomeByCategory.reduce((sum, item) => sum + item.total, 0) * 100) / 100,
        byCategory: incomeByCategory.map((item) => ({ category: item._id, total: Math.round(item.total * 100) / 100 })),
      },
      currentMonthBudget: {
        totalLimit: forecast.budgetLimit,
        spent: forecast.actualSpent,
        remaining: Math.round((forecast.budgetLimit - forecast.actualSpent) * 100) / 100,
      },
    };
    const contents = [
      ...history.map(({ role, text }) => ({ role, parts: [{ text }] })),
      {
        role: 'user',
        parts: [{ text: `${message}\n\nPrivate aggregated finance context (use only as needed): ${JSON.stringify(financeContext)}` }],
      },
    ];

    const requestBody = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      tools: [{ functionDeclarations: toolDeclarations }],
      toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
      generationConfig: { temperature: 0.3, maxOutputTokens: 512 },
    };
    const models = [...new Set([env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL].filter(Boolean))];
    const { response, result } = await requestGeminiWithFallback(models, requestBody);

    if (!response.ok) {
      const error = new Error(
        response.status === 429
          ? 'Gemini free-tier quota is temporarily exhausted. Please try again later.'
          : result.error?.message || 'Gemini could not process this request.'
      );
      error.statusCode = response.status === 429 ? 429 : response.status === 503 ? 503 : 502;
      throw error;
    }

    const parts = result.candidates?.[0]?.content?.parts || [];
    const functionCall = parts.find((part) => part.functionCall)?.functionCall;
    if (functionCall) {
      const type = functionCall.name === 'prepare_expense'
        ? 'EXPENSE'
        : functionCall.name === 'prepare_income'
          ? 'INCOME'
          : null;
      if (!type) throw new Error('Gemini requested an unsupported finance operation.');

      const schema = type === 'EXPENSE' ? createExpenseSchema : createIncomeSchema;
      const parsed = schema.safeParse(functionCall.args || {});
      if (!parsed.success) {
        return {
          reply: 'I could not prepare that entry. Please specify a valid amount and category.',
          pendingAction: null,
        };
      }
      const category = await categoryService.validateCategory(parsed.data.category, type);
      return {
        reply: 'Please review this entry. It will only be saved after you confirm.',
        pendingAction: { type, data: { ...parsed.data, category } },
      };
    }

    const reply = parts
      .filter((part) => typeof part.text === 'string')
      .map((part) => part.text)
      .join('\n')
      .trim();
    if (!reply) throw new Error('Gemini returned an empty response.');
    return { reply, pendingAction: null };
  }

  async confirmTransaction(userId, request) {
    const parsedRequest = assistantConfirmSchema.parse(request);
    const schema = parsedRequest.type === 'EXPENSE' ? createExpenseSchema : createIncomeSchema;
    const data = schema.parse(parsedRequest.data);
    const record = parsedRequest.type === 'EXPENSE'
      ? await expenseService.createExpense(userId, data, 'ai')
      : await incomeService.createIncome(userId, data, 'ai');
    return { type: parsedRequest.type, record };
  }
}

export const assistantService = new AssistantService();
export default assistantService;