'use strict';

const Notification = require('../models/Notification');

// @desc    Get user's notifications with pagination
// @route   GET /api/notifications?page=1&limit=20&unreadOnly=false
// @access  Private (any authenticated role)
exports.getNotifications = async (req, res) => {
  try {
    const page       = Math.max(1,   parseInt(req.query.page,  10) || 1);
    const limit      = Math.min(100, parseInt(req.query.limit, 10) || 20);
    const skip       = (page - 1) * limit;
    const unreadOnly = req.query.unreadOnly === 'true';

    // Every query is scoped to the requesting user — recipients can only see
    // their own notifications regardless of role.
    const baseQuery = { recipient: req.user.id };
    if (unreadOnly) baseQuery.read = false;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(baseQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(baseQuery),
      // Always count ALL unread (not just the current page), even when unreadOnly=true,
      // so the badge count is always accurate regardless of pagination position.
      Notification.countDocuments({ recipient: req.user.id, read: false }),
    ]);

    res.status(200).json({
      success: true,
      count:   notifications.length,
      total,
      unreadCount,
      pagination: {
        page,
        limit,
        pages:       Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
      data: notifications,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get unread notification count only (lightweight — used for badge)
// @route   GET /api/notifications/unread-count
// @access  Private
exports.getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      recipient: req.user.id,
      read:      false,
    });
    res.status(200).json({ success: true, count });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark a single notification as read (must belong to req.user)
// @route   PATCH /api/notifications/:id/read
// @access  Private
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      // Recipient check ensures a user can never mark another user's notification read
      { _id: req.params.id, recipient: req.user.id },
      { $set: { read: true } },
      { returnDocument: 'after' },
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.status(200).json({ success: true, data: notification });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark all of the requesting user's unread notifications as read
// @route   PATCH /api/notifications/read-all
// @access  Private
exports.markAllAsRead = async (req, res) => {
  try {
    // recipient filter ensures users can only mass-read their own notifications
    const result = await Notification.updateMany(
      { recipient: req.user.id, read: false },
      { $set: { read: true } },
    );

    res.status(200).json({
      success:       true,
      message:       'All notifications marked as read',
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a single notification (must belong to req.user)
// @route   DELETE /api/notifications/:id
// @access  Private
exports.deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id:       req.params.id,
      recipient: req.user.id,  // ownership check — users can only delete their own
    });

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.status(200).json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
