import { reportService } from '../services/report.service.js';
import { HTTP_STATUS } from '../constants/index.js';
import { successResponse } from '../utils/apiResponse.js';

export const getDashboardVisualizations = async (req, res, next) => {
  try {
    const data = await reportService.getDashboardVisualizations(req.user._id, req.query);
    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Dashboard visualizations retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getFinancialStatement = async (req, res, next) => {
  try {
    const data = await reportService.getFinancialStatement(req.user._id, req.query);

    if (req.query.format === 'csv') {
      const yearLabel = req.query.year || new Date().getUTCFullYear();
      const monthLabel = req.query.month || new Date().getUTCMonth() + 1;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="split-easy-statement-${yearLabel}-${monthLabel}.csv"`
      );
      return res.status(HTTP_STATUS.OK).send(data.csvData);
    }

    return successResponse(res, {
      statusCode: HTTP_STATUS.OK,
      message: 'Financial statement generated successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
};
