const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../../app');
const User = require('../../models/User');
const Form = require('../../models/Form');

describe('Real Routes Security & Access Control Integration Tests', () => {
  const JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_for_security_suite_12345';
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.ADMIN_INVITE_CODE = 'test_adm_invite_secret';
  process.env.FACULTY_INVITE_CODE = 'test_fac_invite_secret';

  const studentId = new mongoose.Types.ObjectId();
  const facultyAId = new mongoose.Types.ObjectId();
  const facultyBId = new mongoose.Types.ObjectId();
  const formId = new mongoose.Types.ObjectId();

  const studentUser = {
    _id: studentId,
    id: studentId.toString(),
    name: 'Student User',
    email: 'student@example.edu',
    role: 'student',
  };

  const facultyUserA = {
    _id: facultyAId,
    id: facultyAId.toString(),
    name: 'Faculty Alpha',
    email: 'alpha@example.edu',
    role: 'faculty',
    department: 'CS',
  };

  const facultyUserB = {
    _id: facultyBId,
    id: facultyBId.toString(),
    name: 'Faculty Beta',
    email: 'beta@example.edu',
    role: 'faculty',
    department: 'IT',
  };

  const mockForm = {
    _id: formId,
    id: formId.toString(),
    title: 'Semester Feedback Form',
    description: 'Alpha Faculty Form',
    createdBy: facultyAId, // owned by Faculty Alpha
    status: 'draft',
    fields: [],
  };

  const generateToken = (id) => jwt.sign({ id: id.toString() }, JWT_SECRET, { expiresIn: '1h' });

  beforeAll(() => {
    // Mock User.findById for authMiddleware protect
    vi.spyOn(User, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      let targetUser = null;
      if (idStr === studentId.toString()) targetUser = studentUser;
      else if (idStr === facultyAId.toString()) targetUser = facultyUserA;
      else if (idStr === facultyBId.toString()) targetUser = facultyUserB;

      return {
        select: vi.fn().mockResolvedValue(targetUser),
      };
    });

    // Mock Form.findById for formController IDOR checks
    vi.spyOn(Form, 'findById').mockImplementation((id) => {
      const idStr = id ? id.toString() : '';
      if (idStr === formId.toString()) {
        return Promise.resolve(mockForm);
      }
      return Promise.resolve(null);
    });
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  describe('Authentication Enforcement (Real App Routes)', () => {
    it('rejects unauthenticated requests to real /api/forms route with 401', async () => {
      const res = await request(app).get('/api/forms');
      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/Not authorized/i);
    });

    it('rejects unauthenticated requests to /api/sheets/connection with 401', async () => {
      const res = await request(app).get('/api/sheets/connection');
      expect(res.status).toBe(401);
    });
  });

  describe('Role-Based Access Control (RBAC on Real Routes)', () => {
    it('prevents student from accessing faculty-only /api/forms route (403 Forbidden)', async () => {
      const token = generateToken(studentId);
      const res = await request(app)
        .get('/api/forms')
        .set('Cookie', [`token=${token}`]);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/You do not have permission/i);
    });

    it('prevents student from creating forms via POST /api/forms (403 Forbidden)', async () => {
      const token = generateToken(studentId);
      const res = await request(app)
        .post('/api/forms')
        .set('Cookie', [`token=${token}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ title: 'Student Attempted Form' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/You do not have permission/i);
    });

    it('prevents student from accessing Google Sheet faculty endpoints /api/sheets/status (403 Forbidden)', async () => {
      const token = generateToken(studentId);
      const res = await request(app)
        .get('/api/sheets/status')
        .set('Cookie', [`token=${token}`]);

      expect(res.status).toBe(403);
    });

    it('allows faculty user to access /api/sheets/status (200 OK)', async () => {
      const token = generateToken(facultyAId);
      const res = await request(app)
        .get('/api/sheets/status')
        .set('Cookie', [`token=${token}`]);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('configured');
    });
  });

  describe('Object-Level Authorization & IDOR Prevention', () => {
    it('allows faculty owner to view their own form (200 OK)', async () => {
      const token = generateToken(facultyAId);
      const res = await request(app)
        .get(`/api/forms/${formId}`)
        .set('Cookie', [`token=${token}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe(mockForm.title);
    });

    it('blocks Faculty B from viewing Form created by Faculty A (403 Forbidden)', async () => {
      const token = generateToken(facultyBId);
      const res = await request(app)
        .get(`/api/forms/${formId}`)
        .set('Cookie', [`token=${token}`]);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Not authorized to view this form/i);
    });

    it('blocks Faculty B from editing Form created by Faculty A (403 Forbidden)', async () => {
      const token = generateToken(facultyBId);
      const res = await request(app)
        .patch(`/api/forms/${formId}`)
        .set('Cookie', [`token=${token}`])
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ title: 'Malicious Faculty B Edit' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Not authorized to edit this form/i);
    });
  });

  describe('Registration Privilege Escalation Prevention', () => {
    it('rejects faculty registration when facultyInviteCode is missing (400)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          name: 'Fake Faculty',
          email: 'fakefaculty@example.com',
          password: 'Password123!',
          role: 'faculty',
          department: 'CSE',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Faculty registration requires an invite code/i);
    });

    it('rejects faculty registration when facultyInviteCode is incorrect (403)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          name: 'Fake Faculty',
          email: 'fakefaculty@example.com',
          password: 'Password123!',
          role: 'faculty',
          department: 'CSE',
          facultyInviteCode: 'wrong_faculty_code',
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Invalid faculty invite code/i);
    });

    it('rejects admin registration when adminInviteCode is missing (400)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          name: 'Fake Admin',
          email: 'fakeadmin@example.com',
          password: 'Password123!',
          role: 'admin',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Admin registration requires an invite code/i);
    });

    it('rejects registration when password is shorter than 8 characters (400)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          name: 'Short Pass User',
          email: 'shortpass@example.com',
          password: '123456', // only 6 chars
          role: 'student',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Password must be at least 8 characters/i);
    });
  });

  describe('CSRF Protection on State-Changing Requests', () => {
    it('rejects mutating request with an unauthorized Origin header (403 Forbidden)', async () => {
      const token = generateToken(facultyAId);
      const res = await request(app)
        .post('/api/forms')
        .set('Cookie', [`token=${token}`])
        .set('Origin', 'https://malicious-attacker-site.com')
        .send({ title: 'Cross Site Form' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/(CORS|CSRF)/i);
    });
  });
});
