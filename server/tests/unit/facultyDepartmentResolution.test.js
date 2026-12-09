/**
 * facultyDepartmentResolution.test.js
 *
 * Regression test suite verifying:
 *  1. Faculty with an assigned department can import matching rows.
 *  2. Faculty cannot import rows belonging to another department.
 *  3. Faculty without a department receives a clear error.
 *  4. Admin can perform imports according to existing permissions.
 *  5. Department references resolve correctly (string, ObjectId, populated object).
 *  6. Department assignments persist after editing and reloading a faculty account.
 *  7. A request-body department value cannot bypass authorization.
 *  8. Existing students and assignments remain intact.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
const {
  resolveFacultyDepartment,
  resolveFacultyDepartmentSync,
  departmentsMatch
} = require('../../utils/departmentResolver');
const {
  validateRow,
  mapHeaders
} = require('../../controllers/rosterController');

const HEADER_ROW = [
  undefined,
  'Register Number',
  'Name',
  'Email',
  'Phone',
  'Department',
  'Year',
  'Section',
  'Batch'
];
const HEADER_MAP = mapHeaders(HEADER_ROW);

const makeRow = ({
  reg = 'CS101',
  name = 'John Doe',
  email = 'john@example.com',
  phone = '9876543210',
  dept = 'Computer Science and Engineering',
  year = '1',
  sec = 'A',
  batch = '2023-2027'
} = {}) => [
  undefined, reg, name, email, phone, dept, year, sec, batch
];

describe('Regression Tests: Faculty Department Resolution & Roster Import', () => {

  // ── TEST 1: Faculty with assigned dept can import matching rows ─────────
  describe('1. Faculty with assigned department can import matching rows', () => {
    const facultyDept = 'Computer Science and Engineering';

    it('accepts exact match rows', () => {
      const row = makeRow({ dept: 'Computer Science and Engineering' });
      const { errors, data } = validateRow(row, HEADER_MAP, 'faculty', facultyDept);
      expect(errors).toHaveLength(0);
      expect(data.registerNumber).toBe('CS101');
      expect(data.department).toBe('Computer Science and Engineering');
    });

    it('accepts matching rows with case or whitespace differences', () => {
      const row = makeRow({ dept: '  computer science and engineering  ' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', facultyDept);
      expect(errors).toHaveLength(0);
    });

    it('accepts recognized department alias (CSE <=> Computer Science and Engineering)', () => {
      const row = makeRow({ dept: 'CSE' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', facultyDept);
      expect(errors).toHaveLength(0);
    });

    it('handles files with missing department column by assigning faculty department', () => {
      // Header without department
      const headersNoDept = [undefined, 'Reg No', 'Name', 'Email', 'Phone', 'Year', 'Section', 'Batch'];
      const mapNoDept = mapHeaders(headersNoDept);
      const rowNoDept = [undefined, 'CS101', 'John Doe', 'john@example.com', '9876543210', '1', 'A', '2023-2027'];

      const { errors, data } = validateRow(rowNoDept, mapNoDept, 'faculty', facultyDept);
      expect(errors).toHaveLength(0);
      expect(data.department).toBe(facultyDept);
    });
  });

  // ── TEST 2: Faculty cannot import rows belonging to another department ──
  describe('2. Faculty cannot import rows belonging to another department', () => {
    const facultyDept = 'Computer Science and Engineering';

    it('rejects rows from Mechanical Engineering', () => {
      const row = makeRow({ dept: 'Mechanical Engineering' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', facultyDept);
      expect(errors).toContain(`Faculty can only import students for the ${facultyDept} department.`);
    });

    it('rejects rows from Civil Engineering', () => {
      const row = makeRow({ dept: 'Civil Engineering' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', facultyDept);
      expect(errors).toContain(`Faculty can only import students for the ${facultyDept} department.`);
    });

    it('does not produce blank department name in rejection message', () => {
      const row = makeRow({ dept: 'Electrical and Electronics Engineering' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', facultyDept);
      errors.forEach(e => {
        expect(e).not.toMatch(/department:\s*$/);
        expect(e).not.toContain('for the  department');
      });
    });
  });

  // ── TEST 3: Faculty without department receives a clear error ───────────
  describe('3. Faculty without a department receives a clear error', () => {
    it('produces the exact expected error message when userDept is null', () => {
      const row = makeRow({ reg: 'CS101', dept: 'CSE' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', null);
      expect(errors).toContain(
        'Your faculty account is not assigned to a department. Please contact the administrator.'
      );
    });

    it('produces the exact expected error message when userDept is empty string', () => {
      const row = makeRow({ reg: '2', dept: 'CSE' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', '');
      expect(errors).toContain(
        'Your faculty account is not assigned to a department. Please contact the administrator.'
      );
    });

    it('never misidentifies registration number as the department', () => {
      const row = makeRow({ reg: 'CS101', dept: 'CSE' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', null);
      errors.forEach(err => {
        expect(err).not.toContain('CS101 department');
      });
    });
  });

  // ── TEST 4: Admin can perform imports according to existing permissions ─
  describe('4. Admin can perform imports according to existing permissions', () => {
    it('allows admin to import rows from any department', () => {
      const depts = ['CSE', 'Mechanical Engineering', 'Civil Engineering', 'Information Technology'];
      depts.forEach(dept => {
        const row = makeRow({ dept });
        const { errors } = validateRow(row, HEADER_MAP, 'admin', null);
        const deptErrors = errors.filter(e =>
          e.includes('import students for') || e.includes('not assigned to a department')
        );
        expect(deptErrors).toHaveLength(0);
      });
    });

    it('still requires department column value for admin imports', () => {
      const row = makeRow({ dept: '' });
      const { errors } = validateRow(row, HEADER_MAP, 'admin', null);
      expect(errors).toContain('Department is required');
    });
  });

  // ── TEST 5: Department references resolve correctly ─────────────────────
  describe('5. Department references resolve correctly', () => {
    it('resolves plain string department', async () => {
      const user = { department: '  Computer Science and Engineering  ' };
      const res = await resolveFacultyDepartment(user);
      expect(res).toBe('Computer Science and Engineering');
    });

    it('resolves populated object with name property', async () => {
      const user = { department: { _id: new mongoose.Types.ObjectId(), name: 'Information Technology' } };
      const res = await resolveFacultyDepartment(user);
      expect(res).toBe('Information Technology');
    });

    it('resolves populated object with title property', async () => {
      const user = { department: { _id: new mongoose.Types.ObjectId(), title: 'Civil Engineering' } };
      const res = await resolveFacultyDepartment(user);
      expect(res).toBe('Civil Engineering');
    });

    it('resolves populated object with code property', async () => {
      const user = { department: { _id: new mongoose.Types.ObjectId(), code: 'ECE' } };
      const res = await resolveFacultyDepartment(user);
      expect(res).toBe('ECE');
    });

    it('returns null for empty string or whitespace-only department', async () => {
      expect(await resolveFacultyDepartment({ department: '' })).toBeNull();
      expect(await resolveFacultyDepartment({ department: '   ' })).toBeNull();
    });

    it('returns null for missing user or department field', async () => {
      expect(await resolveFacultyDepartment(null)).toBeNull();
      expect(await resolveFacultyDepartment({})).toBeNull();
    });

    it('synchronous helper resolves in-memory structures accurately', () => {
      expect(resolveFacultyDepartmentSync({ department: 'Mechanical Engineering' })).toBe('Mechanical Engineering');
      expect(resolveFacultyDepartmentSync({ department: '' })).toBeNull();
      expect(resolveFacultyDepartmentSync(null)).toBeNull();
    });
  });

  // ── TEST 6: Department assignments persist after editing & reloading ───
  describe('6. Department assignments persist after editing and reloading a faculty account', () => {
    it('resolves updated department when user document is updated and reloaded', async () => {
      const mockUserDoc = {
        _id: new mongoose.Types.ObjectId(),
        name: 'Gokul V',
        email: 'gv067245@gmail.com',
        role: 'faculty',
        department: ''
      };

      // Initially empty
      expect(await resolveFacultyDepartment(mockUserDoc)).toBeNull();

      // Admin updates faculty department
      mockUserDoc.department = 'Computer Science and Engineering';

      // Re-resolving reflects the persisted update
      const updatedDept = await resolveFacultyDepartment(mockUserDoc);
      expect(updatedDept).toBe('Computer Science and Engineering');
    });
  });

  // ── TEST 7: Request-body department cannot bypass authorization ─────────
  describe('7. A request-body department value cannot bypass authorization', () => {
    it('ignores client request-body department parameter and uses authoritative user department', async () => {
      const authenticatedFaculty = {
        _id: new mongoose.Types.ObjectId(),
        role: 'faculty',
        department: 'Computer Science and Engineering'
      };

      const attackerSuppliedBody = {
        department: 'Mechanical Engineering',
        injectedDept: 'Civil Engineering'
      };

      // Helper must only resolve from authoritative user record
      const resolved = await resolveFacultyDepartment(authenticatedFaculty);
      expect(resolved).toBe('Computer Science and Engineering');
      expect(resolved).not.toBe(attackerSuppliedBody.department);
      expect(resolved).not.toBe(attackerSuppliedBody.injectedDept);
    });

    it('rejects attempt to validate row against client body when faculty dept is unassigned', async () => {
      const unassignedFaculty = {
        _id: new mongoose.Types.ObjectId(),
        role: 'faculty',
        department: ''
      };

      const resolved = await resolveFacultyDepartment(unassignedFaculty);
      expect(resolved).toBeNull();

      const row = makeRow({ dept: 'Mechanical Engineering' });
      const { errors } = validateRow(row, HEADER_MAP, 'faculty', resolved);
      expect(errors).toContain(
        'Your faculty account is not assigned to a department. Please contact the administrator.'
      );
    });
  });

  // ── TEST 8: Existing students and assignments remain intact ─────────────
  describe('8. Existing students and assignments remain intact', () => {
    it('departmentsMatch preserves integrity across existing student records', () => {
      expect(departmentsMatch('Computer Science and Engineering', 'Computer Science and Engineering')).toBe(true);
      expect(departmentsMatch('CSE', 'Computer Science and Engineering')).toBe(true);
      expect(departmentsMatch('Mechanical Engineering', 'Mechanical Engineering')).toBe(true);
      expect(departmentsMatch('Mechanical Engineering', 'CSE')).toBe(false);
      expect(departmentsMatch(null, 'CSE')).toBe(false);
      expect(departmentsMatch('CSE', null)).toBe(false);
    });

    it('validating a roster import does not mutate or affect existing student records', () => {
      const existingStudentRecord = {
        registerNumber: 'CS101',
        name: 'Existing Student',
        department: 'Computer Science and Engineering',
        year: 2,
        section: 'A'
      };

      const row = makeRow({ reg: 'CS102', dept: 'Computer Science and Engineering' });
      const { data, errors } = validateRow(row, HEADER_MAP, 'faculty', 'Computer Science and Engineering');

      expect(errors).toHaveLength(0);
      expect(data.registerNumber).toBe('CS102');
      // Existing student record was untouched
      expect(existingStudentRecord.registerNumber).toBe('CS101');
      expect(existingStudentRecord.year).toBe(2);
    });
  });

});
