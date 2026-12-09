# 10. Reminder System

The Reminder System is a core automation feature of SUBMIVANTA, designed to eliminate manual follow-ups for pending forms and incomplete information.

## Architecture & Components

The system relies on background processes utilizing `node-cron` to execute periodic checks independently of HTTP requests.

### 1. Automated Assignment Reminders (`reminderJob.js`)
This job runs on a daily schedule.
1. **Scanning**: It queries the `Assignment` collection for all records where `status` is 'Not Started' or 'Correction Required', and a `dueDate` is present.
2. **Milestone Calculation**: It calculates the difference between the current time and the `dueDate`.
3. **Threshold Check**: It compares the time difference against the thresholds defined in `ReminderSettings` (e.g., 48 hours before, 1 day overdue).
4. **Duplicate Prevention**: Before sending, it checks the `ReminderDelivery` collection to ensure a reminder for that specific milestone hasn't already been sent.
5. **Dispatch**: If eligible, it calls the `emailService` to dispatch an email and creates an In-App `Notification`.

### 2. Automated Google Sheet Reminders (`googleSheetReminderJob.js`)
This job handles reminders for external tracking.
1. It queries `StudentSheetTracking` for records marked as incomplete.
2. It evaluates configured reminder frequencies (e.g., send every 3 days if still missing).
3. It dispatches emails specifying exactly which columns/fields are missing in the Google Sheet.

### 3. Manual Reminders
Faculty can bypass the automated schedule and manually trigger a reminder via the dashboard. This action is processed immediately via the API and logged in the `ManualReminderLog` to prevent spamming.

## Delivery Tracking
Every attempted reminder results in a log entry (Status: `pending`, `sent`, or `failed`). Admins can view these logs in the Delivery Log table. If an external service (SMTP) fails, the failure reason is recorded for troubleshooting.
