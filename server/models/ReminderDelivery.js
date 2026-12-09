/**
 * ReminderDelivery — persistent, per-milestone delivery record.
 *
 * ── Purpose ──────────────────────────────────────────────────────────────────
 *  One document per (assignment × milestoneType × milestoneKey) triple.
 *  The unique compound index on those three fields is the single source of
 *  truth for "has this reminder been attempted?".
 *
 *  The scheduler atomically upserts a document into this collection before
 *  touching the email provider.  Only the writer that wins the upsert race
 *  (MongoDB returns upserted: 1 / matchedCount: 0) is allowed to send the
 *  email.  Every other concurrent worker sees matchedCount: 1 and skips.
 *  This replaces the previous in-memory _isRunning flag as the concurrency
 *  guard and replaces the Notification.link hack as the dedup check.
 *
 * ── Schema fields ────────────────────────────────────────────────────────────
 *  assignment      ObjectId → Assignment (required)
 *  student         ObjectId → User      (required — denormalised for fast queries)
 *  milestoneType   'deadline_reminder' | 'overdue'
 *  milestoneKey    'h48' | 'h24' | 'd1' | 'd3' (threshold identifier)
 *  scheduledFor    Date — the wall-clock moment the reminder should have fired
 *
 *  status          'pending'  — claimed but email not yet attempted
 *                  'sending'  — email call in progress
 *                  'sent'     — provider accepted the message
 *                  'failed'   — last attempt was rejected or threw
 *                  'skipped'  — student submitted before email was sent
 *
 *  attempts        Number of send attempts made
 *  lastAttemptAt   Timestamp of the most recent attempt
 *  sentAt          Timestamp when status transitioned to 'sent'
 *  providerMsgId   Message-ID returned by the SMTP provider on success
 *  lastError       Error message from the most recent failed attempt
 *
 * ── Indexes ──────────────────────────────────────────────────────────────────
 *  UNIQUE  { assignment, milestoneType, milestoneKey }
 *    → Enforces exactly-once creation at the DB layer.  The scheduler does
 *      a findOneAndUpdate({ upsert: true }) against these fields; the
 *      unique index guarantees only one writer succeeds.
 *
 *  { status, scheduledFor }
 *    → Fast scan for 'pending' / 'failed' documents needing processing.
 *
 *  { student, milestoneType }
 *    → Admin queries: "show all reminders for student X".
 *
 * ── Retry rules (enforced by the scheduler, not here) ───────────────────────
 *  • Only documents in status 'failed' with attempts < MAX_RETRIES are retried.
 *  • 'sent' documents are never retried.
 *  • 'skipped' documents are never retried.
 *  • A 'sending' document left stale (lastAttemptAt > STALE_THRESHOLD) can be
 *    reclaimed by setting status back to 'failed' — this handles crashes
 *    mid-send.
 *
 * ── TTL ──────────────────────────────────────────────────────────────────────
 *  Documents expire 90 days after scheduledFor to keep the collection small.
 *  The TTL index uses scheduledFor, not createdAt, so old records for past
 *  assignments are cleaned up promptly.
 */

'use strict';

const mongoose = require('mongoose');

const MILESTONE_TYPES = [
  'deadline_reminder',
  'overdue',
  'initial',
  'initial_reminder',
  'INITIAL',
  'BEFORE_24H',
  'BEFORE_1H',
  'OVERDUE_24H',
];
const STATUSES        = ['pending', 'sending', 'sent', 'failed', 'skipped'];

const reminderDeliverySchema = new mongoose.Schema(
  {
    // ── Identity (the unique key) ─────────────────────────────────────────────
    assignment: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Assignment',
      required: true,
    },
    student: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },
    milestoneType: {
      type:     String,
      enum:     MILESTONE_TYPES,
      required: true,
    },
    /**
     * milestoneKey encodes the threshold or milestone value.
     * Examples: 'INITIAL', 'BEFORE_24H', 'BEFORE_1H', 'OVERDUE_24H', 'h24', 'h1', 'd1'.
     */
    milestoneKey: {
      type:      String,
      required:  true,
      maxlength: 30,
    },

    // ── Timing ────────────────────────────────────────────────────────────────
    /**
     * The moment this reminder was supposed to fire.
     * Used for TTL expiry and human-readable logs.
     */
    scheduledFor: {
      type:     Date,
      required: true,
    },

    // ── Delivery state ────────────────────────────────────────────────────────
    status: {
      type:    String,
      enum:    STATUSES,
      default: 'pending',
    },
    attempts: {
      type:    Number,
      default: 0,
      min:     0,
    },
    lastAttemptAt: {
      type:    Date,
      default: null,
    },
    sentAt: {
      type:    Date,
      default: null,
    },
    /** Message-ID returned by the SMTP provider on success. */
    providerMsgId: {
      type:    String,
      default: null,
    },
    /** Last error message — never includes secrets or full SMTP debug output. */
    lastError: {
      type:      String,
      default:   null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,  // createdAt, updatedAt managed by Mongoose
    collection:  'reminderdeliveries',
  },
);

// ── Indexes ───────────────────────────────────────────────────────────────────

/**
 * PRIMARY — enforces exactly-one-delivery-record per milestone.
 * The scheduler does:
 *   findOneAndUpdate(
 *     { assignment, milestoneType, milestoneKey },
 *     { $setOnInsert: { ... } },
 *     { upsert: true, new: false }
 *   )
 * MongoDB's unique index ensures only one concurrent writer succeeds with
 * upserted:1.  All others see matchedCount:1 and must not send.
 */
reminderDeliverySchema.index(
  { assignment: 1, milestoneType: 1, milestoneKey: 1 },
  { unique: true, name: 'unique_milestone' },
);

/** Scan for work to do: pending or failed documents ordered by scheduled time. */
reminderDeliverySchema.index(
  { status: 1, scheduledFor: 1 },
  { name: 'status_scheduled' },
);

/** Per-student history queries. */
reminderDeliverySchema.index(
  { student: 1, milestoneType: 1 },
  { name: 'student_milestone' },
);

/**
 * TTL — automatically delete documents 90 days after scheduledFor.
 * Keeps the collection small without manual cleanup jobs.
 */
reminderDeliverySchema.index(
  { scheduledFor: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60, name: 'ttl_scheduled' },
);

// ── Exports ───────────────────────────────────────────────────────────────────

const ReminderDelivery = mongoose.models.ReminderDelivery || mongoose.model('ReminderDelivery', reminderDeliverySchema);

module.exports               = ReminderDelivery;
module.exports.MILESTONE_TYPES = MILESTONE_TYPES;
module.exports.STATUSES        = STATUSES;
