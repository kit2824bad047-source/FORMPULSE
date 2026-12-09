/**
 * validateObjectId — Express middleware that validates :id route params
 * are valid MongoDB ObjectIds before the request reaches the controller.
 *
 * Usage:
 *   router.patch('/:id/read', validateObjectId('id'), markAsRead);
 */
const mongoose = require('mongoose');

const validateObjectId = (...params) => (req, res, next) => {
  const paramNames = params.length ? params : ['id'];
  for (const param of paramNames) {
    const value = req.params[param];
    if (value && !mongoose.Types.ObjectId.isValid(value)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ID: '${value}' is not a valid resource identifier.`,
      });
    }
  }
  next();
};

module.exports = validateObjectId;
