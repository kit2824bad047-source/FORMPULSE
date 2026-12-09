# Reminder System Test Suite

This directory contains automated tests for the SUBMIVANTA reminder system. 

## Structure

- `/unit/`: Isolated unit tests testing specific logic modules.
- `/integration/`: Tests that involve mocked databases to verify cross-module behaviors like duplication prevention.

## Test Areas Covered

### 1. Email Resolution (`emailResolution.test.js`)
Tests priority fallback when resolving a student's email:
- Google Sheet email (if valid)
- SUBMIVANTA roster email
- SUBMIVANTA user profile email
- Handles invalid/unavailable emails securely (returns `null`).

### 2. Notification Preferences (`notificationPreference.test.js`)
Verifies user opt-out and preference settings for reminders:
- Disables email sending if `notificationPrefs.email` is false.
- Disables in-app notifications if `notificationPrefs.inApp` is false.
- Retains safe default behavior when custom messages are empty.

### 3. Deadline Calculations (`deadlineCalculation.test.js`)
Validates deadline logic mapping:
- Translates `hoursBeforeReminders = [48, 24]` to execute at `deadline - 48h` and `deadline - 24h`.
- Does NOT treat hours cumulatively (e.g., 48+24=72).
- Verifies catch-up reminder logic computes ACTUAL remaining time dynamically when the scheduler wakes up late.
- Gracefully handles passed, missing, or far-future due dates.

### 4. Duplicate Prevention (`duplicatePrevention.test.js`)
Integration test ensuring multiple parallel invocations or restarts don't send duplicate reminders for the same milestone:
- Validates atomic database claim (`findOneAndUpdate` with `upsert`).
- Simulates worker crashes (pending/sending staleness).

### 5. Quiet Hours (`quietHours.test.js`)
Tests deferral logic when the current time crosses the institution's quiet hours bounds (e.g., 21:00 to 07:00).
- Handled via `moment-timezone`.

### 6. Extra Channels and Partial Failure (`extraChannels.test.js`)
- Returns `not_configured` if a channel provider is missing rather than falsely indicating success.
- Retains individual success/fail states for multi-channel dispatches (e.g., Email sent, In-App failed).

### 7. Escalation Reminders (`escalation.test.js`)
- Evaluates recipient resolution for HOD, Faculty, Admin, and Student targets.
- Properly utilizes fallback models (e.g., mapping a student's department to an admin).

### 8. Manual Reminders (`manualReminder.test.js`)
- Simulates the faculty dashboard "Remind" action.
- Exercises cooldown enforcement and missing-email edge cases.
- Validates the JSON responses map channel outcomes accurately (Sent, Failed, Skipped, etc.).

### 9. Google Sheet Reminders (`googleSheetReminders.test.js`)
- Validates HTML escaping for potentially malicious student names and missing fields, avoiding XSS in reminder emails.

### 10. API Route Validation (`apiRoutes.test.js`)
- Statically guarantees critical `/api/admin/reminders/*` API boundaries are mounted properly.

### 11. Log Filters (`logFilters.test.js`)
- Tests admin delivery log filtering constraints (date ranges, channels, status, limits) to protect DB query fidelity.

## Running the Tests

Ensure you're in the `server` directory and run:

```bash
npm run test
```
