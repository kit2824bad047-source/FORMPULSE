import { apiCall } from './api';

/**
 * Fetch paginated notifications for the current user.
 * @param {Object} opts
 * @param {number}  [opts.page=1]
 * @param {number}  [opts.limit=20]
 * @param {boolean} [opts.unreadOnly=false]
 */
export const getNotifications = ({ page = 1, limit = 20, unreadOnly = false } = {}) =>
  apiCall(`/api/notifications?page=${page}&limit=${limit}&unreadOnly=${unreadOnly}`);

/** Lightweight unread count — used by the bell badge. */
export const getUnreadCount = () =>
  apiCall('/api/notifications/unread-count');

/** Mark a single notification as read. */
export const markNotificationAsRead = (id) =>
  apiCall(`/api/notifications/${id}/read`, { method: 'PATCH' });

/** Mark every unread notification as read. */
export const markAllNotificationsAsRead = () =>
  apiCall('/api/notifications/read-all', { method: 'PATCH' });

/** Delete a notification. */
export const deleteNotification = (id) =>
  apiCall(`/api/notifications/${id}`, { method: 'DELETE' });

// ── Admin reminder-settings ───────────────────────────────────────────────────

export const getReminderSettings = () =>
  apiCall('/api/admin/reminder-settings');

export const updateReminderSettings = (data) =>
  apiCall('/api/admin/reminder-settings', {
    method: 'PUT',
    body:   JSON.stringify(data),
  });

// ── Per-assignment reminder toggle (faculty) ──────────────────────────────────

export const getAssignmentReminderToggle = (assignmentId) =>
  apiCall(`/api/assignments/${assignmentId}/reminder-toggle`);

export const toggleAssignmentReminder = (assignmentId, enabled) =>
  apiCall(`/api/assignments/${assignmentId}/reminder-toggle`, {
    method: 'PATCH',
    body:   JSON.stringify({ remindersEnabled: enabled }),
  });
