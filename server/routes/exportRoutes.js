const express          = require('express');
const { exportFacultyForm, exportAdmin } = require('../controllers/exportController');
const { protect, authorize }             = require('../middleware/authMiddleware');
const validateObjectId                   = require('../middleware/validateObjectId');

const router = express.Router();

// Faculty: export responses for their own form
router.get(
  '/faculty/:formId',
  protect, authorize('faculty'),
  validateObjectId('formId'),
  exportFacultyForm,
);

// Admin: institution-wide export (requires ?formId=xxx)
// formId comes from query string here, so ObjectId validation is inside the controller
router.get('/admin', protect, authorize('admin'), exportAdmin);

module.exports = router;
