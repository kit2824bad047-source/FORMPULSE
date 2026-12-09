const cron = require('node-cron');
const mongoose = require('mongoose');
const GoogleSheetConnection = require('../models/GoogleSheetConnection');
const StudentSheetTracking = require('../models/StudentSheetTracking');
const SheetReminderDelivery = require('../models/SheetReminderDelivery');
const ReminderSettings = require('../models/ReminderSettings');
const { resolveStudentEmail } = require('../utils/emailResolver');
const emailService = require('../services/emailService');
const { escapeHtml } = require('../utils/htmlHelper');

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const STALE_SENDING_MS = 5 * 60 * 1000;
const MAX_RETRIES = 3;

let _isRunning = false;

async function loadSettings() {
  try {
    const doc = await ReminderSettings.findOne({ _singleton: 'global' }).lean();
    return {
      enabled: doc ? Boolean(doc.enabled) : true,
      hoursBeforeReminders: doc?.hoursBeforeReminders?.length > 0 ? doc.hoursBeforeReminders : [48, 24],
      overdueReminderDays: doc?.overdueReminderDays?.length > 0 ? doc.overdueReminderDays : [1, 3]
    };
  } catch (err) {
    return { enabled: true, hoursBeforeReminders: [48, 24], overdueReminderDays: [1, 3] };
  }
}

async function claimMilestone(connectionId, studentIdentifier, studentEmail, milestoneType, milestoneKey, scheduledFor) {
  const filter = { connection: connectionId, studentIdentifier, milestoneType, milestoneKey };
  
  const result = await SheetReminderDelivery.findOneAndUpdate(
    filter,
    {
      $setOnInsert: {
        studentEmail,
        scheduledFor,
        status: 'pending',
        attempts: 0
      }
    },
    { upsert: true, returnDocument: 'before', lean: true, includeResultMetadata: true }
  );

  const wasCreated = result?.lastErrorObject?.updatedExisting === false;
  if (wasCreated) return { action: 'claimed', doc: result.value };

  const existing = result.value;
  if (!existing) return { action: 'skip' };

  if (['sent', 'skipped'].includes(existing.status)) return { action: 'already_sent' };
  
  const age = existing.lastAttemptAt 
    ? Date.now() - new Date(existing.lastAttemptAt).getTime() 
    : Date.now() - new Date(existing.createdAt || 0).getTime();

  if (existing.status === 'pending' && age > STALE_SENDING_MS) {
    const reclaimed = await SheetReminderDelivery.findOneAndUpdate(
      { ...filter, status: 'pending' },
      { $set: { status: 'sending', lastAttemptAt: new Date() } },
      { returnDocument: 'after', lean: true }
    );
    if (reclaimed) return { action: 'claimed', doc: reclaimed };
  }

  if (existing.status === 'sending' && age > STALE_SENDING_MS) {
    const reclaimed = await SheetReminderDelivery.findOneAndUpdate(
      { ...filter, status: 'sending', lastAttemptAt: { $lt: new Date(Date.now() - STALE_SENDING_MS) } },
      { $set: { status: 'sending', lastAttemptAt: new Date(), lastError: 'Reclaimed stale sending doc' } },
      { returnDocument: 'after', lean: true }
    );
    if (reclaimed) return { action: 'claimed', doc: reclaimed };
  }

  if (existing.status === 'failed' && existing.attempts < MAX_RETRIES) {
    const reclaimed = await SheetReminderDelivery.findOneAndUpdate(
      { ...filter, status: 'failed', attempts: existing.attempts },
      { $set: { status: 'sending', lastAttemptAt: new Date() } },
      { returnDocument: 'after', lean: true }
    );
    if (reclaimed) return { action: 'retry', doc: reclaimed };
  }

  return { action: 'skip' };
}

const runGoogleSheetReminders = async () => {
  if (_isRunning) {
    console.log('[googleSheetReminderJob] ⏭ Skipping — previous run still active');
    return;
  }
  if (mongoose.connection.readyState !== 1) {
    console.warn('[googleSheetReminderJob] ⚠️ MongoDB not ready. Skipping run.');
    return;
  }

  _isRunning = true;
  const startTime = Date.now();
  let sentCount = 0;
  let skippedCount = 0;
  let failuresCount = 0;
  let eligibleCount = 0;

  try {
    console.log('[googleSheetReminderJob] 🔔 Google Sheet reminder scan started');

    const settings = await loadSettings();
    if (!settings.enabled) {
      console.log('[googleSheetReminderJob] ⏸ Global reminders disabled. Stopping Google Sheet reminders.');
      return;
    }

    // Active connections where status is ACTIVE and syncEnabled is true
    const activeConnections = await GoogleSheetConnection.find({ 
      status: 'ACTIVE', 
      syncEnabled: true, 
      lastSyncStatus: 'SUCCESS' 
    });
    const connectionIds = activeConnections.map(c => c._id);
    if (connectionIds.length === 0) return;

    // Calculate milestone offsets
    // Example: [48, 24] -> First reminder at +48h, Second at +72h
    const hoursDesc = [...settings.hoursBeforeReminders].sort((a,b) => b - a);
    // maxHoursMs: how far before the deadline the earliest reminder fires.
    // Used here only for documentation purposes; the actual milestone selection
    // on the per-tracker loop below uses hoursDesc directly.
    const maxHoursMs = Math.max(...hoursDesc) * MS_PER_HOUR;
    const daysAsc = [...settings.overdueReminderDays].sort((a,b) => a - b);

    // Find eligible students (Incomplete)
    // We remove the studentEmail requirement here so we can attempt fallback
    const incompleteTrackers = await StudentSheetTracking.find({
      connectionId: { $in: connectionIds },
      status: { $ne: 'COMPLETE' },
      completionPercentage: { $lt: 100 }
    }).populate('connectionId');

    eligibleCount = incompleteTrackers.length;
    console.log(`[googleSheetReminderJob] Students eligible: ${eligibleCount}`);

    const now = Date.now();

    for (const tracker of incompleteTrackers) {
      const connection = tracker.connectionId;
      if (!connection || connection.status !== 'ACTIVE' || !connection.syncEnabled) continue;

      if (!connection.deadlineAt) {
        skippedCount++;
        continue; // No explicit deadline set for this sheet
      }

      const deadlineMs = new Date(connection.deadlineAt).getTime();
      let milestoneToProcess = null;

      // 1. Check Overdue (Past actual deadline)
      if (now > deadlineMs) {
        for (const days of [...daysAsc].reverse()) {
          const fireAtMs = deadlineMs + days * MS_PER_DAY;
          if (now >= fireAtMs) {
            milestoneToProcess = { type: 'sheet_overdue', key: `d${days}`, scheduledFor: new Date(fireAtMs) };
            break; // Process the most recent overdue
          }
        }
      }

      // 2. Check Standard Reminders (Before deadline)
      if (!milestoneToProcess && now < deadlineMs) {
        for (const hours of hoursDesc) { // e.g. [48, 24]
          const fireAtMs = deadlineMs - hours * MS_PER_HOUR;
          if (now >= fireAtMs) {
            milestoneToProcess = { type: 'sheet_reminder', key: `h${hours}`, scheduledFor: new Date(fireAtMs) };
            break; // Process the reminder that just passed
          }
        }
      }

      if (!milestoneToProcess) {
        skippedCount++;
        continue; // Not yet time for any reminder
      }

      // 3. Resolve Email Fallback
      const resolvedEmail = await resolveStudentEmail(tracker.studentEmail, tracker.studentIdentifier);

      if (!resolvedEmail || !resolvedEmail.includes('@')) {
        // Skip with EMAIL_UNAVAILABLE
        console.log(`[googleSheetReminderJob] ⏭ Skipping ${tracker.studentIdentifier} — EMAIL_UNAVAILABLE`);
        skippedCount++;
        continue;
      }

      // Attempt to claim
      const claim = await claimMilestone(
        connection._id, tracker.studentIdentifier, resolvedEmail, 
        milestoneToProcess.type, milestoneToProcess.key, milestoneToProcess.scheduledFor
      );

      if (['already_sent', 'skip'].includes(claim.action)) {
        skippedCount++;
        continue;
      }

      // Mark sending
      await SheetReminderDelivery.updateOne(
        { connection: connection._id, studentIdentifier: tracker.studentIdentifier, milestoneType: milestoneToProcess.type, milestoneKey: milestoneToProcess.key },
        { $set: { status: 'sending', lastAttemptAt: new Date() }, $inc: { attempts: 1 } }
      );

      const missingList = tracker.missingFields.map(f => `- ${f}`).join('\n');
      const studentName = tracker.studentName || 'Student';

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
          <p>Hello ${escapeHtml(studentName)},</p>
          <p>Your student information in the Google Sheet is incomplete.</p>
          <p><strong>Current completion:</strong><br/>${tracker.completionPercentage}%</p>
          <p><strong>Missing information:</strong><br/>
            ${escapeHtml(missingList)}
          </p>
          <p>Please complete the missing information in the Google Sheet:</p>
          <p>
            <a href="${connection.spreadsheetUrl}" style="display: inline-block; padding: 10px 15px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">
              Open Google Sheet
            </a>
          </p>
          <p>Thank you,<br/>SUBMIVANTA Notifications</p>
        </div>
      `;

      try {
        const result = await emailService.sendEmail({
          to: resolvedEmail,
          subject: 'Action Required: Complete Your Student Information',
          html: emailHtml
        });

        if (result.success) {
          await SheetReminderDelivery.updateOne(
            { connection: connection._id, studentIdentifier: tracker.studentIdentifier, milestoneType: milestoneToProcess.type, milestoneKey: milestoneToProcess.key },
            { $set: { status: 'sent', sentAt: new Date(), providerMsgId: result.messageId, lastError: null } }
          );
          
          tracker.lastReminderSentAt = new Date();
          tracker.reminderCount += 1;
          await tracker.save();

          sentCount++;
        } else {
          throw new Error(result.error);
        }
      } catch (err) {
        failuresCount++;
        await SheetReminderDelivery.updateOne(
          { connection: connection._id, studentIdentifier: tracker.studentIdentifier, milestoneType: milestoneToProcess.type, milestoneKey: milestoneToProcess.key },
          // $inc: attempts is critical — without it retries are never exhausted
          { $set: { status: 'failed', lastError: String(err.message).slice(0, 500) }, $inc: { attempts: 1 } }
        );
      }
    }

    console.log(`[googleSheetReminderJob] Emails sent: ${sentCount}`);
    console.log(`[googleSheetReminderJob] Skipped: ${skippedCount}`);
    console.log(`[googleSheetReminderJob] Failures: ${failuresCount}`);
  } catch (error) {
    console.error('[googleSheetReminderJob] 💥 Fatal error:', error.message);
  } finally {
    _isRunning = false;
  }
};

const startGoogleSheetReminderJob = () => {
  const schedule = process.env.GOOGLE_SHEET_REMINDER_CRON || '*/15 * * * *'; // Run every 15 mins for precision
  console.log(`[googleSheetReminderJob] ⏰ Scheduler starting — cron: "${schedule}"`);
  return cron.schedule(schedule, runGoogleSheetReminders, { scheduled: true });
};

module.exports = {
  startGoogleSheetReminderJob,
  runGoogleSheetReminders
};
