const express = require('express');
const {
  getDashboardStats,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  createUser
} = require('../controllers/adminController');
const {
  getSettings,
  updateSettings,
  getChannelStatus,
  testSend,
  getDeliveryLog,
  retryLog
} = require('../controllers/reminderSettingsController');

const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Apply protect and authorize('admin') to all routes in this file
router.use(protect);
router.use(authorize('admin'));

router.get('/dashboard-stats', getDashboardStats);
router.get('/users', getUsers);
router.post('/users', createUser);
router.get('/users/:id', getUserById);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

// Reminder settings (admin only)
router.get('/reminder-settings',  getSettings);
router.put('/reminder-settings',  updateSettings);

// Channels & Logs
router.get('/reminders/channels/status', getChannelStatus);
router.post('/reminders/test-send', testSend);
router.get('/reminders/log', getDeliveryLog);
router.post('/reminders/log/:id/retry', retryLog);

module.exports = router;
