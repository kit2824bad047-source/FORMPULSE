import api from './api';

export const getFormCompletion = async (formId, params) => {
  const query = new URLSearchParams(params).toString();
  const res = await api.get(`/api/assignments/form/${formId}/completion?${query}`);
  return res.data;
};

export const remindPending = async (formId, data) => {
  const res = await api.post(`/api/assignments/form/${formId}/remind-pending`, data);
  return res.data;
};

export const inviteToRegister = async (rosterIds) => {
  const res = await api.post('/api/roster/invite', { rosterIds });
  return res.data;
};

export const getExportPendingUrl = (formId) => {
  return `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/assignments/form/${formId}/pending/export`;
};
