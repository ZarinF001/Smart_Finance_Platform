import api from './api.js';

const cleanQuery = (params = {}) =>
  Object.entries(params).reduce((acc, [key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      acc[key] = val;
    }
    return acc;
  }, {});

export const reportService = {
  getDashboardVisualizations: async (params = {}) => {
    const response = await api.get('/reports/dashboard', { params: cleanQuery(params) });
    return response.data?.data;
  },

  getFinancialStatement: async (params = {}) => {
    const response = await api.get('/reports/statement', { params: cleanQuery(params) });
    return response.data?.data;
  },
};

export default reportService;
