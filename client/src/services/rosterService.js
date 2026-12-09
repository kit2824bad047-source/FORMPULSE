import api from './api';

export const getRoster = async (params) => {
  const query = new URLSearchParams(params).toString();
  const res = await api.get(`/api/roster?${query}`);
  return res.data;
};

export const createStudent = async (data) => {
  const res = await api.post('/api/roster', data);
  return res.data;
};

export const updateStudent = async (id, data) => {
  const res = await api.put(`/api/roster/${id}`, data);
  return res.data;
};

export const deleteStudent = async (id) => {
  const res = await api.delete(`/api/roster/${id}`);
  return res.data;
};

export const getClasses = async () => {
  const res = await api.get('/api/roster/classes');
  return res.data;
};

export const importPreview = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post('/api/roster/import/preview', formData);
  return res.data;
};
export const importCommit = async (validRows) => {
  const res = await api.post('/api/roster/import/commit', { validRows });
  return res.data;
};

export const downloadTemplateUrl = () => {
  // Use current window location to form complete url if necessary
  return `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/roster/template`;
};
