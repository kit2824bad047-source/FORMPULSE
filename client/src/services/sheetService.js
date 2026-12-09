import { apiCall } from './api';

const BASE = '/api/faculty/google-sheet';
const LEGACY_BASE = '/api/sheets';

// ─── Direct Google Sheet Connection & Analysis ──────────────────────────────────

/**
 * Connect Google Sheet with AUTOMATIC sheet analysis (no manual required fields)
 */
export const connectGoogleSheet = async (spreadsheetUrl, sheetName, sheetId, studentIdColumn) => {
  return apiCall(`${BASE}/connect`, {
    method: 'POST',
    body: JSON.stringify({ spreadsheetUrl, sheetName, sheetId, studentIdColumn })
  });
};

/**
 * Validate URL and fetch metadata (tabs)
 */
export const validateSheet = async (spreadsheetUrl) => {
  return apiCall(`${BASE}/validate`, {
    method: 'POST',
    body: JSON.stringify({ spreadsheetUrl })
  });
};

/**
 * Fetch sheet headers
 */
export const fetchSheetHeaders = async (spreadsheetId, sheetName) => {
  return apiCall(`${BASE}/headers`, {
    method: 'POST',
    body: JSON.stringify({ spreadsheetId, sheetName })
  });
};

/**
 * Get active connection
 */
export const getActiveConnection = async () => {
  return apiCall(`${BASE}/connection`, { method: 'GET' });
};

/**
 * Get full tracking overview, statistics, and students for active sheet
 */
export const getTrackingData = async () => {
  return apiCall(`${BASE}/tracking`, { method: 'GET' });
};

/**
 * Get detailed student info (completed fields with actual values, missing fields)
 */
export const getStudentDetails = async (id) => {
  return apiCall(`${BASE}/students/${encodeURIComponent(id)}`, { method: 'GET' });
};

/**
 * Get field-level analytics (most missing fields, field completion percentages)
 */
export const getFieldAnalysis = async () => {
  return apiCall(`${BASE}/field-analysis`, { method: 'GET' });
};

/**
 * Update optional advanced tracking settings (exclude columns, change ID/email)
 */
export const updateAdvancedSettings = async (settings) => {
  return apiCall(`${BASE}/advanced-settings`, {
    method: 'PATCH',
    body: JSON.stringify(settings)
  });
};

/**
 * Change connected Google Sheet with strict safety order
 */
export const changeSheetConnection = async (newSpreadsheetUrl, sheetName, sheetId, studentIdColumn) => {
  return apiCall(`${BASE}/change`, {
    method: 'POST',
    body: JSON.stringify({ newSpreadsheetUrl, sheetName, sheetId, studentIdColumn })
  });
};

/**
 * Disconnect active Google Sheet and archive history
 */
export const disconnectSheetConnection = async () => {
  return apiCall(`${BASE}/disconnect`, { method: 'POST' });
};

/**
 * Manually trigger synchronization of active sheet
 */
export const syncActiveSheet = async () => {
  return apiCall(`${BASE}/sync`, { method: 'POST' });
};

/**
 * Send reminder to single student
 */
export const sendManualStudentReminder = async (connectionId, identifier) => {
  return apiCall(`${BASE}/${connectionId}/reminders/manual/${encodeURIComponent(identifier)}`, {
    method: 'POST'
  });
};

/**
 * Send reminder to all incomplete students
 */
export const sendAllManualReminders = async (connectionId) => {
  return apiCall(`${BASE}/${connectionId}/reminders/manual`, {
    method: 'POST'
  });
};

export const getSheetSummary = async () => {
  return apiCall(`${BASE}/summary`, { method: 'GET' });
};
