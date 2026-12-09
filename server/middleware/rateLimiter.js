/**
 * rateLimiter.js — Express rate-limit configurations for SUBMIVANTA.
 *
 * Limits are intentionally conservative for auth endpoints to mitigate
 * brute-force attacks.  All other API endpoints use the general limiter.
 *
 * Values can be overridden via environment variables.
 */

const rateLimit = require('express-rate-limit');

// ── Helpers ───────────────────────────────────────────────────────────────────

const env = (key, fallback) => parseInt(process.env[key], 10) || fallback;

/** Standard error shape used everywhere else in the app */
const handler = (req, res) =>
  res.status(429).json({
    success: false,
    message: 'Too many requests — please wait and try again.',
  });

// ── Auth limiter (login / register) ──────────────────────────────────────────
// 20 attempts per 15 minutes per IP — tight because these hit bcrypt
exports.authLimiter = rateLimit({
  windowMs:        env('RATE_LIMIT_AUTH_WINDOW_MS',   15 * 60 * 1000), // 15 min
  max:             env('RATE_LIMIT_AUTH_MAX',         20),
  standardHeaders: true,   // Return rate-limit info in RateLimit-* headers
  legacyHeaders:   false,
  handler,
  skipSuccessfulRequests: false,
});

// ── General API limiter ───────────────────────────────────────────────────────
// 200 requests per minute per IP — covers normal dashboard usage
exports.generalLimiter = rateLimit({
  windowMs:        env('RATE_LIMIT_GENERAL_WINDOW_MS', 60 * 1000), // 1 min
  max:             env('RATE_LIMIT_GENERAL_MAX',       200),
  standardHeaders: true,
  legacyHeaders:   false,
  handler,
  skip: (req) =>
    // Always allow health checks from monitoring tools
    req.path === '/api/health',
});

// ── Action API limiter (expensive actions like emails/imports) ───────────────
// 10 requests per minute per IP
exports.actionLimiter = rateLimit({
  windowMs:        env('RATE_LIMIT_ACTION_WINDOW_MS', 60 * 1000), // 1 min
  max:             env('RATE_LIMIT_ACTION_MAX',       10),
  standardHeaders: true,
  legacyHeaders:   false,
  handler,
});

