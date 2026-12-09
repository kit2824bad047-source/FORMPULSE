/**
 * api.js — SUBMIVANTA API service layer
 *
 * All fetch calls to the backend go through this file.
 * VITE_API_URL is read from client/.env at build time by Vite.
 */

// Base URL of the Express backend (default: http://localhost:5000)
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/**
 * Generic API call wrapper to ensure credentials are included
 */
export const apiCall = async (endpoint, options = {}) => {
  const defaultOptions = {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'X-SUBMIVANTA-Client': 'true',
      'X-FormPulse-Client': 'true',
    },
  };

  const finalOptions = { ...defaultOptions, ...options };
  
  // Merge headers if provided in options
  if (options.headers) {
    finalOptions.headers = { ...defaultOptions.headers, ...options.headers };
  }
  
  const isFormData = finalOptions.body && typeof finalOptions.body.append === 'function';
  if (isFormData) {
    delete finalOptions.headers['Content-Type'];
  }

  let url = `${API_BASE_URL}${endpoint}`;
  
  if (finalOptions.params) {
    const searchParams = new URLSearchParams(
      Object.entries(finalOptions.params).filter(([_, v]) => v !== undefined && v !== null && v !== '')
    );
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes('?') ? '&' : '?') + queryString;
    }
    delete finalOptions.params;
  }

  const response = await fetch(url, finalOptions);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const err = new Error(errorData.error || errorData.message || `Server error: ${response.status} ${response.statusText}`);
    if (errorData.code) err.code = errorData.code;
    err.response = { data: errorData, status: response.status, statusText: response.statusText };
    err.error = errorData.error;
    throw err;
  }

  return response.json();
};

/**
 * checkHealth
 * Calls GET /api/health and returns the JSON response.
 */
export async function checkHealth() {
  return apiCall('/api/health');
}

const api = {
  get: (url, options) => apiCall(url, { ...options, method: 'GET' }).then(data => ({ data })),
  post: (url, body, options) => apiCall(url, { ...options, method: 'POST', body: (body && typeof body.append === 'function') ? body : JSON.stringify(body) }).then(data => ({ data })),
  put: (url, body, options) => apiCall(url, { ...options, method: 'PUT', body: (body && typeof body.append === 'function') ? body : JSON.stringify(body) }).then(data => ({ data })),
  delete: (url, options) => apiCall(url, { ...options, method: 'DELETE' }).then(data => ({ data })),
};

export default api;
