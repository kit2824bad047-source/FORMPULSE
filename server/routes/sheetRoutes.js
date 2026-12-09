const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getStatus,
  validateUrl,
  getHeaders,
  getActiveConnection,
  connectSheet,
  changeSheet,
  getTrackingData,
  getStudentDetail,
  getFieldAnalysis,
  updateAdvancedSettings,
  disconnectSheet,
  saveSheetConfig,
  getConnections,
  getSummary,
  getConnectionById,
  getConnectionTrackers,
  syncActiveSheetHandler,
  syncConnectionById,
  sendIndividualManualReminder,
  sendBulkManualReminders,
} = require('../controllers/sheetController');

// All sheet routes are restricted to faculty
router.use(protect);
router.use(authorize('faculty'));

router.get('/status', getStatus);
router.post('/validate', validateUrl);
router.post('/headers', getHeaders);
router.get('/connection', getActiveConnection);
router.post('/connect', connectSheet);
router.post('/change', changeSheet);
router.get('/tracking', getTrackingData);
router.get('/students/:id', getStudentDetail);
router.get('/field-analysis', getFieldAnalysis);
router.patch('/advanced-settings', updateAdvancedSettings);
router.post('/disconnect', disconnectSheet);
router.post('/save', saveSheetConfig);
router.get('/', getConnections);
router.get('/summary', getSummary);
router.get('/:id', getConnectionById);
router.get('/:id/trackers', getConnectionTrackers);
router.post('/sync', syncActiveSheetHandler);
router.post('/:id/sync', syncConnectionById);
router.post('/:id/reminders/manual/:identifier', sendIndividualManualReminder);
router.post('/:id/reminders/manual', sendBulkManualReminders);

module.exports = router;
