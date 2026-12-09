/**
 * reminderJob.js — Deadline and overdue reminder scheduler for SUBMIVANTA.
 *
 * ── How duplicate prevention works ──────────────────────────────────────────
 *  Every reminder milestone is backed by exactly one ReminderDelivery document
 *  (unique compound index on assignment + milestoneType + milestoneKey).
 *
 *  Before touching the email provider the scheduler does ONE atomic operation:
 *
 *    ReminderDelivery.findOneAndUpdate(
 *      { assignment, milestoneType, milestoneKey },          // filter
 *      { $setOnInsert: { status:'pending', attempts:0, … } },// only on new doc
 *      { upsert: true, new: false, rawResult: true }
 *    )
 *
 *  MongoDB enforces uniqueness at the storage engine level.  Exactly one
 *  concurrent writer gets { upserted: <id> } (created the document) — all
 *  others get { matchedCount: 1 } (document already existed).  Only the
 *  winner sends the email.  This works across:
 *    • Multiple cron ticks for the same process
 *    • Multiple Node processes on different machines
 *    • Any race between concurrent runReminders() invocations
 *
 *  After claiming the document the winner immediately transitions it to
 *  'sending', sends the email, then writes 'sent' or 'failed'.  The in-memory
 *  _isRunning flag is kept as a cheap single-process guard to reduce DB load,
 *  but correctness does not depend on it.
 *
 * ── Status lifecycle ─────────────────────────────────────────────────────────
 *
 *   (new) ──[claim]──► pending ──[start send]──► sending ──[SMTP ok]──► sent ✓
 *                                                        └─[SMTP fail]──► failed
 *   failed ──[retry, attempts < MAX_RETRIES]──► sending …
 *   failed ──[attempts ≥ MAX_RETRIES]──► stays failed, no more retries
 *   any    ──[student submitted]──► skipped (set by processDeadlineReminder /
 *                                            processOverdueReminder before claim)
 *
 *  A 'sending' document older than STALE_SENDING_MS is treated as a crashed
 *  worker and is eligible for a retry on the next run.
 *
 * ── Settings priority (highest → lowest) ────────────────────────────────────
 *  1. MongoDB ReminderSettings  (admin UI, takes effect on next cron tick)
 *  2. Environment variables     (deployment-time fallbacks)
 *  3. Hard-coded safe defaults
 *
 * ── Eligible assignment statuses ────────────────────────────────────────────
 *  'Not Started', 'Correction Required'
 *  Submitted / Resubmitted / Verified → excluded at query level
 *
 * ── Catch-up behaviour ───────────────────────────────────────────────────────
 *  The query windows span backwards as well as forwards.  Milestones that
 *  should have fired while the server was offline are sent on the next run,
 *  subject to the dedup check (so they fire exactly once even if the server
 *  restarts multiple times in quick succession).
 *
 * ── Environment variables ────────────────────────────────────────────────────
 *  REMINDER_CRON_SCHEDULE   node-cron expression (default: '0 * * * *')
 *  REMINDER_HOURS_BEFORE    Fallback hour thresholds (default: '48,24')
 *  REMINDER_OVERDUE_DAYS    Fallback overdue thresholds (default: '1,3')
 *  REMINDER_DISABLE         'true' → scheduler never starts
 *  REMINDER_BATCH_SIZE      Assignments per cursor page (default: 200)
 *  REMINDER_MAX_RETRIES     Max failed-send retries per milestone (default: 3)
 *  REMINDER_STALE_SENDING_MS ms before a 'sending' doc is treated as stale
 *                           (default: 300000 = 5 min)
 *  CLIENT_URL               Base URL for dashboard links
 *  TZ                       IANA timezone for the cron expression
 */

'use strict';

const cron              = require('node-cron');
const mongoose          = require('mongoose');
const Assignment        = require('../models/Assignment');
const Notification      = require('../models/Notification');
const ReminderDelivery  = require('../models/ReminderDelivery');
const ReminderSettings  = require('../models/ReminderSettings');
const createNotification = require('../utils/createNotification');
const ChannelDelivery   = require('../models/ChannelDelivery');
const EscalationDelivery = require('../models/EscalationDelivery');
const Form              = require('../models/Form');
const User              = require('../models/User');
const { sendViaChannels } = require('../services/channels');
// Keep reference to the module object (not destructured) so the email function
// can be patched in tests without breaking the live reference.
const emailService = require('../services/emailService');

// ── Process-level constants ───────────────────────────────────────────────────

const CRON_SCHEDULE      = process.env.REMINDER_CRON_SCHEDULE   || '*/15 * * * *';
const DISABLE_REMINDERS  = process.env.REMINDER_DISABLE         === 'true';
const CLIENT_URL         = process.env.CLIENT_URL                || 'http://localhost:5173';
const STUDENT_DASHBOARD  = `${CLIENT_URL}/student`;
const BATCH_SIZE         = Math.max(1,  parseInt(process.env.REMINDER_BATCH_SIZE      || '200', 10));
const MAX_RETRIES        = Math.max(0,  parseInt(process.env.REMINDER_MAX_RETRIES     || '3',   10));
const STALE_SENDING_MS   = Math.max(60_000, parseInt(process.env.REMINDER_STALE_SENDING_MS || '300000', 10));

// Env-var fallback intervals (only used when DB has no settings document yet)
const ENV_HOURS_BEFORE = (process.env.REMINDER_HOURS_BEFORE || '48,24')
  .split(',').map((h) => parseInt(h.trim(), 10)).filter((h) => !isNaN(h) && h > 0);
const ENV_OVERDUE_DAYS = (process.env.REMINDER_OVERDUE_DAYS || '1,3')
  .split(',').map((d) => parseInt(d.trim(), 10)).filter((d) => !isNaN(d) && d > 0);

const DEFAULT_HOURS_BEFORE = [48, 24];
const DEFAULT_OVERDUE_DAYS = [1, 3];

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY  = 24 * MS_PER_HOUR;

// ── In-process overlap guard (cheap; correctness does NOT depend on this) ─────
let _isRunning = false;

// ── loadSettings ─────────────────────────────────────────────────────────────

async function loadSettings() {
  try {
    const doc = await ReminderSettings.findOne({ _singleton: 'global' }).lean();
    const enabled = doc ? Boolean(doc.enabled) : true;

    const hours =
      doc?.hoursBeforeReminders?.filter((h) => Number.isFinite(h) && h > 0)?.length > 0
        ? doc.hoursBeforeReminders
        : ENV_HOURS_BEFORE.length > 0 ? ENV_HOURS_BEFORE : DEFAULT_HOURS_BEFORE;

    const days =
      doc?.overdueReminderDays?.filter((d) => Number.isFinite(d) && d > 0)?.length > 0
        ? doc.overdueReminderDays
        : ENV_OVERDUE_DAYS.length > 0 ? ENV_OVERDUE_DAYS : DEFAULT_OVERDUE_DAYS;

    return {
      enabled,
      hoursBeforeReminders: hours.length > 0 ? hours : DEFAULT_HOURS_BEFORE,
      overdueReminderDays:  days.length  > 0 ? days  : DEFAULT_OVERDUE_DAYS,
      channelConfig: doc?.channelConfig || {},
      quietHours: doc?.quietHours || { enabled: false },
      escalation: doc?.escalation || { enabled: false, stages: [] },
    };
  } catch (err) {
    console.error('[reminderJob] ⚠️  Could not load ReminderSettings:', err.message);
    return {
      enabled:              true,
      hoursBeforeReminders: ENV_HOURS_BEFORE.length > 0 ? ENV_HOURS_BEFORE : DEFAULT_HOURS_BEFORE,
      overdueReminderDays:  ENV_OVERDUE_DAYS.length  > 0 ? ENV_OVERDUE_DAYS  : DEFAULT_OVERDUE_DAYS,
      channelConfig: {},
      quietHours: { enabled: false },
      escalation: { enabled: false, stages: [] },
    };
  }
}

// ── Milestone key helpers ─────────────────────────────────────────────────────

const mkKey = {
  deadline: (hours) => `h${hours}`,
  overdue:  (days)  => `d${days}`,
};

// ── claimMilestone ────────────────────────────────────────────────────────────

/**
 * Attempt to atomically claim a ReminderDelivery document for this milestone.
 *
 * Uses findOneAndUpdate with upsert:true and $setOnInsert so that the document
 * body is only written when it is first created.  MongoDB's unique index on
 * (assignment, milestoneType, milestoneKey) ensures exactly ONE writer wins.
 *
 * Returns one of three outcomes:
 *
 *   { action: 'claimed', doc }
 *     → This caller created the document.  Proceed to send.
 *
 *   { action: 'already_sent' }
 *     → An existing document has status 'sent' or 'skipped'.  Do nothing.
 *
 *   { action: 'retry', doc }
 *     → An existing document has status 'failed' and attempts < MAX_RETRIES.
 *       This caller may retry.
 *
 *   { action: 'skip' }
 *     → An existing document is in 'sending' (another worker has it) or
 *       'failed' but exhausted retries, or 'pending' (another worker claimed
 *       it but hasn't started sending yet).  Do nothing.
 *
 * @param {ObjectId} assignmentId
 * @param {ObjectId} studentId
 * @param {'deadline_reminder'|'overdue'} milestoneType
 * @param {string}   milestoneKey   e.g. 'h48', 'd1'
 * @param {Date}     scheduledFor
 * @returns {Promise<{action:string, doc?:object}>}
 */
async function claimMilestone(assignmentId, studentId, milestoneType, milestoneKey, scheduledFor) {
  const filter = { assignment: assignmentId, milestoneType, milestoneKey };

  // $setOnInsert only runs when the document is being created (upsert creates it).
  // Existing documents are returned as-is by rawResult.value (the pre-update doc).
  const result = await ReminderDelivery.findOneAndUpdate(
    filter,
    {
      $setOnInsert: {
        student:      studentId,
        milestoneType,
        milestoneKey,
        scheduledFor,
        status:       'pending',
        attempts:     0,
        lastAttemptAt: null,
        sentAt:        null,
        providerMsgId: null,
        lastError:     null,
      },
    },
    {
      upsert:         true,
      returnDocument: 'before', // return the PRE-update document (null if newly created)
      lean:           true,
      // rawResult lets us distinguish upsert-created from match-found
      includeResultMetadata: true,
    },
  );

  // result.lastErrorObject.updatedExisting === false → we created it (won the race)
  const wasCreated = result?.lastErrorObject?.updatedExisting === false;

  if (wasCreated) {
    // We created a fresh document → caller may send
    return { action: 'claimed', doc: result.value };
  }

  // Document already existed — inspect its current status
  const existing = result.value; // pre-update document

  if (!existing) {
    // Shouldn't happen: not created AND no existing doc means a DB anomaly
    // Treat as skip to be safe
    return { action: 'skip' };
  }

  if (existing.status === 'sent' || existing.status === 'skipped') {
    return { action: 'already_sent' };
  }

  if (existing.status === 'pending') {
    // Another worker claimed it but hasn't started yet.
    // Check for stale pending (worker crashed between claim and status→sending)
    const age = existing.lastAttemptAt
      ? Date.now() - new Date(existing.lastAttemptAt).getTime()
      : Date.now() - new Date(existing.createdAt || 0).getTime();
    if (age > STALE_SENDING_MS) {
      // Reclaim: transition from pending → sending atomically
      const reclaimed = await ReminderDelivery.findOneAndUpdate(
        { ...filter, status: 'pending' },
        { $set: { status: 'sending', lastAttemptAt: new Date() } },
        { returnDocument: 'after', lean: true },
      );
      if (reclaimed) return { action: 'claimed', doc: reclaimed };
    }
    return { action: 'skip' };
  }

  if (existing.status === 'sending') {
    // Another worker is actively sending.
    // Only reclaim if the document has been in 'sending' too long (crashed worker).
    const age = existing.lastAttemptAt
      ? Date.now() - new Date(existing.lastAttemptAt).getTime()
      : 0;
    if (age > STALE_SENDING_MS) {
      const reclaimed = await ReminderDelivery.findOneAndUpdate(
        { ...filter, status: 'sending', lastAttemptAt: { $lt: new Date(Date.now() - STALE_SENDING_MS) } },
        { $set: { status: 'sending', lastAttemptAt: new Date(), lastError: 'Reclaimed stale sending doc' } },
        { returnDocument: 'after', lean: true },
      );
      if (reclaimed) return { action: 'claimed', doc: reclaimed };
    }
    return { action: 'skip' };
  }

  if (existing.status === 'failed') {
    if (existing.attempts >= MAX_RETRIES) {
      return { action: 'skip' }; // exhausted retries
    }
    // Atomically transition failed → sending (only this worker should succeed)
    const reclaimed = await ReminderDelivery.findOneAndUpdate(
      { ...filter, status: 'failed', attempts: existing.attempts },
      { $set: { status: 'sending', lastAttemptAt: new Date() } },
      { returnDocument: 'after', lean: true },
    );
    if (reclaimed) return { action: 'retry', doc: reclaimed };
    return { action: 'skip' }; // another worker grabbed the retry first
  }

  return { action: 'skip' };
}

// ── markSending / markSent / markFailed / markSkipped ────────────────────────

async function markSending(assignmentId, milestoneType, milestoneKey) {
  await ReminderDelivery.updateOne(
    { assignment: assignmentId, milestoneType, milestoneKey },
    { $set: { status: 'sending', lastAttemptAt: new Date() }, $inc: { attempts: 1 } },
  );
}

async function markSent(assignmentId, milestoneType, milestoneKey, providerMsgId) {
  await ReminderDelivery.updateOne(
    { assignment: assignmentId, milestoneType, milestoneKey },
    { $set: { status: 'sent', sentAt: new Date(), providerMsgId: providerMsgId || null, lastError: null } },
  );
}

async function markFailed(assignmentId, milestoneType, milestoneKey, errorMessage) {
  await ReminderDelivery.updateOne(
    { assignment: assignmentId, milestoneType, milestoneKey },
    {
      $set: {
        status:    'failed',
        lastError: String(errorMessage || 'unknown error').slice(0, 500),
      },
    },
  );
}

async function markSkipped(assignmentId, milestoneType, milestoneKey) {
  await ReminderDelivery.updateOne(
    { assignment: assignmentId, milestoneType, milestoneKey },
    { $set: { status: 'skipped' } },
  );
}

// ── dispatchExtraChannels (Feature 3) ────────────────────────────────────────

async function dispatchExtraChannels(assignment, milestoneType, key, scheduledFor, settings, templateKey, params) {
  const channels = [];
  if (settings.channelConfig?.sms?.enabled && assignment.student.notificationPrefs?.sms) channels.push('sms');
  if (settings.channelConfig?.whatsapp?.enabled && assignment.student.notificationPrefs?.whatsapp) channels.push('whatsapp');
  if (settings.channelConfig?.push?.enabled && assignment.student.notificationPrefs?.push) channels.push('push');

  if (channels.length === 0) return;

  for (const channel of channels) {
    const filter = { assignment: assignment._id, milestoneType, milestoneKey: key, channel };
    const result = await ChannelDelivery.findOneAndUpdate(
      filter,
      {
        $setOnInsert: {
          student: assignment.student._id,
          milestoneType,
          milestoneKey: key,
          channel,
          status: 'pending',
          attempts: 0,
        },
      },
      { upsert: true, returnDocument: 'before', lean: true, includeResultMetadata: true }
    );

    const existing = result.value;
    const wasCreated = result?.lastErrorObject?.updatedExisting === false;

    let shouldSend = false;
    if (wasCreated) shouldSend = true;
    else if (existing) {
      if (existing.status === 'deferred') {
        shouldSend = true;
      } else if (existing.status === 'failed' && existing.attempts < MAX_RETRIES) {
        const reclaimed = await ChannelDelivery.findOneAndUpdate(
          { ...filter, status: 'failed', attempts: existing.attempts },
          { $set: { status: 'sending', lastAttemptAt: new Date() } }
        );
        if (reclaimed) shouldSend = true;
      } else if (existing.status === 'pending' || existing.status === 'sending') {
        const age = existing.lastAttemptAt ? Date.now() - new Date(existing.lastAttemptAt).getTime() : Date.now() - new Date(existing.createdAt || 0).getTime();
        if (age > STALE_SENDING_MS) {
          const reclaimed = await ChannelDelivery.findOneAndUpdate(
            { ...filter, status: existing.status },
            { $set: { status: 'sending', lastAttemptAt: new Date() } }
          );
          if (reclaimed) shouldSend = true;
        }
      }
    }

    if (shouldSend) {
      if (!wasCreated && (existing?.status === 'pending' || existing?.status === 'deferred')) {
        await ChannelDelivery.updateOne(filter, { $set: { status: 'sending', lastAttemptAt: new Date() }, $inc: { attempts: 1 } });
      } else if (wasCreated) {
        await ChannelDelivery.updateOne(filter, { $set: { status: 'sending', lastAttemptAt: new Date() }, $inc: { attempts: 1 } });
      }

      const res = await sendViaChannels({ channels: [channel], recipient: assignment.student, templateKey, params, settings });
      const chRes = res[0];

      if (chRes && chRes.status === 'sent') {
        await ChannelDelivery.updateOne(filter, { $set: { status: 'sent', sentAt: new Date(), providerMsgId: chRes.providerMsgId, lastError: null } });
      } else if (chRes && chRes.status === 'skipped') {
        if (chRes.skipReason === 'quiet_hours') {
          await ChannelDelivery.updateOne(filter, { $set: { status: 'deferred', skipReason: null } });
        } else {
          await ChannelDelivery.updateOne(filter, { $set: { status: 'skipped', skipReason: chRes.skipReason } });
        }
      } else {
        await ChannelDelivery.updateOne(filter, { $set: { status: 'failed', lastError: chRes?.error || 'unknown' } });
      }
    }
  }
}

// ── processMilestone ──────────────────────────────────────────────────────────

/**
 * Core function shared by both deadline and overdue processing.
 *
 * 1. Calls claimMilestone — atomic DB operation.
 * 2. If not claimed → returns immediately (another worker handles it).
 * 3. Marks the delivery doc as 'sending'.
 * 4. Creates the in-app Notification (best-effort; failure doesn't abort email).
 * 5. Sends the email.
 * 6. Marks 'sent' or 'failed' based on provider response.
 *
 * @param {object}  params
 * @param {object}  params.assignment   lean Assignment doc (populated)
 * @param {string}  params.milestoneType
 * @param {string}  params.key
 * @param {Date}    params.scheduledFor
 * @param {string}  params.notifTitle
 * @param {string}  params.notifMessage
 * @param {string}  params.emailSubject
 * @param {string}  params.emailHtml
 * @returns {Promise<'sent'|'skipped'|'failed'|'noop'>}
 */
async function processMilestone({
  assignment,
  milestoneType,
  key,
  scheduledFor,
  notifTitle,
  notifMessage,
  emailSubject,
  emailHtml,
  settings,
  templateKey,
  params
}) {
  const student = assignment.student;

  // ── Step 0: Double-check assignment status (Race condition prevention) ──────
  // The cursor might have fetched this assignment minutes ago if the batch is large.
  // If the student submitted in the meantime, we must abort.
  const currentAssignment = await Assignment.findById(assignment._id).select('status').lean();
  if (!currentAssignment || !['Not Started', 'Correction Required'].includes(currentAssignment.status)) {
    // The student submitted (or the assignment was deleted/verified). Mark as skipped.
    await claimMilestone(assignment._id, student._id, milestoneType, key, scheduledFor); // Ensure doc exists
    await markSkipped(assignment._id, milestoneType, key);
    return 'skipped';
  }

  // ── Step 1: Atomic claim ──────────────────────────────────────────────────
  const claim = await claimMilestone(
    assignment._id,
    student._id,
    milestoneType,
    key,
    scheduledFor,
  );

  let statusForExtra = null;
  if (claim.action === 'already_sent') {
    statusForExtra = 'sent';
  } else if (claim.action === 'skip') {
    // some other worker is handling it
  } else {
    // 'claimed' or 'retry' both mean we won and should send
    await markSending(assignment._id, milestoneType, key);

    if (claim.action === 'claimed') {
      try {
        await createNotification({
          recipient:         student._id,
          title:             notifTitle,
          message:           notifMessage,
          type:              milestoneType,
          link:              `${STUDENT_DASHBOARD}#${milestoneType}:${key}`,
          relatedAssignment: assignment._id,
          relatedForm:       assignment.form._id,
          skipDupeCheck:     true, // ReminderDelivery is the authoritative dedup gate
        });
      } catch (notifErr) {
        console.error(`[reminderJob] ⚠️  In-app notification failed (${key}): ${notifErr.message}`);
      }
    }

    if (!student.email) {
      // No email address — record as skipped so the delivery log reflects reality.
      // The student never received a reminder; marking 'sent' would be inaccurate.
      await markSkipped(assignment._id, milestoneType, key);
      // statusForExtra stays null → extra channels are NOT dispatched (no address to send to).
    } else {
      try {
        const result = await emailService.sendEmail({ to: student.email, subject: emailSubject, html: emailHtml });
        if (result.success) {
          await markSent(assignment._id, milestoneType, key, result.messageId);
          statusForExtra = 'sent';
        } else {
          await markFailed(assignment._id, milestoneType, key, result.error);
        }
      } catch (emailErr) {
        await markFailed(assignment._id, milestoneType, key, emailErr.message);
      }
    }
  }

  // After the primary milestone completes (or if it was already sent by an older run),
  // we trigger the extra channels dispatcher. It handles its own per-channel idempotency.
  if ((statusForExtra === 'sent' || claim.action === 'already_sent') && settings && templateKey) {
    try {
      await dispatchExtraChannels(assignment, milestoneType, key, scheduledFor, settings, templateKey, params);
    } catch (e) {
      console.error(`[reminderJob] ⚠️ dispatchExtraChannels failed:`, e);
    }
  }

  return statusForExtra || 'noop';
}

// ── processDeadlineReminders ─────────────────────────────────────────────────

/**
 * For one assignment check every hours-before threshold.
 * Milestones already past (fireAtMs <= now) and whose due date hasn't arrived
 * yet (dueMs > now) are eligible.  Each milestone is handled independently.
 */
async function processDeadlineReminders(assignment, hoursDesc, settings) {
  const now       = Date.now();
  const dueMs     = new Date(assignment.dueDate).getTime();
  const student   = assignment.student;
  const formTitle = assignment.form.title;
  let sent = 0;

  if (dueMs <= now) return 0; // already past — not a deadline reminder

  const hoursAsc = [...hoursDesc].reverse();
  for (const hours of hoursAsc) {
    const fireAtMs = dueMs - hours * MS_PER_HOUR;
    if (fireAtMs > now) continue; // not yet due

    const key          = mkKey.deadline(hours);
    const scheduledFor = new Date(fireAtMs);

    const msUntilDue    = Math.max(0, dueMs - Date.now());
    const hoursUntilDue = Math.max(1, Math.round(msUntilDue / MS_PER_HOUR));

    const outcome = await processMilestone({
      assignment,
      milestoneType: 'deadline_reminder',
      key,
      scheduledFor,
      notifTitle:   `Deadline Reminder: ${formTitle}`,
      notifMessage: `Your assignment "${formTitle}" is due in approximately ${hoursUntilDue} hour${hoursUntilDue !== 1 ? 's' : ''}. Please submit before the deadline.`,
      emailSubject: `⏰ Reminder: "${formTitle}" due in ~${hoursUntilDue} hour${hoursUntilDue !== 1 ? 's' : ''}`,
      emailHtml:    emailService.templates.buildDeadlineReminderEmail({
        studentName:   student.name,
        formTitle,
        dueDate:       assignment.dueDate,
        hoursUntilDue,
        dashboardUrl:  STUDENT_DASHBOARD,
      }),
      settings,
      templateKey: 'deadline',
      params: { formTitle, hoursUntilDue, dashboardUrl: STUDENT_DASHBOARD, studentName: student.name }
    });

    if (outcome === 'sent') sent++;
    break; // Process only the most recent eligible milestone and ignore older ones
  }

  return sent;
}

// ── processOverdueReminders ───────────────────────────────────────────────────

async function processOverdueReminders(assignment, daysAsc, settings) {
  const now       = Date.now();
  const dueMs     = new Date(assignment.dueDate).getTime();
  const student   = assignment.student;
  const formTitle = assignment.form.title;
  let sent = 0;

  if (dueMs > now) return 0; // not yet past due

  const daysDesc = [...daysAsc].reverse();
  for (const days of daysDesc) {
    const fireAtMs = dueMs + days * MS_PER_DAY;
    if (fireAtMs > now) continue;

    const key          = mkKey.overdue(days);
    const scheduledFor = new Date(fireAtMs);

    const outcome = await processMilestone({
      assignment,
      milestoneType: 'overdue',
      key,
      scheduledFor,
      notifTitle:   `Overdue Assignment: ${formTitle}`,
      notifMessage: `Your assignment "${formTitle}" is ${days} day${days !== 1 ? 's' : ''} overdue. Please contact your faculty.`,
      emailSubject: `🚨 Overdue: "${formTitle}" was due ${days} day${days !== 1 ? 's' : ''} ago`,
      emailHtml:    emailService.templates.buildOverdueEmail({
        studentName:  student.name,
        formTitle,
        dueDate:      assignment.dueDate,
        dashboardUrl: STUDENT_DASHBOARD,
      }),
      settings,
      templateKey: 'overdue',
      params: { formTitle, daysOverdue: days, dashboardUrl: STUDENT_DASHBOARD, studentName: student.name }
    });

    if (outcome === 'sent') sent++;
    break; // Process only the most recent eligible overdue milestone
  }

  return sent;
}

// ── processEscalationDigests ─────────────────────────────────────────────────
async function resolveRecipients(recipientType, form, students) {
  const fullForm = await Form.findById(form._id).populate('faculty').lean();
  
  if (recipientType === 'student') return students; // Individual student handled by main flow mostly, but just in case
  
  if (recipientType === 'faculty' || recipientType === 'class_advisor') {
    return fullForm && fullForm.faculty ? [fullForm.faculty] : [];
  }
  
  if (recipientType === 'admin') {
    return await User.find({ role: 'admin' }).lean();
  }
  
  if (recipientType === 'hod') {
    const studentDept = students.length > 0 ? students[0].department : null;
    if (studentDept) {
      // Find admin or faculty with matching department to act as HOD
      const hods = await User.find({ department: studentDept, role: 'admin' }).lean();
      if (hods.length > 0) return hods;
      // Fallback: any faculty in that department if no admin found
      return await User.find({ department: studentDept, role: 'faculty' }).lean();
    }
    return [];
  }
  
  return [];
}

async function processEscalationDigests(now, nowMs, settings) {
  let digestsSent = 0;
  const AssignmentModel = mongoose.model('Assignment');
  
  const uniqueFormIds = await AssignmentModel.distinct('form', {
    status: { $in: ['Not Started', 'Correction Required'] },
    remindersEnabled: true,
    escalationEnabled: true,
    dueDate: { $lte: now }
  });
  
  const todayBucket = new Date(now).toISOString().split('T')[0];

  for (const formId of uniqueFormIds) {
    const overdueAssignments = await AssignmentModel.find({
      form: formId,
      status: { $in: ['Not Started', 'Correction Required'] },
      remindersEnabled: true,
      escalationEnabled: true,
      dueDate: { $lte: now }
    }).populate('student', 'name email notificationPrefs consent phone').populate('form').lean();
    
    if (!overdueAssignments.length) continue;
    const sampleForm = overdueAssignments[0].form;
    
    for (const stage of settings.escalation.stages) {
      const targetDaysMs = stage.afterOverdueDays * MS_PER_DAY;
      const targetAssignments = overdueAssignments.filter(a => (nowMs - new Date(a.dueDate).getTime()) >= targetDaysMs);
      
      if (targetAssignments.length === 0) continue;
      
      const allStudentsInStage = targetAssignments.map(a => a.student);
      const recipients = await resolveRecipients(stage.recipientType, sampleForm, allStudentsInStage);
      
      if (recipients.length === 0) {
        // Record skipped for missing recipient
        // We'll use a dummy recipient ID or the form's faculty to log it, or we could just skip.
        // The instructions say: "If a recipient cannot be resolved: status = SKIPPED, reason = RECIPIENT_UNAVAILABLE"
        // Let's log it against the form's faculty ID just so it's in the DB.
        const dummyId = sampleForm.faculty || sampleForm._id;
        const filter = { form: sampleForm._id, stageKey: stage.key, recipient: dummyId, dayBucket: todayBucket };
        await EscalationDelivery.updateOne(filter, { 
          $set: { status: 'skipped', skipReason: 'RECIPIENT_UNAVAILABLE' }
        }, { upsert: true });
        continue;
      }
      
      for (const recipient of recipients) {
        // If it's a student, only send them THEIR overdue assignments (which should be 1 per form)
        let assignmentsForRecipient = targetAssignments;
        let isStudent = stage.recipientType === 'student';
        
        if (isStudent) {
          assignmentsForRecipient = targetAssignments.filter(a => a.student._id.toString() === recipient._id.toString());
          if (assignmentsForRecipient.length === 0) continue;
        }
        const filter = { form: sampleForm._id, stageKey: stage.key, recipient: recipient._id, dayBucket: todayBucket };
        const result = await EscalationDelivery.findOneAndUpdate(
          filter,
          {
            $setOnInsert: {
              ...filter,
              status: 'pending',
              attempts: 0,
            }
          },
          { upsert: true, returnDocument: 'before', lean: true, includeResultMetadata: true }
        );
        
        const existing = result.value;
        const wasCreated = result?.lastErrorObject?.updatedExisting === false;
        
        let shouldSend = false;
        if (wasCreated) shouldSend = true;
        else if (existing && existing.status === 'failed' && existing.attempts < MAX_RETRIES) {
          const reclaimed = await EscalationDelivery.findOneAndUpdate(
            { ...filter, status: 'failed', attempts: existing.attempts },
            { $set: { status: 'sending', lastAttemptAt: new Date() } }
          );
          if (reclaimed) shouldSend = true;
        }

        if (shouldSend) {
          await EscalationDelivery.updateOne(filter, { $set: { status: 'sending', lastAttemptAt: new Date() }, $inc: { attempts: 1 } });
          
          const params = {
            formTitle: sampleForm.title,
            pendingCount: assignmentsForRecipient.length,
            dashboardUrl: isStudent ? STUDENT_DASHBOARD : `${CLIENT_URL}/faculty/forms/${sampleForm._id}/completion`,
            facultyName: isStudent ? sampleForm.faculty?.name || 'Faculty' : recipient.name,
            studentName: isStudent ? recipient.name : undefined,
          };
          
          const channelsToUse = stage.channels || ['email'];
          const res = await sendViaChannels({
            channels: channelsToUse,
            recipient,
            templateKey: stage.templateKey,
            params,
            settings
          });
          
          const anySent = res.some(r => r.status === 'sent');
          if (anySent) {
            await EscalationDelivery.updateOne(filter, { $set: { status: 'sent', sentAt: new Date() } });
            digestsSent++;
          } else {
            await EscalationDelivery.updateOne(filter, { $set: { status: 'failed', lastError: res[0]?.error || 'Failed all channels' } });
          }
        }
      }
    }
  }
  return digestsSent;
}

// ── runReminders ─────────────────────────────────────────────────────────────

async function runReminders() {
  // In-process guard — cheap, not a correctness guarantee
  if (_isRunning) {
    console.log('[reminderJob] ⏭  Skipping — previous run still active (in-process guard)');
    return;
  }

  if (mongoose.connection.readyState !== 1) {
    console.warn('[reminderJob] ⚠️  MongoDB not ready. Skipping run.');
    return;
  }

  _isRunning = true;
  const startTime   = Date.now();
  let deadlineSent  = 0;
  let overdueSent   = 0;
  let deadlineChecked = 0;
  let overdueChecked  = 0;
  let errors        = 0;

  try {
    console.log('[reminderJob] 🔔 Run started at', new Date().toISOString());

    const settings = await loadSettings();
    if (!settings.enabled) {
      console.log('[reminderJob] ⏸  Global reminders disabled. Skipping.');
      return;
    }

    const hoursDesc = [...settings.hoursBeforeReminders].sort((a, b) => b - a);
    const daysAsc   = [...settings.overdueReminderDays].sort((a, b) => a - b);
    const maxHoursMs = Math.max(...hoursDesc) * MS_PER_HOUR;
    const maxDaysMs  = Math.max(...daysAsc)  * MS_PER_DAY;

    console.log(`[reminderJob]    hours-before: [${hoursDesc}]  overdue-days: [${daysAsc}]  max-retries: ${MAX_RETRIES}`);

    const now   = new Date();
    const nowMs = now.getTime();
    const eligibleStatuses = ['Not Started', 'Correction Required'];

    // ── Phase 1: Deadline reminders ───────────────────────────────────────────
    const deadlineCursor = Assignment
      .find({
        dueDate: {
          $gt:  new Date(nowMs),
          $lte: new Date(nowMs + maxHoursMs + MS_PER_HOUR),
        },
        status:           { $in: eligibleStatuses },
        remindersEnabled: true,
      })
      .populate('student', 'name email notificationPrefs consent phone')
      .populate('form',    'title')
      .lean()
      .cursor({ batchSize: BATCH_SIZE });

    for await (const assignment of deadlineCursor) {
      if (!assignment.student || !assignment.form) continue;
      if (!assignment.dueDate || isNaN(new Date(assignment.dueDate).getTime())) continue;
      deadlineChecked++;
      try {
        deadlineSent += await processDeadlineReminders(assignment, hoursDesc, settings);
      } catch (err) {
        errors++;
        console.error(`[reminderJob] ❌ Deadline error for ${assignment._id}: ${err.message}`);
      }
    }

    // ── Phase 2: Overdue reminders ────────────────────────────────────────────
    const overdueCursor = Assignment
      .find({
        dueDate: {
          $lte: now,
          $gte: new Date(nowMs - maxDaysMs - 2 * MS_PER_DAY),
        },
        status:           { $in: eligibleStatuses },
        remindersEnabled: true,
      })
      .populate('student', 'name email notificationPrefs consent phone')
      .populate('form',    'title')
      .lean()
      .cursor({ batchSize: BATCH_SIZE });

    for await (const assignment of overdueCursor) {
      if (!assignment.student || !assignment.form) continue;
      if (!assignment.dueDate || isNaN(new Date(assignment.dueDate).getTime())) continue;
      overdueChecked++;
      try {
        overdueSent += await processOverdueReminders(assignment, daysAsc, settings);
      } catch (err) {
        errors++;
        console.error(`[reminderJob] ❌ Overdue error for ${assignment._id}: ${err.message}`);
      }
    }

    // ── Phase 3: Escalation Digests ───────────────────────────────────────────
    let escalationSent = 0;
    if (settings.escalation?.enabled && settings.escalation.stages?.length > 0) {
      escalationSent += await processEscalationDigests(now, nowMs, settings);
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(
      `[reminderJob] ✅ Run complete in ${elapsed}s — ` +
      `deadline: ${deadlineSent} sent (${deadlineChecked} checked), ` +
      `overdue: ${overdueSent} sent (${overdueChecked} checked), ` +
      `escalations: ${escalationSent}, ` +
      `errors: ${errors}`,
    );
  } catch (fatalErr) {
    console.error('[reminderJob] 💥 Fatal error:', fatalErr.message);
  } finally {
    _isRunning = false;
  }
}

// ── startReminderJob ─────────────────────────────────────────────────────────

function startReminderJob() {
  if (DISABLE_REMINDERS) {
    console.log('[reminderJob] ⏸  REMINDER_DISABLE=true — scheduler not started.');
    return null;
  }
  if (!cron.validate(CRON_SCHEDULE)) {
    console.error(`[reminderJob] ❌ Invalid REMINDER_CRON_SCHEDULE "${CRON_SCHEDULE}". Not started.`);
    return null;
  }

  const timezone = process.env.TZ || 'UTC';
  console.log(`[reminderJob] ⏰ Scheduler starting — cron: "${CRON_SCHEDULE}"  tz: "${timezone}"`);
  console.log(`[reminderJob]    Batch: ${BATCH_SIZE}  MaxRetries: ${MAX_RETRIES}  StaleSendingMs: ${STALE_SENDING_MS}`);

  return cron.schedule(CRON_SCHEDULE, runReminders, { scheduled: true, timezone });
}

const out = { startReminderJob, runReminders };

// Expose internals for automated testing only — never used in production paths
if (process.env.NODE_ENV === 'test') {
  out._test = {
    claimMilestone,
    markSent,
    markFailed,
    markSkipped,
    markSending,
    loadSettings,
    processDeadlineReminders,
    processOverdueReminders,
    resolveRecipients
  };
}

module.exports = out;
