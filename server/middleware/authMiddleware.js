const jwt  = require('jsonwebtoken');
const User = require('../models/User');

/**
 * protect — verify JWT from HttpOnly cookie and attach the full user document
 * to req.user.  Returns 401 for any failure so callers never see a null user.
 *
 * Security notes:
 *  - Token is read ONLY from the HttpOnly cookie (not Authorization header),
 *    so it is never accessible to client-side JavaScript.
 *  - We re-fetch the user from the DB on every request so that deleted or
 *    demoted accounts are rejected immediately without waiting for token expiry.
 */
exports.protect = async (req, res, next) => {
  const token = req.cookies?.token;

  if (!token || token === 'none') {
    return res.status(401).json({
      success: false,
      message: 'Not authorized — please log in.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Re-fetch from DB so that deleted/disabled accounts are rejected immediately
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      // Token was valid but the account no longer exists
      return res.status(401).json({
        success: false,
        message: 'Account not found — please log in again.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    // JsonWebTokenError, TokenExpiredError, etc.
    return res.status(401).json({
      success: false,
      message: 'Not authorized — invalid or expired session.',
    });
  }
};

/**
 * authorize — restrict a route to one or more roles.
 * Must be called AFTER protect so req.user is already populated.
 */
exports.authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'You do not have permission to perform this action.',
    });
  }
  next();
};
