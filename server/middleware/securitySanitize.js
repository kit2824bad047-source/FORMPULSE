const mongoSanitize = require('express-mongo-sanitize');
const { clean: xssClean } = require('xss-clean/lib/xss');
const hpp = require('hpp');

/**
 * Express 5 compatible sanitization middleware:
 * - Express 5 defines req.query with a getter only, so direct assignment (req.query = ...) throws.
 * - This middleware performs in-place NoSQL sanitization and XSS stripping on req.body, req.params, and req.query.
 * - Uses express-mongo-sanitize, xss-clean, and hpp.
 */
function sanitizeRequest(req, res, next) {
  // 1. Sanitize Body
  if (req.body && typeof req.body === 'object') {
    req.body = xssClean(req.body);
    mongoSanitize.sanitize(req.body);
  }

  // 2. Sanitize Params
  if (req.params && typeof req.params === 'object') {
    req.params = xssClean(req.params);
    mongoSanitize.sanitize(req.params);
  }

  // 3. Sanitize Query (in-place modification for Express 5 compatibility)
  if (req.query && typeof req.query === 'object') {
    mongoSanitize.sanitize(req.query);
    for (const key of Object.keys(req.query)) {
      if (typeof req.query[key] === 'string' || (typeof req.query[key] === 'object' && req.query[key] !== null)) {
        req.query[key] = xssClean(req.query[key]);
      }
    }
  }

  next();
}

module.exports = {
  sanitizeRequest,
  hppMiddleware: hpp(),
};
