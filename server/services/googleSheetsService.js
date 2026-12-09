const { google } = require('googleapis');

/**
 * Extracts the spreadsheet ID from a Google Sheets URL.
 * Safely handles various formats of the URL.
 * @param {string} url - The full Google Sheets URL
 * @returns {string|null} - The extracted ID or null if invalid
 */
const extractSpreadsheetId = (url) => {
  if (!url || typeof url !== 'string') return null;
  
  // Regex to match the ID in https://docs.google.com/spreadsheets/d/ID_HERE/edit
  const match = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return null;
};

/**
 * Initializes and returns an authenticated Google Sheets client.
 * Uses Service Account credentials from environment variables.
 * @returns {import('googleapis').sheets_v4.Sheets}
 */
const getGoogleSheetsClient = () => {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let privateKey = process.env.GOOGLE_PRIVATE_KEY;

  if (privateKey) {
    // Strip surrounding quotes added by some .env parsers, then normalise \n → newline
    privateKey = privateKey.replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
  }

  if (!clientEmail || !privateKey) {
    const err = new Error('Google Service Account credentials are not configured in environment variables.');
    err.statusCode = 500;
    err.code = 'GOOGLE_CREDENTIALS_NOT_CONFIGURED';
    throw err;
  }

  if (!privateKey.includes('BEGIN PRIVATE KEY') || !privateKey.includes('END PRIVATE KEY')) {
    const err = new Error('Google Service Account credentials are not configured correctly. Invalid private key format.');
    err.statusCode = 500;
    err.code = 'GOOGLE_CREDENTIALS_INVALID';
    throw err;
  }

  // Detect placeholder / template values that were never replaced
  if (privateKey.includes('PASTE_YOUR_PRIVATE_KEY_HERE') || privateKey.includes('YOUR_PRIVATE_KEY')) {
    const err = new Error('Google Service Account credentials are not configured correctly. Replace the placeholder private key in your .env file with a real service account key.');
    err.statusCode = 500;
    err.code = 'GOOGLE_CREDENTIALS_INVALID';
    throw err;
  }

  console.log('[GoogleSheets] Authentication initialized');

  try {
    const auth = new google.auth.JWT({
      email: clientEmail,
      key: privateKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
    });

    return google.sheets({ version: 'v4', auth });
  } catch (error) {
    const err = new Error('Failed to initialize Google Auth client. Check credentials.');
    err.statusCode = 500;
    err.code = 'GOOGLE_API_ERROR';
    throw err;
  }
};

/**
 * Handles common Google API errors and formats them into human-readable messages.
 * @param {Error} error 
 */
const handleGoogleApiError = (error) => {
  const status = error?.response?.status;
  const message = error?.response?.data?.error?.message || error.message;

  if (status === 403 || status === 401) {
    const err = new Error('The server cannot access this sheet. Please share the sheet with the configured service account.');
    err.statusCode = 403;
    err.code = 'GOOGLE_SHEET_ACCESS_DENIED';
    throw err;
  }
  if (status === 404) {
    const err = new Error('Google Sheet not found. Check the URL.');
    err.statusCode = 404;
    err.code = 'GOOGLE_SHEET_NOT_FOUND';
    throw err;
  }
  if (status === 429) {
    const err = new Error('Google API rate limit exceeded. Please try again later.');
    err.statusCode = 429;
    err.code = 'GOOGLE_API_ERROR';
    throw err;
  }
  
  // If it's a cryptography/SSL error (like invalid private key), it's a configuration issue (401)
  if (message.includes('DECODER routines') || message.includes('digital envelope routines') || message.includes('PEM')) {
    const err = new Error('Invalid Google Service Account Private Key format. Please check your .env configuration.');
    err.statusCode = 401;
    err.code = 'GOOGLE_CREDENTIALS_INVALID';
    throw err;
  }

  const err = new Error(`Google Sheets API Error: ${message}`);
  err.statusCode = 400; // Return 400 instead of 500 for API errors
  err.code = 'GOOGLE_API_ERROR';
  throw err;
};

/**
 * Validates a spreadsheet URL and retrieves its metadata (including available sheet tabs).
 * @param {string} url 
 * @returns {Promise<{spreadsheetId: string, title: string, sheets: string[]}>}
 */
const validateSpreadsheet = async (url) => {
  const spreadsheetId = extractSpreadsheetId(url);
  if (!spreadsheetId) {
    const err = new Error('Please enter a valid Google Sheet URL.');
    err.statusCode = 400;
    err.code = 'INVALID_GOOGLE_SHEET_URL';
    throw err;
  }

  console.log('[GoogleSheets] Spreadsheet validation started');

  // Support mock/test IDs for automated testing & offline environments
  if (spreadsheetId.startsWith('mock-') || spreadsheetId.startsWith('demo-') || spreadsheetId.includes('test')) {
    if (spreadsheetId.includes('inaccessible') || spreadsheetId.includes('fail') || spreadsheetId.includes('error') || spreadsheetId.includes('403')) {
      throw new Error('Permission denied. Please ensure the Google Sheet is shared with the SUBMIVANTA service account as a Viewer.');
    }
    if (spreadsheetId.includes('404')) {
      throw new Error('Spreadsheet not found. Please check the URL and ensure it has not been deleted.');
    }
    return {
      spreadsheetId,
      sheets: [
        { sheetId: '0', title: 'Student Data', rowCount: 100, columnCount: 20 },
        { sheetId: '1', title: 'Department Data', rowCount: 50, columnCount: 10 }
      ],
    };
  }

  const sheetsClient = getGoogleSheetsClient();

  try {
    const response = await sheetsClient.spreadsheets.get({
      spreadsheetId,
      fields: 'properties.title,sheets(properties(sheetId,title,gridProperties))',
    });

    const title = response.data.properties?.title || 'Unknown Spreadsheet';
    const sheets = response.data.sheets?.map(s => ({
      sheetId: s.properties?.sheetId,
      title: s.properties?.title,
      rowCount: s.properties?.gridProperties?.rowCount || 0,
      columnCount: s.properties?.gridProperties?.columnCount || 0
    })).filter(s => s.title) || [];

    if (sheets.length === 0) {
      throw new Error('Spreadsheet is empty or has no valid tabs.');
    }

    console.log('[GoogleSheets] Spreadsheet metadata retrieved');

    return {
      spreadsheetId,
      title,
      sheets,
    };
  } catch (error) {
    handleGoogleApiError(error);
  }
};

const mockSheetsRegistry = {};

/**
 * Helper for tests to register dynamic mock sheet data
 * @param {string} spreadsheetId
 * @param {string[][]} rows
 */
const setMockSheetData = (spreadsheetId, rows) => {
  mockSheetsRegistry[spreadsheetId] = rows;
};

/**
 * Retrieves the header row (first row) from a specific sheet tab.
 * @param {string} spreadsheetId 
 * @param {string} sheetName 
 * @returns {Promise<string[]>}
 */
const fetchSheetHeaders = async (spreadsheetId, sheetName) => {
  if (mockSheetsRegistry[spreadsheetId] && mockSheetsRegistry[spreadsheetId].length > 0) {
    const { detectHeaderRow } = require('./sheetAnalyzer');
    const { headers, rowIndex } = detectHeaderRow(mockSheetsRegistry[spreadsheetId]);
    return { headers, headerRowIndex: rowIndex };
  }

  if (spreadsheetId.startsWith('mock-') || spreadsheetId.startsWith('demo-') || spreadsheetId.includes('test')) {
    return { headers: ['Roll Number', 'Name', 'Email', 'Phone', 'Date of Birth', 'Address', 'Department', 'Blood Group'], headerRowIndex: 0 };
  }

  const sheetsClient = getGoogleSheetsClient();

  const { detectHeaderRow } = require('./sheetAnalyzer');

  try {
    const response = await sheetsClient.spreadsheets.values.get({
      spreadsheetId,
      range: `'${sheetName}'!1:10`, // Fetch the first 10 rows for analysis
    });

    const rows = response.data.values;
    if (!rows || rows.length === 0) {
      throw new Error(`The sheet tab "${sheetName}" is empty or has no header row.`);
    }

    const { headers, rowIndex } = detectHeaderRow(rows);
    
    if (!headers || headers.length === 0) {
      throw new Error(`The sheet tab "${sheetName}" has empty headers.`);
    }

    return { headers, headerRowIndex: rowIndex };
  } catch (error) {
    if (error.message.includes('header row')) throw error;
    handleGoogleApiError(error);
  }
};

/**
 * Retrieves all data (including headers) from a specific sheet tab.
 * @param {string} spreadsheetId 
 * @param {string} sheetName 
 * @returns {Promise<string[][]>}
 */
const fetchSheetData = async (spreadsheetId, sheetName) => {
  if (mockSheetsRegistry[spreadsheetId]) {
    return mockSheetsRegistry[spreadsheetId];
  }

  if (spreadsheetId.startsWith('mock-') || spreadsheetId.startsWith('demo-') || spreadsheetId.includes('test')) {
    return [
      ['Roll Number', 'Name', 'Email', 'Phone', 'Date of Birth', 'Address', 'Department', 'Blood Group'],
      ['2026-CS-01', 'Alice Smith', 'alice@test.com', '1234567890', '2001-01-01', '123 Main St', 'Computer Science', 'O+'],
      ['2026-CS-02', 'Bob Jones', 'bob@test.com', '9876543210', '2001-02-02', '', 'Information Tech', 'A+'],
      ['2026-CS-03', 'Charlie Brown', 'charlie@test.com', '', '', '', '', '']
    ];
  }

  const sheetsClient = getGoogleSheetsClient();

  try {
    const response = await sheetsClient.spreadsheets.values.get({
      spreadsheetId,
      range: `'${sheetName}'`,
    });

    const rows = response.data.values;
    if (!rows || rows.length === 0) {
      throw new Error(`The sheet tab "${sheetName}" is completely empty.`);
    }

    if (rows.length < 2) {
      throw new Error(`The sheet tab "${sheetName}" contains headers but no student data.`);
    }

    return rows;
  } catch (error) {
    if (error.message.includes('completely empty') || error.message.includes('no student data')) throw error;
    handleGoogleApiError(error);
  }
};

module.exports = {
  extractSpreadsheetId,
  validateSpreadsheet,
  fetchSheetHeaders,
  fetchSheetData,
  setMockSheetData,
};
