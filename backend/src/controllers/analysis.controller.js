import { analysisService } from '../services/analysis.service.js';
import { HTTP_STATUS } from '../constants/index.js';
import { successResponse } from '../utils/apiResponse.js';

export const getSpendingPatterns = async (req, res, next) => {
  try {
    const data = await analysisService.getSpendingPatterns(req.user._id, req.query);
    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Historical spending patterns retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getUnusualExpenses = async (req, res, next) => {
  try {
    const data = await analysisService.getUnusualExpenses(req.user._id, req.query);
    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Unusual expense analysis retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getTopCategories = async (req, res, next) => {
  try {
    const data = await analysisService.getTopCategories(req.user._id, req.query);
    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Top spending categories retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getFinancialHealthSummary = async (req, res, next) => {
  try {
    const data = await analysisService.getFinancialHealthSummary(req.user._id, req.query);
    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Financial health summary retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
};
