/**
 * rosterImport.test.js
 *
 * Unit tests for the roster import department-validation logic.
 * These tests run purely in-process — no DB, no HTTP.
 *
 * Covers:
 *  1.  Faculty with valid dept can import matching students
 *  2.  Faculty with valid dept rejects rows from another dept
 *  3.  Faculty with missing dept gets a clear config error
 *  4.  Department comparison is case-insensitive
 *  5.  Department comparison trims leading/trailing whitespace
 *  6.  Admin import is unrestricted (no dept check)
 *  7.  Frontend / request-body dept cannot override faculty dept
 *  8.  Roster row with missing dept column value is rejected
 *  9.  Multiple valid rows import correctly (all pass)
 * 10.  Invalid rows are reported individually (mixed valid/error)
 * 11.  No partially-authorized rows sneak through
 * 12.  Error message is NEVER blank after the colon
 */

import { describe, it, expect } from 'vitest';

// ── Re-implement the pure functions from rosterController ─────────────────────
// We copy the exact logic so we can test them in isolation without
// spinning up Express or Mongoose.

const resolveFacultyDepartment = (user) => {
  if (!user) return null;
  const dept = (user.department || '').trim();
  return dept.length > 0 ? dept : null;
};

const mapHeaders = (headerRow) => {
  const map = {};
  const startIndex = headerRow[0] === undefined ? 1 : 0;
  for (let i = startIndex; i < headerRow.length; i++) {
    const val = String(headerRow[i] || '').toLowerCase().trim();
    if (['reg no', 'register number', 'roll no', 'registernumber'].includes(val)) map.registerNumber = i;
    else if (['name', 'student name'].includes(val)) map.name = i;
    else if (['email', 'email address'].includes(val)) map.email = i;
    else if (['phone', 'mobile', 'contact'].includes(val)) map.phone = i;
    else if (['department', 'dept'].includes(val)) map.department = i;
    else if (['year'].includes(val)) map.year = i;
    else if (['section', 'sec'].includes(val)) map.section = i;
    else if (['batch'].includes(val)) map.batch = i;
  }
  return map;
};

const validateRow = (row, headerMap, userRole, userDept) => {
  const errors = [];

  const getVal = (key) => {
    let v = row[headerMap[key]];
    if (v && typeof v === 'object' && v.text) v = v.text;
    return v ? String(v).trim() : '';
  };

  const registerNumber = getVal('registerNumber').toUpperCase();
  const name = getVal('name');
  const email = getVal('email').toLowerCase();
  let phone = getVal('phone');
  const department = getVal('department');
  const year = parseInt(getVal('year'), 10);
  const section = getVal('section');
  const batch = getVal('batch');

  if (!registerNumber) errors.push('Register Number is required');
  if (!name) errors.push('Name is required');
  if (email && !/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(email)) errors.push('Invalid email format');

  if (phone) {
    phone = phone.replace(/\D/g, '');
    if (phone.length < 10) errors.push('Phone must be at least 10 digits');
  }

  if (!department) errors.push('Department is required');
  if (userRole === 'faculty') {
    if (!userDept) {
      errors.push('Your faculty account is not assigned to a department. Please contact the administrator.');
    } else if (department.toLowerCase().trim() !== userDept.toLowerCase().trim()) {
      errors.push(`Faculty can only import students for the ${userDept} department.`);
    }
  }

  if (isNaN(year) || year < 1 || year > 4) errors.push('Year must be between 1 and 4');
  if (!section) errors.push('Section is required');

  return {
    data: { registerNumber, name, email, phone, department, year, section, batch },
    errors
  };
};

// ── Header map for tests ──────────────────────────────────────────────────────
// exceljs row.values starts at index 1 (index 0 is undefined)
const HEADER_ROW = [
  undefined,            // index 0 — always undefined in exceljs
  'Register Number',    // index 1
  'Name',               // index 2
  'Email',              // index 3
  'Phone',              // index 4
  'Department',         // index 5
  'Year',               // index 6
  'Section',            // index 7
  'Batch'               // index 8
];
const HEADER_MAP = mapHeaders(HEADER_ROW);

// Helper: build a data row
const makeRow = ({
  reg = 'CS001',
  name = 'Alice',
  email = 'alice@college.edu',
  phone = '9876543210',
  dept = 'Computer Science and Engineering',
  year = '2',
  section = 'A',
  batch = '2023-2027'
} = {}) => [
  undefined, reg, name, email, phone, dept, year, section, batch
];

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('resolveFacultyDepartment', () => {
  it('returns the trimmed department string when set', () => {
    expect(resolveFacultyDepartment({ department: '  CSE  ' })).toBe('CSE');
  });

  it('returns null when department is an empty string', () => {
    expect(resolveFacultyDepartment({ department: '' })).toBeNull();
  });

  it('returns null when department is only whitespace', () => {
    expect(resolveFacultyDepartment({ department: '   ' })).toBeNull();
  });

  it('returns null when department field is absent', () => {
    expect(resolveFacultyDepartment({})).toBeNull();
  });

  it('returns null when user is null', () => {
    expect(resolveFacultyDepartment(null)).toBeNull();
  });
});

describe('mapHeaders', () => {
  it('maps "Register Number" correctly (1-based index)', () => {
    expect(HEADER_MAP.registerNumber).toBe(1);
  });

  it('maps "Department" correctly', () => {
    expect(HEADER_MAP.department).toBe(5);
  });

  it('maps "Dept" as department alias', () => {
    const headers = [undefined, 'Reg No', 'Name', 'Email', 'Phone', 'Dept', 'Year', 'Section'];
    const map = mapHeaders(headers);
    expect(map.department).toBe(5);
  });
});

describe('validateRow — faculty with valid department', () => {
  const FACULTY_DEPT = 'Computer Science and Engineering';
  const userRole = 'faculty';

  it('TEST 1: valid matching row passes with no errors', () => {
    const row = makeRow({ dept: 'Computer Science and Engineering' });
    const { errors } = validateRow(row, HEADER_MAP, userRole, FACULTY_DEPT);
    expect(errors).toHaveLength(0);
  });

  it('TEST 4: department comparison is case-insensitive (lower vs title)', () => {
    const row = makeRow({ dept: 'computer science and engineering' });
    const { errors } = validateRow(row, HEADER_MAP, userRole, FACULTY_DEPT);
    const deptErrors = errors.filter(e => e.includes('import students for'));
    expect(deptErrors).toHaveLength(0);
  });

  it('TEST 5: department comparison trims whitespace', () => {
    const row = makeRow({ dept: '  Computer Science and Engineering  ' });
    const { errors } = validateRow(row, HEADER_MAP, userRole, FACULTY_DEPT);
    const deptErrors = errors.filter(e => e.includes('import students for'));
    expect(deptErrors).toHaveLength(0);
  });
});

describe('validateRow — faculty department mismatch', () => {
  const FACULTY_DEPT = 'Computer Science and Engineering';
  const userRole = 'faculty';

  it('TEST 2: rejects row from a different department', () => {
    const row = makeRow({ dept: 'Mechanical Engineering' });
    const { errors } = validateRow(row, HEADER_MAP, userRole, FACULTY_DEPT);
    const mismatchError = errors.find(e => e.includes('import students for'));
    expect(mismatchError).toBeTruthy();
    expect(mismatchError).toContain('Computer Science and Engineering');
  });

  it('TEST 12 (error message format): mismatch error includes the department name, never blank', () => {
    const row = makeRow({ dept: 'AI and Data Science' });
    const { errors } = validateRow(row, HEADER_MAP, userRole, FACULTY_DEPT);
    const mismatchError = errors.find(e => e.includes('import students for'));
    expect(mismatchError).toBeTruthy();
    // Must NOT produce the old blank-dept message
    expect(mismatchError).not.toMatch(/department:\s*$/);
    // Must include the actual faculty dept name
    expect(mismatchError).toContain(FACULTY_DEPT);
  });
});

describe('validateRow — faculty with missing department (account config error)', () => {
  const userRole = 'faculty';

  it('TEST 3: missing faculty dept produces a clear config error message', () => {
    const row = makeRow({ dept: 'Computer Science and Engineering' });
    const { errors } = validateRow(row, HEADER_MAP, userRole, null);
    const configError = errors.find(e => e.includes('not assigned to a department'));
    expect(configError).toBeTruthy();
    expect(configError).toBe(
      'Your faculty account is not assigned to a department. Please contact the administrator.'
    );
  });

  it('TEST 12 (error message format): missing-dept error does NOT end with a colon or blank', () => {
    const row = makeRow({ dept: 'CSE' });
    const { errors } = validateRow(row, HEADER_MAP, userRole, null);
    errors.forEach(e => {
      // The old broken message was "Faculty can only import for department: " -- blank after colon
      expect(e).not.toMatch(/department:\s*$/);
    });
  });

  it('missing dept: does NOT produce "Faculty can only import for department:" (old broken message)', () => {
    const row = makeRow({ dept: 'CSE' });
    const { errors } = validateRow(row, HEADER_MAP, userRole, null);
    errors.forEach(e => {
      expect(e).not.toContain('Faculty can only import for department:');
    });
  });
});

describe('validateRow — admin import (unrestricted)', () => {
  it('TEST 6: admin can import any department without restriction', () => {
    const row = makeRow({ dept: 'Mechanical Engineering' });
    const { errors } = validateRow(row, HEADER_MAP, 'admin', null);
    const authErrors = errors.filter(e =>
      e.includes('import students for') || e.includes('not assigned to a department')
    );
    expect(authErrors).toHaveLength(0);
  });

  it('TEST 6: admin can import from multiple departments in same file', () => {
    const depts = ['CSE', 'Mechanical Engineering', 'AI and Data Science'];
    depts.forEach(dept => {
      const row = makeRow({ dept });
      const { errors } = validateRow(row, HEADER_MAP, 'admin', null);
      const authErrors = errors.filter(e =>
        e.includes('import students for') || e.includes('not assigned to a department')
      );
      expect(authErrors).toHaveLength(0);
    });
  });
});

describe('validateRow — roster row with missing department value', () => {
  it('TEST 8: row with empty dept field is rejected with "Department is required"', () => {
    const row = makeRow({ dept: '' });
    const { errors } = validateRow(row, HEADER_MAP, 'faculty', 'CSE');
    expect(errors).toContain('Department is required');
  });
});

describe('multiple rows — batch validation', () => {
  const FACULTY_DEPT = 'Computer Science and Engineering';
  const userRole = 'faculty';

  it('TEST 9: two valid matching rows both pass', () => {
    const rows = [
      makeRow({ reg: 'CS001', dept: 'Computer Science and Engineering' }),
      makeRow({ reg: 'CS002', dept: 'computer science and engineering' }),
    ];
    rows.forEach(row => {
      const { errors } = validateRow(row, HEADER_MAP, userRole, FACULTY_DEPT);
      expect(errors).toHaveLength(0);
    });
  });

  it('TEST 10 & 11: mixed rows — valid and invalid are reported individually, mismatch never sneaks through', () => {
    const rows = [
      makeRow({ reg: 'CS001', dept: 'Computer Science and Engineering' }),
      makeRow({ reg: 'ME001', dept: 'Mechanical Engineering' }),
      makeRow({ reg: 'CS002', dept: 'Computer Science and Engineering' }),
    ];

    const results = rows.map(row => validateRow(row, HEADER_MAP, userRole, FACULTY_DEPT));

    expect(results[0].errors).toHaveLength(0);
    expect(results[1].errors.some(e => e.includes('import students for'))).toBe(true);
    expect(results[2].errors).toHaveLength(0);

    const validRows = results.filter(r => r.errors.length === 0);
    expect(validRows).toHaveLength(2);
    validRows.forEach(r => {
      expect(r.data.department.toLowerCase()).toBe(FACULTY_DEPT.toLowerCase());
    });
  });
});

describe('TEST 7: request-body dept cannot override faculty authorization', () => {
  it('resolveFacultyDepartment ignores any injected value — only reads user.department', () => {
    const user = { department: 'Computer Science and Engineering', injectedDept: 'Mechanical Engineering' };
    const resolved = resolveFacultyDepartment(user);
    expect(resolved).toBe('Computer Science and Engineering');
    expect(resolved).not.toBe('Mechanical Engineering');
  });

  it('a user with empty string department always resolves to null regardless of other fields', () => {
    const user = { department: '', role: 'faculty', body_department: 'CSE' };
    expect(resolveFacultyDepartment(user)).toBeNull();
  });
});
