# 06. Module Description

The SUBMIVANTA system is divided into functional modules catering to specific roles and background processes.

## 1. Admin Module
The Admin module handles system-wide configuration and monitoring.
- **Dashboard Overview**: Displays key performance indicators (KPIs) like total user counts (students, faculty) and system health.
- **User Management**: Admins can view, edit, and delete user accounts. They manage faculty access and ensure role integrity.
- **Student Roster Management**: Allows bulk import and management of the institutional student list.
- **Global Reminder Settings**: Admins configure default reminder cadences (e.g., how many days before a deadline to send a reminder).
- **Delivery Logs**: A centralized table displaying the success or failure of all dispatched reminders (emails).

## 2. Faculty Module
The Faculty module is the primary workspace for form creation and tracking.
- **Form Builder**: A dynamic UI to create custom forms with various input types (text, multiple-choice, date).
- **Assignment Management**: Faculty can assign forms to specific students, setting strict due dates.
- **Response Review**: Faculty can review submitted forms and mark them as "Verified" or request "Corrections."
- **Google Sheet Integration**: Faculty can authenticate and link external Google Sheets. The system parses the sheet headers, maps them to student identifiers (emails/IDs), and highlights missing data rows.
- **Analytics & Tracking**: Real-time progress bars showing completion rates for assigned forms and connected sheets.

## 3. Student Module
The Student module focuses strictly on tasks requiring student action.
- **My Tasks Dashboard**: Displays assigned forms grouped by status (Not Started, Correction Required).
- **Form Filler**: A focused interface for students to fill out assigned forms. Includes the ability to save drafts before final submission.
- **Notifications**: An in-app notification center that alerts students about new assignments, impending deadlines, and overdue tasks.
- **Profile Settings**: Allows students to manage basic profile details.

## 4. Background (Reminder) Module
An autonomous module driven by Node.js cron jobs.
- **Deadline-Based Schedulers**: Jobs that scan the `Assignments` collection daily to calculate if a reminder milestone (e.g., 2 days before due) has been reached.
- **Sheet Sync Engine**: Periodically fetches data from connected Google Sheets, compares it against the student roster, and updates tracking metrics.
- **Delivery Engine**: Interfaces with the email service to dispatch notifications. It creates logs in the `ReminderDelivery` collection, preventing duplicate reminders through status checks.
