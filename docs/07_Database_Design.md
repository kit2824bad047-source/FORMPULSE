# 07. Database Design

SUBMIVANTA utilizes MongoDB, a NoSQL document database, with Mongoose as the Object Data Modeling (ODM) library.

## Core Collections & Models

### 1. `User`
Stores authentication and profile data for all users.
- **Fields**: `name`, `email`, `password` (hashed), `role` (enum: 'admin', 'faculty', 'student'), `createdAt`.
- **Indexes**: Unique index on `email`.

### 2. `Form`
Represents the template created by Faculty.
- **Fields**: `title`, `description`, `fields` (Array of schema objects defining type, label, required status), `createdBy` (Ref: User), `status` (published, draft, closed).

### 3. `Assignment`
Links a `Form` to a specific `Student`.
- **Fields**: `form` (Ref: Form), `student` (Ref: User), `faculty` (Ref: User), `dueDate`, `status` (Not Started, Submitted, Correction Required, Resubmitted, Verified).
- **Purpose**: Tracks individual progress.

### 4. `Submission`
Contains the actual data submitted by a student for an Assignment.
- **Fields**: `assignment` (Ref: Assignment), `student` (Ref: User), `form` (Ref: Form), `data` (Map/Object containing field responses), `isDraft` (Boolean).

### 5. `ReminderSettings`
Global or Faculty-specific configuration for automated reminders.
- **Fields**: `enabled` (Boolean), `hoursBeforeReminders` (Array of numbers, e.g., [48, 24]), `overdueReminderDays` (Array of numbers, e.g., [1, 3, 7]).

### 6. `ReminderDelivery` & `ManualReminderLog`
Tracks the history and status of sent reminders.
- **Fields**: `assignment` (Ref: Assignment), `student` (Ref: User), `status` (pending, sent, failed), `channel` (email, in_app), `error` (String).
- **Purpose**: Used for admin auditing and to prevent duplicate reminders.

### 7. Google Sheet Tracking Models
- **`GoogleSheetConnection`**: Stores configuration (Spreadsheet ID, mapped columns, faculty owner).
- **`StudentSheetTracking`**: Caches the status of a specific student's completion on a connected sheet.
- **`SheetReminderDelivery`**: Tracks reminders specifically dispatched for missing sheet data.

### 8. `Notification`
Handles in-app alerts for users.
- **Fields**: `recipient` (Ref: User), `title`, `message`, `type` (assigned, verified, deadline_reminder, etc.), `read` (Boolean), `link`.

## Conceptual Relationship Map

```
User (Faculty) 1 ----- * Form
User (Faculty) 1 ----- * GoogleSheetConnection
User (Admin)   1 ----- 1 ReminderSettings

Form 1 ----- * Assignment
User (Student) 1 ----- * Assignment

Assignment 1 ----- 1 Submission
Assignment 1 ----- * ReminderDelivery

GoogleSheetConnection 1 ----- * StudentSheetTracking
```
