/**
 * exportService.js
 * Triggers browser file downloads from authenticated blob endpoints.
 * Uses cookie-based auth (credentials: 'include'), same as other api calls.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/**
 * Download a file from an authenticated API endpoint.
 * @param {string} path  - e.g. '/api/export/faculty/abc123'
 * @param {string} label - default filename without extension
 * @param {object} params - query string params object
 */
export const downloadExcel = async (path, label = 'export', params = {}) => {
  const qs = new URLSearchParams(params).toString();
  const url = `${BASE_URL}${path}${qs ? `?${qs}` : ''}`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include', // send auth cookie
  });

  if (!response.ok) {
    // Try to parse a JSON error body
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || `Export failed: ${response.status}`);
  }

  // Extract filename from Content-Disposition header if present
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="(.+?)"/);
  const filename = match ? match[1] : `${label}.xlsx`;

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);

  // Trigger download
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
};

/**
 * Faculty export for a specific form.
 */
export const exportFacultyForm = (formId, filters = {}) =>
  downloadExcel(`/api/export/faculty/${formId}`, `SUBMIVANTA_responses`, filters);

/**
 * Admin institution-wide export.
 */
export const exportAdmin = (filters = {}) =>
  downloadExcel('/api/export/admin', 'SUBMIVANTA_admin', filters);
