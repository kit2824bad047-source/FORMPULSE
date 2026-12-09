const express          = require('express');
const {
  saveSubmission,
  getStudentSubmission,
  getFacultyFormOverview,
  getFacultyFormResponses,
  reviewSubmission,
} = require('../controllers/submissionController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validateObjectId       = require('../middleware/validateObjectId');

const router = express.Router();

// ── Student Routes ────────────────────────────────────────────────────────────
router.post(
  '/student',
  protect, authorize('student'),
  saveSubmission
);
router.get(
  '/student/:assignmentId',
  protect, authorize('student'),
  validateObjectId('assignmentId'),
  getStudentSubmission
);

// ── Faculty Routes ────────────────────────────────────────────────────────────
router.get(
  '/faculty/:formId/overview',
  protect, authorize('faculty'),
  validateObjectId('formId'),
  getFacultyFormOverview
);
router.get(
  '/faculty/:formId',
  protect, authorize('faculty'),
  validateObjectId('formId'),
  getFacultyFormResponses
);
router.post(
  '/faculty/:id/review',
  protect, authorize('faculty'),
  validateObjectId('id'),
  reviewSubmission
);

module.exports = router;
