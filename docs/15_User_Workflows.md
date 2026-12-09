# 15. User Workflows

This document outlines the core operational workflows within the SUBMIVANTA system.

## WORKFLOW 1: Admin manages users
- **Actor**: Admin
- **Input**: Admin navigates to User Management, imports a CSV roster, or creates a single user account.
- **Process**: The system hashes the password, inserts records into the `User` and `StudentRoster` collections.
- **Output**: The new user can log in with the assigned role.

## WORKFLOW 2: Faculty creates a form
- **Actor**: Faculty
- **Input**: Faculty uses the Form Builder, inputs title, description, and dynamic fields (text, date, select).
- **Process**: The system validates the schema and saves a new document in the `Form` collection linked to the faculty's ID.
- **Output**: A new form template is available for assignment.

## WORKFLOW 3: Faculty assigns a form
- **Actor**: Faculty
- **Input**: Faculty selects a Form, chooses target students (from roster), and sets a strict Due Date.
- **Process**: The system iterates through the selected students, creating individual `Assignment` records.
- **Output**: Assignments appear on students' dashboards; in-app notifications are generated.

## WORKFLOW 4: Student completes a form
- **Actor**: Student
- **Input**: Student clicks an assigned form, fills out the required inputs, and clicks Submit.
- **Process**: The system saves the payload to the `Submission` collection and updates the `Assignment` status to "Submitted".
- **Output**: Faculty sees the updated status on their tracking dashboard.

## WORKFLOW 5: Faculty reviews submission
- **Actor**: Faculty
- **Input**: Faculty reviews student data and clicks "Verify" or "Request Correction".
- **Process**: The `Assignment` status updates to "Verified" or "Correction Required".
- **Output**: Student is notified of the outcome; progress bars on the faculty dashboard update.

## WORKFLOW 6: Automatic reminder
- **Actor**: System (Cron Job)
- **Input**: Current date/time vs Assignment `dueDate`.
- **Process**: The `reminderJob` detects a milestone (e.g., 24h before due). It checks `ReminderDelivery` for duplicates. If none, it triggers `emailService`.
- **Output**: Student receives an email; a log is created in `ReminderDelivery`.

## WORKFLOW 7: Manual reminder
- **Actor**: Faculty
- **Input**: Faculty clicks "Remind" on a specific pending assignment.
- **Process**: API receives request, bypasses cron schedule, dispatches email immediately, logs to `ManualReminderLog`.
- **Output**: Student receives an email immediately.

## WORKFLOW 8: Google Sheet tracking
- **Actor**: System (Sync Engine)
- **Input**: Configured Google Sheet ID.
- **Process**: `googleSheetAutoSyncJob` reads sheet rows, matches emails to `StudentRoster`, detects empty mandatory columns.
- **Output**: Updates `StudentSheetTracking` database; updates Faculty KPI dashboards.

## WORKFLOW 9: Google Sheet reminder
- **Actor**: System (Cron Job)
- **Input**: Incomplete `StudentSheetTracking` records.
- **Process**: Identifies specific missing columns, constructs a targeted email detailing missing fields, dispatches via SMTP.
- **Output**: Student receives contextual email; logged in `SheetReminderDelivery`.

## WORKFLOW 10: Admin monitors delivery
- **Actor**: Admin
- **Input**: Admin opens Delivery Logs dashboard.
- **Process**: Frontend fetches paginated data from `/api/admin/reminders/log`.
- **Output**: Admin views a table of sent/failed emails and can click "Retry" on failed deliveries.
