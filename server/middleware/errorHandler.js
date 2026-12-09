/**
 * errorHandler.js — Global Express error-handling middleware.
 *
 * Catches:
 *  - Mongoose CastError (invalid ObjectId)         → 400
 *  - Mongoose ValidationError                       → 400
 *  - Mongoose duplicate key error (code 11000)      → 409
 *  - JsonWebTokenError / TokenExpiredError          → 401
 *  - Everything else                                → 500
 *
 * Secrets and stack traces are never sent to the client.
 * Mount AFTER all routes in server.js:
 *   app.use(require('./middleware/errorHandler'));
 */

const errorHandler = (err, req, res, next) => {
  // Prevent double-response if headers were already sent (e.g. streaming export)
  if (res.headersSent) return next(err);

  let statusCode = err.statusCode || 500;
  let message    = err.message    || 'Internal Server Error';

  // ── CORS: untrusted origin ───────────────────────────────────────────────
  if (err.message && err.message.startsWith('CORS:')) {
    statusCode = 403;
  }
  if (err.name === 'CastError') {
    statusCode = 400;
    message    = `Invalid ID format: ${err.value}`;
  }

  // ── Mongoose: schema validation error ────────────────────────────────────
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message    = Object.values(err.errors).map(e => e.message).join('. ');
  }

  // ── Mongoose: duplicate key ───────────────────────────────────────────────
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message    = `A record with that ${field} already exists.`;
  }

  // ── JWT errors ────────────────────────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message    = 'Invalid token — please log in again.';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message    = 'Session expired — please log in again.';
  }

  // Never log full error in production (may contain sensitive data)
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[errorHandler] ${err.name || 'Error'}: ${err.message}`);
  }

  res.status(statusCode).json({ success: false, code: err.code || 'SERVER_ERROR', message });
};

module.exports = errorHandler;
