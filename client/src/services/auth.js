import { apiCall } from './api';

export const registerUser = async (userData) => {
  return apiCall('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  });
};

export const loginUser = async (credentials) => {
  return apiCall('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
};

export const logoutUser = async () => {
  return apiCall('/api/auth/logout', {
    method: 'POST',
  });
};

export const getMe = async () => {
  return apiCall('/api/auth/me');
};
