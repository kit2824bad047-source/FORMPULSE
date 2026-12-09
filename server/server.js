// Load environment variables FIRST — before any other require()
require('dotenv').config();

const mongoose    = require('mongoose');
const app         = require('./app');
const connectDB   = require('./config/db');

// Background services
const { startReminderJob } = require('./jobs/reminderJob');
const { startGoogleSheetAutoSyncJob } = require('./jobs/googleSheetAutoSyncJob');
const { startGoogleSheetReminderJob } = require('./jobs/googleSheetReminderJob');
const { verifyConnection } = require('./services/emailService');

// ─── Start server ─────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 5000;
let server;
let reminderCron;
let googleSheetAutoSyncCron;
let googleSheetReminderCron;

connectDB()
  .then(async () => {
    server = app.listen(PORT, () => {
      console.log(`✅ Server running on http://localhost:${PORT}`);
      console.log(`   Health → http://localhost:${PORT}/api/health`);
    });

    // Verify SMTP connectivity — non-blocking, logs a warning if not configured
    await verifyConnection();

    // Start the deadline/overdue reminder scheduler
    reminderCron = startReminderJob();
    
    // Start Google Sheet background sync and reminders
    googleSheetAutoSyncCron = startGoogleSheetAutoSyncJob();
    googleSheetReminderCron = startGoogleSheetReminderJob();
  })
  .catch((err) => {
    console.error('❌ Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });

// ─── Graceful shutdown ────────────────────────────────────────────────────────

const shutdown = async (signal) => {
  console.log(`\n[shutdown] ${signal} received — closing server gracefully…`);

  if (reminderCron) {
    reminderCron.stop();
    console.log('[shutdown] Reminder scheduler stopped.');
  }

  if (googleSheetAutoSyncCron) {
    googleSheetAutoSyncCron.stop();
    console.log('[shutdown] Google Sheet auto-sync scheduler stopped.');
  }

  if (googleSheetReminderCron) {
    googleSheetReminderCron.stop();
    console.log('[shutdown] Google Sheet reminder scheduler stopped.');
  }

  // Stop accepting new connections
  if (server) {
    server.close(() => console.log('[shutdown] HTTP server closed.'));
  }

  try {
    await mongoose.connection.close();
    console.log('[shutdown] MongoDB connection closed.');
  } catch (err) {
    console.error('[shutdown] Error closing MongoDB:', err.message);
  }

  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

// Catch unhandled promise rejections (prevents silent failures)
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});
