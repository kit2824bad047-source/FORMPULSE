const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// We don't import app directly because server.js calls listen().
// Instead, we create a test app or assume an integration setup.
const express = require('express');
const cookieParser = require('cookie-parser');
const { protect, authorize } = require('../../middleware/authMiddleware');

const app = express();
app.use(cookieParser());
app.use(express.json());

// Mock User Model
const mockUser = {
  _id: new mongoose.Types.ObjectId(),
  name: 'Test Student',
  email: 'student@test.com',
  role: 'student',
};

// Mock User findById
mongoose.Model.findById = (id) => {
  return {
    select: () => {
      if (id === mockUser._id.toString()) return mockUser;
      if (id === 'admin-id') return { ...mockUser, _id: 'admin-id', role: 'admin' };
      if (id === 'faculty-id') return { ...mockUser, _id: 'faculty-id', role: 'faculty' };
      return null;
    }
  };
};

app.get('/api/protected', protect, (req, res) => res.json({ success: true }));
app.get('/api/admin-only', protect, authorize('admin'), (req, res) => res.json({ success: true }));
app.get('/api/faculty-only', protect, authorize('faculty'), (req, res) => res.json({ success: true }));

describe('Security Architecture & Middleware', () => {
  const JWT_SECRET = process.env.JWT_SECRET || 'testsecret';
  
  beforeAll(() => {
    process.env.JWT_SECRET = JWT_SECRET;
  });

  const generateToken = (id) => jwt.sign({ id }, JWT_SECRET, { expiresIn: '1h' });

  it('rejects unauthenticated requests to protected routes', async () => {
    const res = await request(app).get('/api/protected');
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Not authorized/i);
  });

  it('rejects requests with invalid JWT tokens', async () => {
    const res = await request(app)
      .get('/api/protected')
      .set('Cookie', [`token=invalid.token.here`]);
    expect(res.status).toBe(401);
  });

  it('allows authenticated requests with valid JWT', async () => {
    const token = generateToken(mockUser._id.toString());
    const res = await request(app)
      .get('/api/protected')
      .set('Cookie', [`token=${token}`]);
    expect(res.status).toBe(200);
  });

  it('enforces RBAC: student gets 403 on admin routes', async () => {
    const token = generateToken(mockUser._id.toString());
    const res = await request(app)
      .get('/api/admin-only')
      .set('Cookie', [`token=${token}`]);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/You do not have permission/i);
  });

  it('enforces RBAC: student gets 403 on faculty routes', async () => {
    const token = generateToken(mockUser._id.toString());
    const res = await request(app)
      .get('/api/faculty-only')
      .set('Cookie', [`token=${token}`]);
    expect(res.status).toBe(403);
  });

  it('enforces RBAC: admin gets 200 on admin routes', async () => {
    const token = generateToken('admin-id');
    const res = await request(app)
      .get('/api/admin-only')
      .set('Cookie', [`token=${token}`]);
    expect(res.status).toBe(200);
  });
});
