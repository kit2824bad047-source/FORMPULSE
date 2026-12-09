const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');

const errorHandler = require('./middleware/errorHandler');
const { authLimiter, generalLimiter } = require('./middleware/rateLimiter');
const { sanitizeRequest, hppMiddleware } = require('./middleware/securitySanitize');
const csrfProtection = require('./middleware/csrfProtection');

// Route files
const auth = require('./routes/authRoutes');
const admin = require('./routes/adminRoutes');
const forms = require('./routes/formRoutes');
const assignments = require('./routes/assignmentRoutes');
const submissions = require('./routes/submissionRoutes');
const notifications = require('./routes/notificationRoutes');
const exports_ = require('./routes/exportRoutes');
const analytics = require('./routes/analyticsRoutes');
const sheets = require('./routes/sheetRoutes');
const roster = require('./routes/rosterRoutes');

const app = express();

// ─── Security headers (helmet) ────────────────────────────────────────────────
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map(o => o.trim());

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", ...allowedOrigins],
        frameAncestors: ["'self'"],
      },
    },
    frameguard: { action: 'sameorigin' },
  })
);

// ─── CORS ─────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (Postman, curl, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      const corsErr = new Error(`CORS: origin '${origin}' is not allowed.`);
      corsErr.statusCode = 403;
      callback(corsErr);
    },
    credentials: true,
  })
);

// ─── Body parsing & Security Middleware ─────────────────────────────────────────
app.use(express.json({ limit: '100kb' })); // reject oversized payloads
app.use(cookieParser());

// ─── Data Sanitization & Parameter Pollution ───────────────────────────────────
// express-mongo-sanitize & xss-clean adapted for Express 5 in-place mutation
app.use(sanitizeRequest);
app.use(hppMiddleware);

// ─── CSRF Protection ──────────────────────────────────────────────────────────
app.use(csrfProtection);

// ─── General rate limiter (all /api routes) ───────────────────────────────────
app.use('/api', generalLimiter);

// ─── Routes ──────────────────────────────────────────────────────────────────

// Public health check — no auth, no rate limit
app.get('/api/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = dbState === 1 ? 'connected' : 'disconnected';
  res.json({
    success: true,
    status: 'healthy',
    database: dbStatus,
    environment: process.env.NODE_ENV || 'development'
  });
});

// Auth routes get the tighter per-IP limiter
app.use('/api/auth', authLimiter, auth);

// All other API routes
app.use('/api/admin', admin);
app.use('/api/forms', forms);
app.use('/api/assignments', assignments);
app.use('/api/submissions', submissions);
app.use('/api/notifications', notifications);
app.use('/api/export', exports_);
app.use('/api/analytics', analytics);
app.use('/api/sheets', sheets);
app.use('/api/roster', roster);
app.use('/api/faculty/google-sheet', sheets);

// Friendly root response
app.get('/', (req, res) => res.send('SUBMIVANTA API is running.'));

// ─── Global error handler (must be last middleware) ───────────────────────────
app.use(errorHandler);

module.exports = app;
