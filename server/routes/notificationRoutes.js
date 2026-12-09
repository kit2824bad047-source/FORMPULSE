const express          = require('express');
const {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} = require('../controllers/notificationController');
const { protect }       = require('../middleware/authMiddleware');
const validateObjectId  = require('../middleware/validateObjectId');

const router = express.Router();

// All notification routes require authentication
router.use(protect);

// GET  /api/notifications                — paginated list
// GET  /api/notifications/unread-count   — lightweight badge count
// PATCH /api/notifications/read-all      — mark all read  ← MUST be before /:id
// PATCH /api/notifications/:id/read      — mark one read
// DELETE /api/notifications/:id          — delete one

router.get('/',             getNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/read-all',   markAllAsRead);

router.patch( '/:id/read', validateObjectId('id'), markAsRead);
router.delete('/:id',       validateObjectId('id'), deleteNotification);

module.exports = router;
