const express = require('express');
const {
  assignForm,
  getFacultyAssignments,
  getStudentAssignments,
  getStudentsForAssignment,
} = require('../controllers/assignmentController');
const {
  getAssignmentReminderToggle,
  toggleAssignmentReminder,
} = require('../controllers/reminderSettingsController');
const {
  getFormCompletion,
  remindPending,
  exportPending
} = require('../controllers/completionController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { actionLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// Student-facing routes
router.get('/student', protect, authorize('student'), getStudentAssignments);

// Faculty-facing routes
router.post('/',       protect, authorize('faculty'), assignForm);
router.get('/faculty', protect, authorize('faculty'), getFacultyAssignments);
router.get('/students',protect, authorize('faculty'), getStudentsForAssignment);

// Per-assignment reminder toggle (faculty only)
router.get( '/:id/reminder-toggle',   protect, authorize('faculty'), getAssignmentReminderToggle);
router.patch('/:id/reminder-toggle',  protect, authorize('faculty'), toggleAssignmentReminder);

// Completion Tracking (faculty/admin)
router.get('/form/:formId/completion', protect, authorize('admin', 'faculty'), getFormCompletion);
router.post('/form/:formId/remind-pending', protect, authorize('faculty'), actionLimiter, remindPending);
router.get('/form/:formId/pending/export', protect, authorize('admin', 'faculty'), exportPending);

module.exports = router;
