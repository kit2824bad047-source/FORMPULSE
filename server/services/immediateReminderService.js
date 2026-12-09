/**
 * immediateReminderService.js — SUBMIVANTA Immediate Reminder Dispatcher
 *
 * Handles immediate INITIAL milestone reminders for:
 * 1. Google Sheets connections (after validation and initial synchronization).
 * 2. SUBMIVANTA forms (after form is published and students are assigned).
 *
 * Guarantees:
 * - Never sends before sheet validation and initial sync succeed.
 * - Never sends for draft forms.
 * - Skips students who are already complete.
 * - Safely skips students without a valid email with a clear reason (never falls back to faculty/admin).
 * - Exactly-once delivery via atomic claims on SheetReminderDelivery / ReminderDelivery.
 * - Safe retry for failed attempts (attempts < MAX_RETRIES).
 * - Full summary of sent, failed, skipped, and completed students.
 */

'use strict';

const mongoose = require('mongoose');
const GoogleSheetConnection = require('../models/GoogleSheetConnection');
const StudentSheetTracking = require('../models/StudentSheetTracking');
const SheetReminderDelivery = require('../models/SheetReminderDelivery');
const Form = require('../models/Form.js');
const Assignment = require('../models/Assignment.js');
const ReminderDelivery = require('../models/ReminderDelivery');
const ReminderSettings = require('../models/ReminderSettings');
const User = require('../models/User');
const emailService = require('./emailService');
const createNotification = require('../utils/createNotification');

const MAX_RETRIES = 3;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const STUDENT_DASHBOARD = `${CLIENT_URL}/student`;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Helper to check whether email address is valid format.
 */
function isValidEmail(email) {
  return typeof email === 'string' && email.trim() !== '' && EMAIL_REGEX.test(email.trim());
}

/**
 * Load global reminder settings.
 */
async function loadSettings() {
  try {
    const doc = await ReminderSettings.findOne({ _singleton: 'global' }).lean();
    return {
      enabled: doc ? Boolean(doc.enabled) : true,
      channelConfig: doc?.channelConfig || {},
    };
  } catch (err) {
    return { enabled: true, channelConfig: {} };
  }
}

/**
 * Resolve student email for Google Sheet tracker.
 * Priority:
 * 1. tracker.studentEmail (from Google Sheet)
 * 2. User profile matching tracker.studentIdentifier
 * Fallback to faculty or admin is STRICTLY FORBIDDEN.
 */
async function resolveTrackerEmail(tracker) {
  if (isValidEmail(tracker.studentEmail)) {
    return { email: tracker.studentEmail.trim(), source: 'google_sheet' };
  }

  if (tracker.studentIdentifier) {
    try {
      const uQuery = User.findOne({
        $or: [
          { studentId: tracker.studentIdentifier },
          { registerNumber: tracker.studentIdentifier }
        ]
      });
      const selectedQuery = (typeof uQuery?.select === 'function') ? uQuery.select('email notificationPrefs') : uQuery;
      const user = (typeof selectedQuery?.lean === 'function') ? await selectedQuery.lean() : await selectedQuery;

      if (user && isValidEmail(user.email)) {
        return {
          email: user.email.trim(),
          source: 'formpulse_profile',
          user
        };
      }
    } catch (err) {
      // ignore error, report unavailable
    }
  }

  return { email: null, source: 'unavailable' };
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. GOOGLE SHEET IMMEDIATE REMINDER
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * @param {string|ObjectId} connectionId
 * @param {object} [options]
 * @returns {Promise<{success: boolean, summary: object, message?: string}>}
 */
async function sendImmediateSheetReminders(connectionId, options = {}) {
  const summary = {
    totalStudents: 0,
    completed: 0,
    incomplete: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    details: []
  };

  try {
    const connection = await GoogleSheetConnection.findById(connectionId);
    if (!connection) {
      return { success: false, message: 'Google Sheet connection not found', summary };
    }

    // Must be ACTIVE and sync must have succeeded
    if (connection.status !== 'ACTIVE') {
      return { success: false, message: 'Sheet is not in ACTIVE status', summary };
    }

    if (connection.syncEnabled === false) {
      return { success: false, message: 'Synchronization/reminders disabled for sheet', summary };
    }

    if (connection.lastSyncStatus !== 'SUCCESS') {
      return {
        success: false,
        message: 'Cannot send reminders: initial synchronization has not succeeded yet',
        summary
      };
    }

    const settings = await loadSettings();
    if (!settings.enabled) {
      return { success: false, message: 'Global reminders are disabled', summary };
    }

    const trackers = await StudentSheetTracking.find({
      connectionId: connection._id,
      status: { $ne: 'REMOVED_FROM_SOURCE' }
    });

    summary.totalStudents = trackers.length;

    for (const tracker of trackers) {
      const isComplete = tracker.status === 'COMPLETE' ||
        (tracker.completionPercentage === 100 && (!tracker.missingFields || tracker.missingFields.length === 0));

      if (isComplete) {
        summary.completed++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'completed',
          reason: 'Student has completed all required fields'
        });
        continue;
      }

      if (tracker.status === 'INVALID') {
        summary.skipped++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'skipped',
          reason: 'TRACKER_STATUS_INVALID'
        });
        continue;
      }

      summary.incomplete++;

      // Resolve email
      const { email: studentEmail, source: recipientSource, user } = await resolveTrackerEmail(tracker);

      if (!studentEmail) {
        summary.skipped++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'skipped',
          reason: 'EMAIL_UNAVAILABLE'
        });

        // Record skipped delivery log for visibility
        try {
          await SheetReminderDelivery.findOneAndUpdate(
            {
              connection: connection._id,
              studentIdentifier: tracker.studentIdentifier,
              milestoneType: 'INITIAL',
              milestoneKey: 'INITIAL'
            },
            {
              $setOnInsert: {
                studentEmail: 'unavailable@formpulse.internal',
                recipientSource: 'unavailable',
                scheduledFor: new Date(),
                status: 'skipped',
                lastError: 'EMAIL_UNAVAILABLE',
                attempts: 0
              }
            },
            { upsert: true }
          );
        } catch (_) {}
        continue;
      }

      // Check student notification preferences if linked user exists
      if (user && user.notificationPrefs && user.notificationPrefs.email === false) {
        summary.skipped++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'skipped',
          reason: 'STUDENT_OPTED_OUT'
        });

        try {
          await SheetReminderDelivery.findOneAndUpdate(
            {
              connection: connection._id,
              studentIdentifier: tracker.studentIdentifier,
              milestoneType: 'INITIAL',
              milestoneKey: 'INITIAL'
            },
            {
              $setOnInsert: {
                studentEmail,
                recipientSource,
                scheduledFor: new Date(),
                status: 'skipped',
                lastError: 'STUDENT_OPTED_OUT',
                attempts: 0
              }
            },
            { upsert: true }
          );
        } catch (_) {}
        continue;
      }

      // Deduplication check: check if INITIAL has already been delivered for this student & connection
      const existingDelivery = await SheetReminderDelivery.findOne({
        connection: connection._id,
        studentIdentifier: tracker.studentIdentifier,
        $or: [
          { milestoneType: 'INITIAL' },
          { milestoneKey: 'INITIAL' },
          { milestoneKey: 'initial' },
          { milestoneType: 'sheet_initial' }
        ]
      });

      if (existingDelivery) {
        if (existingDelivery.status === 'sent') {
          summary.skipped++;
          summary.details.push({
            studentIdentifier: tracker.studentIdentifier,
            name: tracker.studentName || 'Student',
            status: 'skipped',
            reason: 'ALREADY_DELIVERED'
          });
          continue;
        }

        if (existingDelivery.status === 'skipped') {
          summary.skipped++;
          summary.details.push({
            studentIdentifier: tracker.studentIdentifier,
            name: tracker.studentName || 'Student',
            status: 'skipped',
            reason: existingDelivery.lastError || 'ALREADY_SKIPPED'
          });
          continue;
        }

        if (existingDelivery.status === 'failed' && existingDelivery.attempts >= MAX_RETRIES) {
          summary.failed++;
          summary.details.push({
            studentIdentifier: tracker.studentIdentifier,
            name: tracker.studentName || 'Student',
            status: 'failed',
            reason: 'MAX_RETRIES_EXCEEDED'
          });
          continue;
        }
      }

      // Atomic claim using findOneAndUpdate upsert
      const filter = {
        connection: connection._id,
        studentIdentifier: tracker.studentIdentifier,
        milestoneType: 'INITIAL',
        milestoneKey: 'INITIAL'
      };

      const claimResult = await SheetReminderDelivery.findOneAndUpdate(
        filter,
        {
          $setOnInsert: {
            studentEmail,
            recipientSource,
            scheduledFor: new Date(),
            status: 'pending',
            attempts: 0
          }
        },
        { upsert: true, returnDocument: 'before', lean: true, includeResultMetadata: true }
      );

      const wasCreated = claimResult?.lastErrorObject?.updatedExisting === false;
      let existingDoc = claimResult?.value;

      if (!wasCreated && existingDoc) {
        if (['sent', 'skipped'].includes(existingDoc.status)) {
          summary.skipped++;
          summary.details.push({
            studentIdentifier: tracker.studentIdentifier,
            name: tracker.studentName || 'Student',
            status: 'skipped',
            reason: 'ALREADY_DELIVERED'
          });
          continue;
        }
        if (existingDoc.status === 'sending' && (Date.now() - new Date(existingDoc.lastAttemptAt || 0).getTime() < 300000)) {
          summary.skipped++;
          continue;
        }
      }

      // Mark status as 'sending'
      await SheetReminderDelivery.updateOne(
        filter,
        { $set: { status: 'sending', lastAttemptAt: new Date(), studentEmail, recipientSource }, $inc: { attempts: 1 } }
      );

      // Build HTML using emailService template
      const emailHtml = emailService.templates.buildSheetInitialReminderEmail({
        studentName: tracker.studentName || 'Student',
        sheetTitle: connection.spreadsheetName || 'Student Information',
        spreadsheetUrl: connection.spreadsheetUrl,
        missingFields: tracker.missingFields || [],
        completionPercentage: tracker.completionPercentage || 0,
        deadlineAt: connection.deadlineAt || null
      });

      try {
        const sendResult = await emailService.sendEmail({
          to: studentEmail,
          subject: `Action Required: Complete Your Information in ${connection.spreadsheetName || 'Google Sheet'}`,
          html: emailHtml
        });

        if (sendResult && (sendResult.success === true || sendResult === true)) {
          const msgId = typeof sendResult === 'object' ? sendResult.messageId : null;
          await SheetReminderDelivery.updateOne(
            filter,
            { $set: { status: 'sent', sentAt: new Date(), providerMsgId: msgId, lastError: null } }
          );

          if (typeof tracker.save === 'function') {
            await tracker.save();
          }

          summary.sent++;
          summary.details.push({
            studentIdentifier: tracker.studentIdentifier,
            name: tracker.studentName || 'Student',
            status: 'sent',
            email: studentEmail
          });
        } else {
          const errText = typeof sendResult === 'object' ? sendResult.error : 'SMTP rejected message';
          throw new Error(errText || 'SMTP rejected message');
        }
      } catch (sendErr) {
        await SheetReminderDelivery.updateOne(
          filter,
          { $set: { status: 'failed', lastError: String(sendErr.message).slice(0, 500) } }
        );

        summary.failed++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'failed',
          error: sendErr.message
        });
      }
    }

    return {
      success: true,
      message: `Initial reminders processed: ${summary.sent} sent, ${summary.failed} failed, ${summary.skipped} skipped, ${summary.completed} already completed`,
      summary
    };
  } catch (err) {
    console.error('[immediateReminderService] Sheet reminder error:', err.message);
    return { success: false, message: err.message, summary };
  }
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 2. FORM IMMEDIATE REMINDER
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * @param {string|ObjectId} formId
 * @param {object} [options]
 * @param {Array<string|ObjectId>} [options.assignmentIds] Specific assignments to process
 * @returns {Promise<{success: boolean, summary: object, message?: string}>}
 */
async function sendImmediateFormReminders(formId, options = {}) {
  const summary = {
    assigned: 0,
    completed: 0,
    incomplete: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    details: []
  };

  try {
    const form = await Form.findById(formId);
    if (!form) {
      return { success: false, message: 'Form not found', summary };
    }

    // Must be in published status — draft forms must never trigger initial reminders!
    if (form.status !== 'published') {
      return {
        success: false,
        message: 'Form is not published. Initial reminder is only triggered when published.',
        summary
      };
    }

    const settings = await loadSettings();
    if (!settings.enabled) {
      return { success: false, message: 'Global reminders are disabled', summary };
    }

    let query = { form: form._id };
    if (options.assignmentIds && Array.isArray(options.assignmentIds) && options.assignmentIds.length > 0) {
      query._id = { $in: options.assignmentIds };
    }

    let aQuery = Assignment.find(query);
    if (typeof aQuery?.populate === 'function') {
      aQuery = aQuery.populate('student');
    }
    const assignments = await aQuery;
    summary.assigned = (assignments || []).length;

    for (const assignment of assignments) {
      const student = assignment.student;
      if (!student) {
        summary.skipped++;
        continue;
      }

      // 1. Completion check: skip students who have already submitted or completed
      const isComplete = ['Submitted', 'Resubmitted', 'Verified'].includes(assignment.status);
      if (isComplete) {
        summary.completed++;
        summary.details.push({
          assignmentId: assignment._id,
          studentName: student.name,
          status: 'completed',
          reason: 'Student has already submitted the form'
        });
        continue;
      }

      summary.incomplete++;

      // 2. Assignment reminders enabled check
      if (assignment.remindersEnabled === false) {
        summary.skipped++;
        summary.details.push({
          assignmentId: assignment._id,
          studentName: student.name,
          status: 'skipped',
          reason: 'REMINDERS_DISABLED_FOR_ASSIGNMENT'
        });
        continue;
      }

      // 3. Student email preference check
      if (student.notificationPrefs && student.notificationPrefs.email === false) {
        summary.skipped++;
        summary.details.push({
          assignmentId: assignment._id,
          studentName: student.name,
          status: 'skipped',
          reason: 'STUDENT_OPTED_OUT'
        });

        try {
          await ReminderDelivery.findOneAndUpdate(
            {
              assignment: assignment._id,
              milestoneType: 'INITIAL',
              milestoneKey: 'INITIAL'
            },
            {
              $setOnInsert: {
                student: student._id,
                scheduledFor: new Date(),
                status: 'skipped',
                lastError: 'STUDENT_OPTED_OUT',
                attempts: 0
              }
            },
            { upsert: true }
          );
        } catch (_) {}
        continue;
      }

      // 4. Valid student email check
      if (!isValidEmail(student.email)) {
        summary.skipped++;
        summary.details.push({
          assignmentId: assignment._id,
          studentName: student.name,
          status: 'skipped',
          reason: 'EMAIL_UNAVAILABLE'
        });

        try {
          await ReminderDelivery.findOneAndUpdate(
            {
              assignment: assignment._id,
              milestoneType: 'INITIAL',
              milestoneKey: 'INITIAL'
            },
            {
              $setOnInsert: {
                student: student._id,
                scheduledFor: new Date(),
                status: 'skipped',
                lastError: 'EMAIL_UNAVAILABLE',
                attempts: 0
              }
            },
            { upsert: true }
          );
        } catch (_) {}
        continue;
      }

      // 5. Deduplication check: check if INITIAL has already been delivered for this assignment
      const existingDelivery = await ReminderDelivery.findOne({
        assignment: assignment._id,
        $or: [
          { milestoneType: 'INITIAL' },
          { milestoneKey: 'INITIAL' },
          { milestoneKey: 'initial' },
          { milestoneType: 'initial' }
        ]
      });

      if (existingDelivery) {
        if (existingDelivery.status === 'sent') {
          summary.skipped++;
          summary.details.push({
            assignmentId: assignment._id,
            studentName: student.name,
            status: 'skipped',
            reason: 'ALREADY_DELIVERED'
          });
          continue;
        }

        if (existingDelivery.status === 'skipped') {
          summary.skipped++;
          summary.details.push({
            assignmentId: assignment._id,
            studentName: student.name,
            status: 'skipped',
            reason: existingDelivery.lastError || 'ALREADY_SKIPPED'
          });
          continue;
        }

        if (existingDelivery.status === 'failed' && existingDelivery.attempts >= MAX_RETRIES) {
          summary.failed++;
          summary.details.push({
            assignmentId: assignment._id,
            studentName: student.name,
            status: 'failed',
            reason: 'MAX_RETRIES_EXCEEDED'
          });
          continue;
        }
      }

      // Atomic claim
      const filter = {
        assignment: assignment._id,
        milestoneType: 'INITIAL',
        milestoneKey: 'INITIAL'
      };

      const claimResult = await ReminderDelivery.findOneAndUpdate(
        filter,
        {
          $setOnInsert: {
            student: student._id,
            scheduledFor: new Date(),
            status: 'pending',
            attempts: 0
          }
        },
        { upsert: true, returnDocument: 'before', lean: true, includeResultMetadata: true }
      );

      const wasCreated = claimResult?.lastErrorObject?.updatedExisting === false;
      let existingDoc = claimResult?.value;

      if (!wasCreated && existingDoc) {
        if (['sent', 'skipped'].includes(existingDoc.status)) {
          summary.skipped++;
          summary.details.push({
            assignmentId: assignment._id,
            studentName: student.name,
            status: 'skipped',
            reason: 'ALREADY_DELIVERED'
          });
          continue;
        }
        if (existingDoc.status === 'sending' && (Date.now() - new Date(existingDoc.lastAttemptAt || 0).getTime() < 300000)) {
          summary.skipped++;
          continue;
        }
      }

      // Transition to 'sending'
      await ReminderDelivery.updateOne(
        filter,
        { $set: { status: 'sending', lastAttemptAt: new Date() }, $inc: { attempts: 1 } }
      );

      // Best-effort in-app notification
      try {
        await createNotification({
          recipient: student._id,
          title: `Action Required: ${form.title}`,
          message: `The form "${form.title}" is ready for you to complete.${assignment.dueDate ? ` Deadline: ${new Date(assignment.dueDate).toLocaleDateString()}.` : ''}`,
          type: 'assigned',
          link: STUDENT_DASHBOARD,
          relatedAssignment: assignment._id,
          relatedForm: form._id,
          skipDupeCheck: true
        });
      } catch (_) {}

      // Build email content with title, deadline, link
      const formUrl = `${CLIENT_URL}/student`;
      const emailHtml = emailService.templates.buildInitialReminderEmail({
        studentName: student.name,
        formTitle: form.title,
        dueDate: assignment.dueDate || null,
        formUrl,
        dashboardUrl: STUDENT_DASHBOARD
      });

      try {
        const sendResult = await emailService.sendEmail({
          to: student.email,
          subject: `Action Required: "${form.title}" — SUBMIVANTA`,
          html: emailHtml
        });

        if (sendResult && (sendResult.success === true || sendResult === true)) {
          const msgId = typeof sendResult === 'object' ? sendResult.messageId : null;
          await ReminderDelivery.updateOne(
            filter,
            { $set: { status: 'sent', sentAt: new Date(), providerMsgId: msgId, lastError: null } }
          );

          summary.sent++;
          summary.details.push({
            assignmentId: assignment._id,
            studentName: student.name,
            status: 'sent',
            email: student.email
          });
        } else {
          const errText = typeof sendResult === 'object' ? sendResult.error : 'SMTP rejected message';
          throw new Error(errText || 'SMTP rejected message');
        }
      } catch (sendErr) {
        await ReminderDelivery.updateOne(
          filter,
          { $set: { status: 'failed', lastError: String(sendErr.message).slice(0, 500) } }
        );

        summary.failed++;
        summary.details.push({
          assignmentId: assignment._id,
          studentName: student.name,
          status: 'failed',
          error: sendErr.message
        });
      }
    }

    return {
      success: true,
      message: `Initial form reminders processed: ${summary.sent} sent, ${summary.failed} failed, ${summary.skipped} skipped, ${summary.completed} already completed`,
      summary
    };
  } catch (err) {
    console.error('[immediateReminderService] Form reminder error:', err.message);
    return { success: false, message: err.message, summary };
  }
}

/**
 * Get unified reminder statistics for a Google Sheet connection.
 */
async function getSheetReminderStats(connectionId) {
  const query = SheetReminderDelivery.find({ connection: connectionId });
  const deliveries = (typeof query?.lean === 'function') ? await query.lean() : await query;
  let initialPending = 0;
  let initialSent = 0;
  let deadlineSent = 0;
  let overdueSent = 0;
  let failed = 0;
  let skipped = 0;
  const skipReasons = {};

  for (const d of deliveries) {
    const isInitial = d.milestoneType === 'INITIAL' || d.milestoneKey === 'INITIAL' || d.milestoneKey === 'initial';
    const isDeadline = d.milestoneType === 'BEFORE_24H' || d.milestoneType === 'BEFORE_1H' || d.milestoneType === 'sheet_reminder';
    const isOverdue = d.milestoneType === 'OVERDUE_24H' || d.milestoneType === 'sheet_overdue';

    if (d.status === 'pending' || d.status === 'sending') {
      if (isInitial) initialPending++;
    } else if (d.status === 'sent') {
      if (isInitial) initialSent++;
      else if (isDeadline) deadlineSent++;
      else if (isOverdue) overdueSent++;
    } else if (d.status === 'failed') {
      failed++;
    } else if (d.status === 'skipped') {
      skipped++;
      const reason = d.lastError || 'SKIPPED';
      skipReasons[reason] = (skipReasons[reason] || 0) + 1;
    }
  }

  return {
    initialPending,
    initialSent,
    deadlineSent,
    overdueSent,
    sent: initialSent + deadlineSent + overdueSent,
    failed,
    skipped,
    skipReasons,
    totalDeliveries: deliveries.length
  };
}

/**
 * Get unified reminder statistics for a Form.
 */
async function getFormReminderStats(formId) {
  const aQuery = Assignment.find({ form: formId });
  const selectedQuery = (typeof aQuery?.select === 'function') ? aQuery.select('_id') : aQuery;
  const assignments = (typeof selectedQuery?.lean === 'function') ? await selectedQuery.lean() : await selectedQuery;
  const assignmentIds = (assignments || []).map(a => a._id);
  const dQuery = ReminderDelivery.find({ assignment: { $in: assignmentIds } });
  const deliveries = (typeof dQuery?.lean === 'function') ? await dQuery.lean() : await dQuery;

  let initialPending = 0;
  let initialSent = 0;
  let deadlineSent = 0;
  let overdueSent = 0;
  let failed = 0;
  let skipped = 0;
  const skipReasons = {};

  for (const d of deliveries) {
    const isInitial = d.milestoneType === 'INITIAL' || d.milestoneKey === 'INITIAL' || d.milestoneKey === 'initial';
    const isDeadline = d.milestoneType === 'BEFORE_24H' || d.milestoneType === 'BEFORE_1H' || d.milestoneType === 'deadline_reminder';
    const isOverdue = d.milestoneType === 'OVERDUE_24H' || d.milestoneType === 'overdue';

    if (d.status === 'pending' || d.status === 'sending') {
      if (isInitial) initialPending++;
    } else if (d.status === 'sent') {
      if (isInitial) initialSent++;
      else if (isDeadline) deadlineSent++;
      else if (isOverdue) overdueSent++;
    } else if (d.status === 'failed') {
      failed++;
    } else if (d.status === 'skipped') {
      skipped++;
      const reason = d.lastError || 'SKIPPED';
      skipReasons[reason] = (skipReasons[reason] || 0) + 1;
    }
  }

  return {
    initialPending,
    initialSent,
    deadlineSent,
    overdueSent,
    sent: initialSent + deadlineSent + overdueSent,
    failed,
    skipped,
    skipReasons,
    totalDeliveries: deliveries.length
  };
}

module.exports = {
  sendImmediateSheetReminders,
  sendImmediateFormReminders,
  getSheetReminderStats,
  getFormReminderStats,
  resolveTrackerEmail
};
