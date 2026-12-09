const cron = require('node-cron');
const mongoose = require('mongoose');
const GoogleSheetConnection = require('../models/GoogleSheetConnection');
const { syncGoogleSheet } = require('../services/googleSheetSyncEngine');

// Delay helper to respect Google API rate limits and quotas
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Overlap guard to prevent concurrent execution of the background job
let _isSyncJobRunning = false;

/**
 * Runs the automatic synchronization job for all active Google Sheet connections.
 * 
 * Guarantees:
 * - Only synchronizes active connections (syncEnabled: true).
 * - Avoids overlapping sync jobs.
 * - Prevents one failed spreadsheet from halting or affecting other spreadsheets.
 * - Respects Google API quotas through batch reads and throttled sequential processing.
 * - Never destroys previous tracking records on failure.
 */
const runGoogleSheetAutoSync = async () => {
  // 1. Guard against overlapping executions
  if (_isSyncJobRunning) {
    console.log('[googleSheetAutoSyncJob] ⏭ Skipping run — previous sync job is still in progress.');
    return { skipped: true, reason: 'Already running' };
  }

  // 2. Ensure database is connected
  if (mongoose.connection.readyState !== 1) {
    console.warn('[googleSheetAutoSyncJob] ⚠️ MongoDB is not connected. Skipping sync cycle.');
    return { skipped: true, reason: 'MongoDB not connected' };
  }

  _isSyncJobRunning = true;
  const startTime = Date.now();
  console.log('[googleSheetAutoSyncJob] 🔄 Starting automatic Google Sheet synchronization cycle...');

  let successCount = 0;
  let failCount = 0;
  let skippedCount = 0;

  try {
    // 3. Query ONLY active connections (status: ACTIVE and syncEnabled: true)
    const activeConnections = await GoogleSheetConnection.find({ 
      status: 'ACTIVE', 
      syncEnabled: true 
    })
      .select('_id spreadsheetName selectedSheetName facultyId lastSyncStatus')
      .sort({ updatedAt: 1 })
      .lean();

    if (!activeConnections || activeConnections.length === 0) {
      console.log('[googleSheetAutoSyncJob] ℹ️ No active Google Sheet connections found to synchronize.');
      return { total: 0, succeeded: 0, failed: 0, skipped: 0 };
    }

    console.log(`[googleSheetAutoSyncJob] 📋 Found ${activeConnections.length} active connection(s) to synchronize.`);

    // 4. Iterate through connections sequentially to respect Google API quotas
    for (let i = 0; i < activeConnections.length; i++) {
      const conn = activeConnections[i];
      const connLabel = conn.spreadsheetName 
        ? `"${conn.spreadsheetName}" (${conn.selectedSheetName})`
        : `Connection ${conn._id}`;

      try {
        console.log(`[googleSheetAutoSyncJob] [${i + 1}/${activeConnections.length}] Syncing ${connLabel}...`);
        
        // Execute sync with idempotency and safety guarantees
        const result = await syncGoogleSheet(conn._id);

        if (result && result.skipped) {
          skippedCount++;
          console.log(`[googleSheetAutoSyncJob] ⏭ Skipped ${connLabel}: ${result.reason}`);
        } else {
          successCount++;
          console.log(`[googleSheetAutoSyncJob] ✅ Successfully synced ${connLabel} (${result.studentsProcessed} students processed).`);
        }
      } catch (connErr) {
        // Individual spreadsheet failure MUST NOT stop or crash other spreadsheets
        failCount++;
        console.error(`[googleSheetAutoSyncJob] ❌ Error syncing ${connLabel}: ${connErr.message}`);
        console.log(`[googleSheetAutoSyncJob] ℹ️ Previous tracking data preserved for ${connLabel}. Continuing with remaining spreadsheets.`);
      }

      // Throttle delay between spreadsheets to respect Google API rate limits (e.g. 500ms)
      if (i < activeConnections.length - 1) {
        await sleep(500);
      }
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`[googleSheetAutoSyncJob] 🏁 Sync cycle finished in ${duration}s. Success: ${successCount}, Failed: ${failCount}, Skipped: ${skippedCount}`);

    return {
      total: activeConnections.length,
      succeeded: successCount,
      failed: failCount,
      skipped: skippedCount,
      durationSeconds: duration
    };
  } catch (fatalErr) {
    console.error('[googleSheetAutoSyncJob] 💥 Fatal unexpected error in sync job:', fatalErr.message);
  } finally {
    _isSyncJobRunning = false;
  }
};

/**
 * Initializes the node-cron scheduler for periodic Google Sheet synchronization.
 * Default schedule: Every 15 minutes ('* /15 * * * *')
 */
const startGoogleSheetAutoSyncJob = () => {
  const schedule = process.env.GOOGLE_SHEET_SYNC_CRON || '*/15 * * * *';
  console.log(`[googleSheetAutoSyncJob] ⏰ Scheduler initialized — cron: "${schedule}" (Every 15 minutes)`);
  return cron.schedule(schedule, runGoogleSheetAutoSync, { scheduled: true });
};

module.exports = {
  runGoogleSheetAutoSync,
  startGoogleSheetAutoSyncJob
};
