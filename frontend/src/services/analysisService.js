import api from './api.js';

const cleanQuery = (params = {}) =>
  Object.entries(params).reduce((acc, [key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      acc[key] = value;
    }
    return acc;
  }, {});

export const analysisService = {
  getSpendingPatterns: async (params = {}) => {
    const response = await api.get('/analysis/patterns', { params: cleanQuery(params) });
    return response.data?.data;
  },

  getUnusualExpenses: async (params = {}) => {
    const response = await api.get('/analysis/unusual-expenses', { params: cleanQuery(params) });
    return response.data?.data;
  },

  getTopCategories: async (params = {}) => {
    const response = await api.get('/analysis/top-categories', { params: cleanQuery(params) });
    return response.data?.data;
  },

  getFinancialHealthSummary: async (params = {}) => {
    const response = await api.get('/analysis/health-summary', { params: cleanQuery(params) });
    return response.data?.data;
  },
};

export default analysisService;
