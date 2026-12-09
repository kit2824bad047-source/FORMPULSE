/**
 * createNotification — shared helper for creating in-app notifications.
 *
 * ── Duplicate-prevention rules ───────────────────────────────────────────────
 *
 * Reminder types ('deadline_reminder', 'overdue', 'pending_reviews'):
 *   • Authoritative gate is ReminderDelivery (atomic DB claim in reminderJob).
 *   • Callers MUST pass skipDupeCheck:true; createNotification does no further
 *     check.  This avoids a second DB round-trip after the claim already won.
 *
 * Event-driven types (all others):
 *   • Each real event (submit, verify, correction, assign…) should create a
 *     new notification even if the same type occurred before on the same
 *     assignment (e.g. faculty can request correction twice across two rounds).
 *   • A SHORT dedup window (60 seconds, default) prevents double notifications
 *     caused by network retries, accidental double-clicks, or duplicate HTTP
 *     requests landing within the same second.
 *   • After 60 seconds the same event type on the same assignment is allowed
 *     to create a new notification.
 *
 * @param {Object}  opts
 * @param {string|ObjectId} opts.recipient         User._id of the recipient
 * @param {string|ObjectId} [opts.sender]          User._id of the sender (null = system)
 * @param {string}          opts.title             Short notification title (≤ 200 chars)
 * @param {string}          opts.message           Full message body (≤ 1000 chars)
 * @param {string}          opts.type              One of NOTIFICATION_TYPES
 * @param {string}          [opts.link]            Deep-link path or URL
 * @param {string|ObjectId} [opts.relatedAssignment]
 * @param {string|ObjectId} [opts.relatedForm]
 * @param {string|ObjectId} [opts.relatedSubmission]
 * @param {boolean}         [opts.skipDupeCheck]   Skip all dedup (use for reminders
 *                                                 where ReminderDelivery is the gate)
 * @param {number}          [opts.eventDupeWindowMs] Override the 60 s event dedup window
 * @returns {Promise<import('../models/Notification')|null>}
 *   Returns the saved document, or null when a duplicate was detected.
 *   Never throws for duplicate prevention — only throws on validation errors or
 *   DB connectivity failures.
 */

'use strict';

const Notification = require('../models/Notification');

// Reminder types use ReminderDelivery as the dedup gate.
// This set is used to select the right dedup strategy below.
const REMINDER_TYPES = new Set(['deadline_reminder', 'overdue', 'pending_reviews']);

// Default short window (ms) within which duplicate event notifications are suppressed.
// Prevents double-sends from network retries; allows the same event type to repeat
// legitimately after this window.
const DEFAULT_EVENT_DUPE_WINDOW_MS = 60 * 1000; // 60 seconds

async function createNotification(opts) {
  const {
    recipient,
    sender                = null,
    title,
    message,
    type,
    link                  = '',
    relatedAssignment     = null,
    relatedForm           = null,
    relatedSubmission     = null,
    skipDupeCheck         = false,
    eventDupeWindowMs     = DEFAULT_EVENT_DUPE_WINDOW_MS,
  } = opts;

  // ── Required field check ────────────────────────────────────────────────────
  if (!recipient) throw new Error('createNotification: recipient is required');
  if (!title)     throw new Error('createNotification: title is required');
  if (!message)   throw new Error('createNotification: message is required');
  if (!type)      throw new Error('createNotification: type is required');

  // ── Duplicate prevention ────────────────────────────────────────────────────

  if (!skipDupeCheck) {
    if (REMINDER_TYPES.has(type)) {
      // Reminder callers SHOULD pass skipDupeCheck:true. If they don't, fall back
      // to a 23-hour window to avoid obvious duplicates, but log a warning.
      console.warn(
        `[createNotification] Reminder type '${type}' called without skipDupeCheck:true. ` +
        'Pass skipDupeCheck:true and let ReminderDelivery be the gate.',
      );
      const query = { recipient, type };
      if (relatedAssignment) query.relatedAssignment = relatedAssignment;
      query.createdAt = { $gte: new Date(Date.now() - 23 * 60 * 60 * 1000) };
      const existing = await Notification.findOne(query).select('_id').lean();
      if (existing) return null;
    } else {
      // Event-driven type: suppress only within the short dedup window.
      // This allows the same event type to recur legitimately (e.g. two
      // correction rounds on the same assignment) while blocking accidental
      // duplicate HTTP requests.
      const query = {
        recipient,
        type,
        createdAt: { $gte: new Date(Date.now() - eventDupeWindowMs) },
      };
      if (relatedAssignment) query.relatedAssignment = relatedAssignment;
      // Also match on relatedSubmission when present, so correction_requested
      // events for different submissions on the same assignment are independent.
      if (relatedSubmission) query.relatedSubmission = relatedSubmission;

      const existing = await Notification.findOne(query).select('_id').lean();
      if (existing) return null;
    }
  }

  // ── Create ──────────────────────────────────────────────────────────────────
  const notification = await Notification.create({
    recipient,
    sender,
    title,
    message,
    type,
    link,
    relatedAssignment,
    relatedForm,
    relatedSubmission,
  });

  return notification;
}

module.exports = createNotification;
