import assistantService from '../services/assistant.service.js';
import forecastService from '../services/forecast.service.js';
import { HTTP_STATUS } from '../constants/index.js';
import { successResponse } from '../utils/apiResponse.js';

export const getExpenseForecast = async (req, res, next) => {
  try {
    const forecast = await forecastService.getMonthlyForecast(req.user._id);
    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Expense forecast retrieved successfully',
      data: forecast,
    });
  } catch (error) {
    next(error);
  }
};

export const chatWithAssistant = async (req, res, next) => {
  try {
    const result = await assistantService.chat(req.user._id, req.body);
    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Assistant response generated successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const confirmAssistantTransaction = async (req, res, next) => {
  try {
    const result = await assistantService.confirmTransaction(req.user._id, req.body);
    return successResponse(res, {
      statusCode: HTTP_STATUS.CREATED,
      message: `${result.type === 'EXPENSE' ? 'Expense' : 'Income'} created successfully`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};