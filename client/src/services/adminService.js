import { apiCall } from './api';

export const fetchDashboardStats = async () => {
  return apiCall('/api/admin/dashboard-stats');
};

export const fetchUsers = async (page = 1, limit = 10, search = '', role = '') => {
  let query = `?page=${page}&limit=${limit}`;
  if (search) query += `&search=${encodeURIComponent(search)}`;
  if (role) query += `&role=${role}`;
  return apiCall(`/api/admin/users${query}`);
};

export const fetchUserById = async (id) => {
  return apiCall(`/api/admin/users/${id}`);
};

export const createUser = async (userData) => {
  return apiCall('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(userData),
  });
};

export const updateUser = async (id, userData) => {
  return apiCall(`/api/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(userData),
  });
};

export const deleteUser = async (id) => {
  return apiCall(`/api/admin/users/${id}`, {
    method: 'DELETE',
  });
};
