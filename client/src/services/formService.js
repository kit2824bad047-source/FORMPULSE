import { apiCall } from './api';

export const getFacultyStats = () => apiCall('/api/forms/stats');

export const createForm = (formData) =>
  apiCall('/api/forms', { method: 'POST', body: JSON.stringify(formData) });

export const getForms = (search = '', status = '') => {
  let query = '?';
  if (search) query += `search=${encodeURIComponent(search)}&`;
  if (status) query += `status=${status}`;
  return apiCall(`/api/forms${query}`);
};

export const getForm = (id) => apiCall(`/api/forms/${id}`);

export const updateForm = (id, formData) =>
  apiCall(`/api/forms/${id}`, { method: 'PATCH', body: JSON.stringify(formData) });

export const publishForm = (id) =>
  apiCall(`/api/forms/${id}/publish`, { method: 'PATCH' });

export const closeForm = (id) =>
  apiCall(`/api/forms/${id}/close`, { method: 'PATCH' });

export const deleteForm = (id) =>
  apiCall(`/api/forms/${id}`, { method: 'DELETE' });
