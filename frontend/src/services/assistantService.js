import api from './api.js';

const assistantApi = {
  getForecast: async () => {
    const response = await api.get('/assistant/forecast');
    return response.data?.data;
  },
  chat: async ({ message, history, dataUseConsent }) => {
    const response = await api.post('/assistant/chat', { message, history, dataUseConsent }, { timeout: 60000 });
    return response.data?.data;
  },
  confirmTransaction: async (pendingAction, dataUseConsent) => {
    const response = await api.post('/assistant/confirm', { ...pendingAction, dataUseConsent });
    return response.data?.data;
  },
};

export default assistantApi;