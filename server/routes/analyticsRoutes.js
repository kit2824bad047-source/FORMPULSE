const express = require('express');
const { getFacultyFormAnalytics, getAdminAnalytics } = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Faculty: analytics for one form
router.get('/faculty/:formId', protect, authorize('faculty'), getFacultyFormAnalytics);

// Admin: institution-wide analytics
router.get('/admin', protect, authorize('admin'), getAdminAnalytics);

module.exports = router;
