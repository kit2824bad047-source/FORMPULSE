/**
 * Centralized Google Sheet Analyzer Service for SUBMIVANTA
 * 
 * Provides automated detection of:
 * - Header rows and column types (Student ID, Name, Email)
 * - Trackable student information fields
 * - Exclusion of metadata/system columns
 * - Normalized missing field detection
 * - Completion percentage and student status calculation
 */

/**
 * Normalizes a header string for reliable alias and pattern matching.
 * @param {string} str 
 * @returns {string}
 */
const normalizeHeader = (str) => {
  if (!str || typeof str !== 'string') return '';
  const baseStr = str.split('__')[0];
  return baseStr
    .toLowerCase()
    .replace(/[._\-/#()\[\]\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * List of normalized patterns for metadata, technical, or system columns
 * that should be automatically excluded from student completion tracking.
 */
const SYSTEM_COLUMN_PATTERNS = [
  'timestamp',
  'created at',
  'created_at',
  'createddate',
  'created date',
  'updated at',
  'updated_at',
  'last updated',
  'updated date',
  'submitted at',
  'submission date',
  'submitted',
  'response id',
  'response_id',
  'row id',
  'row_id',
  'sync status',
  'reminder sent',
  'status',
  'last sync',
  'sync version',
  'submission id'
];

/**
 * Checks whether a given column header is an obvious system/metadata column.
 * @param {string} header 
 * @returns {boolean}
 */
const isSystemOrMetadataColumn = (header) => {
  if (!header || typeof header !== 'string') return true;
  const norm = normalizeHeader(header);
  if (!norm) return true;

  // Check exact matches or startsWith for system patterns
  if (norm.startsWith('unnamed column')) return true;
  return SYSTEM_COLUMN_PATTERNS.some(pat => norm === pat || norm.startsWith(`${pat} `) || norm.endsWith(` ${pat}`));
};

/**
 * Priority list for student unique identifier detection
 */
const STUDENT_ID_PATTERNS = [
  { name: 'Student ID', source: 'student_id', patterns: ['student id', 'student identifier', 'student_id', 'studentid', 'student code', 'student #', 'student no'] },
  { name: 'Register Number', source: 'register_number', patterns: ['register number', 'reg number', 'reg no', 'regno', 'register no', 'reg #', 'university register number', 'register no.'] },
  { name: 'Registration Number', source: 'registration_number', patterns: ['registration number', 'registration no', 'registration#'] },
  { name: 'Roll Number', source: 'roll_number', patterns: ['roll number', 'roll no', 'rollnum', 'roll #', 'roll', 'university roll number', 'roll no.'] },
  { name: 'Enrollment Number', source: 'enrollment_number', patterns: ['enrollment number', 'enrollment no', 'enrollment id'] },
  { name: 'Admission Number', source: 'admission_number', patterns: ['admission number', 'admission no', 'admission id', 'adm no', 'admn no', 'admission #'] },
  { name: 'USN', source: 'usn', patterns: ['usn'] },
];

/**
 * Automatically detects the student identifier column from headers based on priority rules.
 * @param {string[]} headers 
 * @returns {string} - The exact header name from the sheet, or first non-system column as fallback.
 */
const detectStudentIdentifierColumn = (headers = []) => {
  const cleanHeaders = headers.filter(h => h && typeof h === 'string' && h.trim());
  if (cleanHeaders.length === 0) return null;

  const normalized = cleanHeaders.map(h => ({ original: h, norm: normalizeHeader(h) }));

  // 1. Exact known matches strictly first across priorities
  for (const group of STUDENT_ID_PATTERNS) {
    for (const pat of group.patterns) {
      const match = normalized.find(item => item.norm === pat);
      if (match) return { column: match.original, source: group.source };
    }
  }

  // 2. Normalized includes/startsWith matches
  for (const group of STUDENT_ID_PATTERNS) {
    for (const pat of group.patterns) {
      const match = normalized.find(item => item.norm.startsWith(`${pat} `) || item.norm.endsWith(` ${pat}`));
      if (match) return { column: match.original, source: group.source };
    }
  }

  // 3. Fallback keywords
  const fallbackKeywords = ['usn', 'matric', 'enrollment', 'identifier', 'id'];
  for (const kw of fallbackKeywords) {
    const match = normalized.find(item => 
      !isSystemOrMetadataColumn(item.original) && 
      (item.norm === kw || item.norm.includes(kw)) &&
      !item.norm.includes('email') && 
      !item.norm.includes('name')
    );
    if (match) return { column: match.original, source: 'fallback' };
  }

  return null;
};

/**
 * Automatically detects the student name column from headers.
 * @param {string[]} headers 
 * @returns {string}
 */
const detectStudentNameColumn = (headers = []) => {
  const cleanHeaders = headers.filter(h => h && typeof h === 'string' && h.trim());
  const normalized = cleanHeaders.map(h => ({ original: h, norm: normalizeHeader(h) }));

  const namePatterns = [
    'student name', 'name', 'full name', 'candidate name', 
    "student's name", 'applicant name', 'name of the student', 'first name'
  ];

  // 1. Exact match
  for (const pat of namePatterns) {
    const match = normalized.find(item => item.norm === pat);
    if (match) return match.original;
  }

  // 2. Normalized matches
  for (const pat of namePatterns) {
    const match = normalized.find(item => item.norm === `student ${pat}`);
    if (match) return match.original;
  }

  // Broad search if not matched
  const broadMatch = normalized.find(item => 
    !isSystemOrMetadataColumn(item.original) && 
    item.norm.includes('name') && 
    !item.norm.includes('parent') && 
    !item.norm.includes('father') && 
    !item.norm.includes('mother')
  );

  return broadMatch ? broadMatch.original : '';
};

/**
 * Automatically detects the student email column from headers.
 * @param {string[]} headers 
 * @returns {string}
 */
const detectStudentEmailColumn = (headers = []) => {
  const cleanHeaders = headers.filter(h => h && typeof h === 'string' && h.trim());
  const normalized = cleanHeaders.map(h => ({ original: h, norm: normalizeHeader(h) }));

  const emailPatterns = [
    'student email', 'email', 'email id', 'mail id', 
    'email address', 'e mail', 'student mail', 'institutional email', 'mail'
  ];

  // 1. Exact match
  for (const pat of emailPatterns) {
    const match = normalized.find(item => item.norm === pat);
    if (match) return match.original;
  }

  // Broad search
  const broadMatch = normalized.find(item => 
    !isSystemOrMetadataColumn(item.original) && 
    (item.norm.includes('email') || item.norm.includes('mail')) && 
    !item.norm.includes('parent') && 
    !item.norm.includes('father')
  );

  return broadMatch ? broadMatch.original : '';
};

/**
 * Automatically identifies all trackable student information fields from headers.
 * Excludes student ID and system/metadata columns.
 * @param {string[]} headers 
 * @param {Object} options 
 * @returns {string[]}
 */
const detectTrackableColumns = (headers = [], options = {}) => {
  const { studentIdColumn = '', excludedColumns = [] } = options;
  const excludedSet = new Set((excludedColumns || []).map(c => normalizeHeader(c)));

  const cleanHeaders = headers.filter(h => h && typeof h === 'string' && h.trim());

  return cleanHeaders.filter(header => {
    // Exclude student ID column (it's the primary student identifier)
    if (studentIdColumn && header.trim() === studentIdColumn.trim()) return false;
    // Exclude internal keys and duplicate internal metadata (e.g. Phone__2)
    if (header.includes('__')) return false;
    // Exclude empty unnamed technical fields (e.g. Unnamed_Column_5)
    if (header.startsWith('Unnamed_Column_')) return false;
    // Exclude metadata/system columns
    if (isSystemOrMetadataColumn(header)) return false;
    // Exclude user-configured exclusions
    if (excludedSet.has(normalizeHeader(header))) return false;
    return true;
  });
};

/**
 * Comprehensive analysis of all headers in a sheet.
 * Returns detected identifiers and all trackable student information columns.
 * @param {string[]} headers 
 * @param {Object} [overrides] - Optional manual overrides from advanced settings
 * @returns {Object}
 */
const analyzeHeaders = (headers = [], overrides = {}) => {
  let studentIdColumn = overrides.studentIdColumn;
  let identifierSource = null;
  
  if (!studentIdColumn) {
    const idInfo = detectStudentIdentifierColumn(headers);
    if (idInfo) {
      studentIdColumn = idInfo.column;
      identifierSource = idInfo.source;
    }
  }

  const studentNameColumn = overrides.studentNameColumn 
    ? overrides.studentNameColumn 
    : detectStudentNameColumn(headers);
  const studentEmailColumn = overrides.studentEmailColumn 
    ? overrides.studentEmailColumn 
    : detectStudentEmailColumn(headers);

  const trackableColumns = detectTrackableColumns(headers, {
    studentIdColumn,
    excludedColumns: overrides.excludedColumns || []
  });

  return {
    headers,
    studentIdColumn: studentIdColumn || '',
    identifierSource,
    studentNameColumn,
    studentEmailColumn,
    trackableColumns,
    totalTrackableFields: trackableColumns.length,
  };
};

/**
 * Detects the best header row from the first N rows of a sheet.
 */
const detectHeaderRow = (rows = []) => {
  if (!rows || rows.length === 0) return { rowIndex: 0, headers: [] };
  
  let bestRowIndex = 0;
  let maxScore = -1;
  let bestHeaders = [];

  const MAX_ROWS_TO_CHECK = Math.min(rows.length, 10);

  for (let i = 0; i < MAX_ROWS_TO_CHECK; i++) {
    const row = rows[i] || [];
    const headers = row.map(h => typeof h === 'string' ? h.trim() : '');
    
    let score = 0;
    
    const idInfo = detectStudentIdentifierColumn(headers);
    if (idInfo) score += 10;
    
    if (detectStudentNameColumn(headers)) score += 5;
    if (detectStudentEmailColumn(headers)) score += 5;
    
    const trackables = detectTrackableColumns(headers, { excludedColumns: [] });
    score += trackables.length;
    
    if (score > maxScore && score > 0) {
      maxScore = score;
      bestRowIndex = i;
      bestHeaders = headers;
    }
  }

  if (maxScore === -1 && rows[0]) {
    bestHeaders = rows[0].map(h => typeof h === 'string' ? h.trim() : '');
  }

  return { rowIndex: bestRowIndex, headers: bestHeaders };
};

/**
 * Normalizes values to detect missing, empty, or placeholder data.
 * Values like null, undefined, "", whitespace, "-", "N/A", "NA", "Not provided", "Not Available"
 * are considered missing.
 * @param {*} value 
 * @returns {boolean}
 */
const isMissingValue = (value) => {
  if (value === null || value === undefined) return true;
  const str = String(value).trim();
  if (str === '') return true;

  const normalized = str.toLowerCase();
  const MISSING_PLACEHOLDERS = [
    '-',
    '--',
    '---',
    'n/a',
    'na',
    'not provided',
    'not available',
    'nil',
    'none',
    'null',
    'undefined',
    'empty'
  ];

  return MISSING_PLACEHOLDERS.includes(normalized);
};

/**
 * Analyzes an individual student row and calculates completion and status.
 * @param {Array} row - Array of cell values
 * @param {Object} headerMap - { [headerName]: columnIndex }
 * @param {Object} config - { studentIdColumn, studentNameColumn, studentEmailColumn, trackableColumns }
 * @returns {Object}
 */
const analyzeStudentRow = (row, headerMap, config) => {
  const { studentIdColumn, studentNameColumn, studentEmailColumn, trackableColumns = [] } = config;

  const getCell = (colName) => {
    if (!colName) return '';
    let idx;
    
    if (Array.isArray(headerMap) && headerMap.length > 0 && headerMap[0].hasOwnProperty('internalKey')) {
      // It's a columnDefinitions array
      const def = headerMap.find(d => d.internalKey === colName || d.internalKey === colName.trim());
      if (def) idx = def.columnIndex;
    } else {
      // Fallback for older formats or tests
      const hMap = headerMap || {};
      idx = hMap[colName] !== undefined ? hMap[colName] : hMap[colName.trim()];
    }

    if (idx === undefined || idx >= row.length) return '';
    const val = row[idx];
    if (val === undefined || val === null) return '';
    if (typeof val === 'string') return val.trim();
    return val;
  };

  const studentIdentifier = getCell(studentIdColumn);
  const studentName = getCell(studentNameColumn);
  const studentEmail = getCell(studentEmailColumn);

  // If student record cannot be identified reliably
  if (!studentIdentifier || isMissingValue(studentIdentifier)) {
    return {
      studentIdentifier: '',
      studentName: studentName || 'Unknown Student',
      studentEmail: studentEmail || '',
      completedFields: [],
      missingFields: trackableColumns,
      fieldValues: {},
      completionPercentage: 0,
      status: 'INVALID',
    };
  }

  const completedFields = [];
  const missingFields = [];
  const fieldValues = {};

  for (const field of trackableColumns) {
    const rawVal = getCell(field);
    if (!isMissingValue(rawVal)) {
      completedFields.push(field);
      fieldValues[field] = rawVal;
    } else {
      missingFields.push(field);
    }
  }

  const total = trackableColumns.length;
  let completionPercentage = 100;
  let status = 'COMPLETE';

  if (total > 0) {
    completionPercentage = Math.round((completedFields.length / total) * 100);

    if (completedFields.length === total) {
      status = 'COMPLETE';
    } else if (completedFields.length > 0) {
      status = 'PARTIAL';
    } else {
      status = 'NOT_STARTED';
    }
  }

  return {
    studentIdentifier,
    studentName,
    studentEmail,
    completedFields,
    missingFields,
    fieldValues,
    completionPercentage,
    status,
  };
};

module.exports = {
  normalizeHeader,
  isSystemOrMetadataColumn,
  detectStudentIdentifierColumn,
  detectStudentNameColumn,
  detectStudentEmailColumn,
  detectTrackableColumns,
  analyzeHeaders,
  isMissingValue,
  analyzeStudentRow,
  detectHeaderRow,
};
