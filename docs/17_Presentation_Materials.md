# SUBMIVANTA: Final-Year Project Presentation Materials

## 1. Complete 26-Slide Presentation Structure & Speaker Notes

### SLIDE 1 — TITLE
**SUBMIVANTA**
*An Automated Student Information Collection and Response Tracking System for Educational Institutions*

**Presented by:**
[Student Name]
[Register Number]

**Guided by:**
[Guide Name]

**Department:** Artificial Intelligence and Data Science  
**Institution:** [College Name]  
**Academic Year:** 2026–2027  

> **Speaker Notes:** "Good morning respected professors and jury members. I am [Name], and today I will be presenting my final year project, SUBMIVANTA, an automated student information collection and response tracking system, developed under the guidance of [Guide Name]."

---

### SLIDE 2 — INTRODUCTION
- Traditional methods rely on spreadsheets, scattered forms, and manual emails.
- These methods cause difficulties in:
  - Collecting complete information
  - Monitoring student responses
  - Identifying missing fields
  - Following up with students
  - Maintaining centralized records
- **SUBMIVANTA** provides a unified, centralized platform for seamless information management.

> **Speaker Notes:** "Educational institutions frequently struggle with data collection. Because data is scattered across emails, spreadsheets, and basic forms, tracking who has submitted what—and following up with them—is incredibly tedious. SUBMIVANTA centralizes this entire process."

---

### SLIDE 3 — PROBLEM STATEMENT
**The Existing Challenges:**
1. Manual data collection
2. Incomplete responses
3. Difficult response tracking
4. Repeated manual reminders
5. Scattered information
6. Limited visibility for faculty
7. Spreadsheet-based tracking difficulties
8. Delayed identification of missing information

**Core Problem:**
*“How can student information collection and response tracking be automated while giving faculty and administrators real-time visibility?”*

> **Speaker Notes:** "The core problem we identified is the manual nature of follow-ups. Faculty spend hours cross-referencing sheets to find out who hasn't submitted a document, and then individually email them. Our problem statement focuses on automating this tracking and reminder workflow."

---

### SLIDE 4 — EXISTING SYSTEM
**Workflow:**
Faculty ➔ Excel/Forms ➔ Students ➔ Faculty checks manually ➔ Identify missing ➔ Email students ➔ Update sheet

**Limitations:**
- Manual monitoring
- Repetitive follow-up
- Difficult tracking
- Inconsistent data
- Delayed reminders

> **Speaker Notes:** "In the existing workflow, there is no automated loop. If a student forgets to submit, the faculty must manually discover this delay and intervene. This causes inconsistent data and places a heavy administrative burden on educators."

---

### SLIDE 5 — PROPOSED SYSTEM
```text
                    SUBMIVANTA
                        │
        ┌───────────────┼───────────────┐
        ↓               ↓               ↓
      Admin          Faculty         Student
        │               │               │
        └───────────────┼───────────────┘
                        ↓
              Centralized Platform
                        │
       ┌────────────────┼────────────────┐
       ↓                ↓                ↓
    Forms           Tracking         Reminders
       │                │                │
       └────────────────┼────────────────┘
                        ↓
                 Reports / Analytics
```

> **Speaker Notes:** "SUBMIVANTA proposes a closed-loop system. We integrate role-based dashboards with automated tracking and reminders. Whether data is collected natively through our Form builder, or externally via Google Sheets, the system centralizes tracking and automates follow-ups."

---

### SLIDE 6 — OBJECTIVES
- Digitize student information collection
- Provide role-based access
- Allow faculty to create dynamic forms and assign to students
- Track completion status in real-time
- Identify incomplete information automatically
- Automate reminder notifications
- Integrate Google Sheets for external tracking
- Provide centralized visibility and analytics

> **Speaker Notes:** "Our measurable objectives were to build a role-based system capable of generating dynamic forms, explicitly assigning them, tracking their status, integrating Google Sheets for external data, and ultimately automating the reminder process."

---

### SLIDE 7 — KEY FEATURES
✓ Role-based authentication
✓ Admin, Faculty, and Student dashboards
✓ Dynamic form creation
✓ Student assignments
✓ Draft and submission workflow
✓ Faculty review & corrections
✓ Automated & Manual reminders
✓ Google Sheet integration
✓ Missing-field detection
✓ Reminder delivery tracking

> **Speaker Notes:** "The key features we implemented include dynamic form building, secure draft/submit workflows, Google sheet integration for missing-field detection, and an autonomous cron-based reminder engine."

---

### SLIDE 8 — TECHNOLOGY STACK
**Frontend:** React, Vite, JavaScript, HTML, CSS  
**Backend:** Node.js, Express.js  
**Database:** MongoDB, Mongoose  
**Authentication:** JWT, Password hashing (bcrypt)  
**Integrations:** Google Sheets API, Gmail SMTP  

> **Speaker Notes:** "We used the MERN stack for this project. React and Vite power the frontend for a fast, responsive UI. Node and Express handle the REST API. MongoDB acts as our NoSQL database, and we integrated Google Sheets API and standard SMTP for data tracking and email delivery."

---

### SLIDE 9 — SYSTEM ARCHITECTURE
```text
             USERS (Admin / Faculty / Student)
                        │
                        ▼
               React + Vite Frontend
                        │
                        ▼
               REST API / Express
                        │
       ┌────────────────┼────────────────┐
       ▼                ▼                ▼
     Auth        Business Logic      Scheduler
       │                │                │
       └────────────────┼────────────────┘
                        ▼
                 MongoDB Database
                        │
       ┌────────────────┼────────────────┐
       ▼                ▼                ▼
     Gmail         Google Sheets      Reports
```

> **Speaker Notes:** "Our architecture is decoupled. The React client communicates with the Express backend via REST APIs secured by JWT. Crucially, the Scheduler module runs asynchronously in the background, interacting directly with the Database and external APIs like Gmail and Google Sheets to handle reminders."

---

### SLIDE 10 — USER ROLES
**ADMIN:** Manage users, monitor system, configure reminders, view delivery logs.  
**FACULTY:** Create forms, assign forms, track students, review submissions, connect Google Sheets.  
**STUDENT:** View assignments, complete forms, save drafts, receive notifications.  

> **Speaker Notes:** "We implemented strict Role-Based Access Control. Admins oversee the system. Faculty act as operators who create and track assignments. Students are the end-users who consume tasks and submit data."

---

### SLIDE 11 — FORM MANAGEMENT WORKFLOW
Faculty Login ➔ Create Form ➔ Add Fields ➔ Preview ➔ Assign Students ➔ Student Receives Assignment ➔ Completes Form ➔ Submit ➔ Faculty Reviews

> **Speaker Notes:** "The native form workflow is straightforward: Faculty build forms dynamically, assign them to a roster, and track them. Students receive notifications, fill out the data, and submit it for Faculty review."

---

### SLIDE 12 — STUDENT RESPONSE TRACKING
**Statuses Tracked:**
- Not Started
- Draft / Saved
- Submitted
- Correction Required
- Verified
- Overdue

*(Placeholder for Tracking Dashboard Screenshot)*

> **Speaker Notes:** "Unlike basic forms that just give you a spreadsheet of answers, SUBMIVANTA tracks state. Faculty can see exactly who hasn't started, whose submission needs correction, and who is overdue."

---

### SLIDE 13 — AUTOMATED REMINDER SYSTEM
Assignment ➔ Configured Deadline ➔ Reminder Scheduler ➔ Check Milestone ➔ Check Status ➔ Check Preferences ➔ Send Notification ➔ Record Delivery

- Deadline-based reminders
- Duplicate prevention
- Delivery tracking
- Manual overrides

> **Speaker Notes:** "This is the core automation. A background cron job runs daily, checks assignments against upcoming deadlines, calculates if a reminder is warranted, ensures no duplicate emails are sent, and dispatches the email via SMTP."

---

### SLIDE 14 — GOOGLE SHEET INTEGRATION
Faculty ➔ Connect Google Sheet ➔ Retrieve Data ➔ Identify Students ➔ Detect Missing Fields ➔ Display Dashboard ➔ Send Reminder ➔ Record Delivery

> **Speaker Notes:** "Often, institutions use Google Sheets for external data collection. SUBMIVANTA can authenticate with a Google Sheet, read the rows, match the emails against our student roster, and automatically highlight which students have empty cells in mandatory columns."

---

### SLIDE 15 — GOOGLE SHEET REMINDER FLOW
```text
Student Record ➔ Completed? 
                  (NO) ➔ Check Missing Fields ➔ Resolve Email 
                  ➔ Eligible? ➔ Send Reminder ➔ Delivery Log
```
*Email fallback mechanism ensures delivery even if sheet data lacks email, by querying the SUBMIVANTA User DB.*

> **Speaker Notes:** "When tracking a sheet, if a student has missing fields, the system resolves their contact email. It will construct a customized email telling the student exactly which columns they forgot to fill in."

---

### SLIDE 16 — NOTIFICATION CHANNELS
- **Email:** Implemented (SMTP via Nodemailer)
- **In-App:** Implemented (Real-time dashboard badges)
- **SMS:** Not Configured (Schema exists)
- **WhatsApp:** Not Configured (Schema exists)

> **Speaker Notes:** "Currently, the system successfully delivers notifications through in-app alerts and direct email. The database architecture was designed to accommodate SMS and WhatsApp in the future, though they are currently not configured."

---

### SLIDE 17 — DATABASE DESIGN
```text
User 
 ├── Form 
 ├── Assignment ── Submission
 ├── Notification 
 └── ReminderDelivery
 
GoogleSheetConnection ── StudentSheetTracking ── SheetReminderDelivery
```
> **Speaker Notes:** "Our MongoDB schema is highly relational despite being NoSQL. Forms are linked to Assignments, which in turn are linked to Submissions and Delivery Logs, creating a complete audit trail for every student action."

---

### SLIDE 18 — SECURITY
- JWT authentication
- Role-based & Resource-level authorization
- Password hashing (bcrypt)
- Input validation
- Rate limiting
- CORS configuration
- Secure environment variables

> **Speaker Notes:** "Security is enforced at multiple levels. Passwords are hashed, sessions are stateless using JWTs, and middleware ensures that Students cannot access Faculty routes or view other students' assignments."

---

### SLIDE 19 — TESTING
Unit Testing ➔ Integration Testing ➔ Authentication Testing ➔ Authorization Testing ➔ Reminder Testing

- Tested via **Jest** and **Supertest**
- Validated core logic and protected routes

> **Speaker Notes:** "We validated the backend using Jest. We wrote integration tests to ensure that authentication flows work correctly and that unauthorized access is strictly blocked by our middleware."

---

### SLIDE 20 — USER INTERFACE
*(Placeholders for actual screenshots)*
1. Login
2. Admin dashboard
3. Faculty dashboard
4. Student dashboard
5. Google Sheet tracking
6. Reminder delivery log

> **Speaker Notes:** "Here are screenshots of the implemented system, demonstrating the clean, role-specific dashboards and the detailed tracking interfaces."

---

### SLIDE 21 — RESULTS / OUTCOMES
- Achieved centralized student information collection
- Successfully automated response tracking
- Verified automated reminder workflow via email
- Validated Google Sheet response monitoring & missing-field identification
- Established centralized administrative visibility

> **Speaker Notes:** "The outcome of this project is a fully functional platform that eliminates the need for manual follow-ups, successfully detects missing sheet data autonomously, and reliably delivers scheduled reminders."

---

### SLIDE 22 — LIMITATIONS
- Dependency on external configured email service (SMTP limits).
- Google Sheet service-account requires manual administrative setup.
- Single-server scheduler limitations (requires distributed queue for horizontal scaling).

> **Speaker Notes:** "While the system is robust, it relies on external SMTP quotas. Also, the current Google Sheet integration uses a Service Account, meaning sheets must be manually shared with the service email rather than using a 1-click OAuth login."

---

### SLIDE 23 — FUTURE ENHANCEMENTS
[FUTURE WORK]
- Mobile application
- AI-assisted form generation
- User-centric OAuth2 for Google Sheets
- Cloud object storage for file uploads
- Distributed job queuing for horizontal scaling

> **Speaker Notes:** "For future work, we propose integrating an AI assistant to auto-generate forms from text prompts, adding AWS S3 for secure file uploads, and migrating to OAuth2 for smoother Google Sheet connections."

---

### SLIDE 24 — CONCLUSION
SUBMIVANTA provides a centralized platform that combines:
- Role-based management
- Dynamic forms & Response tracking
- Google Sheet integration
- Automated reminders

Resulting in a unified, zero-touch student information collection workflow.

> **Speaker Notes:** "In conclusion, SUBMIVANTA successfully demonstrates how combining role-based web architecture with autonomous background scheduling can completely digitize and streamline the administrative burden of data collection in educational institutions."

---

### SLIDE 25 — DEMO FLOW
1. Admin login & dashboard
2. Faculty login & form creation
3. Assign to students
4. Student login & submission
5. Faculty checks response
6. Connect Google Sheet & show tracking
7. Trigger reminder & view log

> **Speaker Notes:** "I will now proceed with a live demonstration covering the lifecycle of a form assignment and Google Sheet tracking."

---

### SLIDE 26 — THANK YOU / Q&A
**THANK YOU**
*Questions & Discussion*

**SUBMIVANTA**
*An Automated Student Information Collection and Response Tracking System*

> **Speaker Notes:** "Thank you for your time and attention. I am now open to any questions."

---

## 2. Project Explanation Scripts

### 2-Minute Project Introduction (Elevator Pitch)
"Good morning. My project is SUBMIVANTA, an Automated Student Information Collection and Response Tracking System. Educational institutions waste hundreds of hours manually tracking student data via scattered spreadsheets and sending manual reminder emails. SUBMIVANTA solves this by providing a centralized platform. Faculty can build forms or connect existing Google Sheets, and the system automatically tracks who has submitted data, identifies missing fields, and runs autonomous background jobs to send targeted email reminders before deadlines. It replaces manual administrative follow-up with a seamless, role-based automated workflow."

### 5-Minute Project Explanation
"Good morning. My final year project is SUBMIVANTA. Currently, when faculty need to collect data—like event registrations or compliances—they use Google Forms and Sheets. Identifying who hasn't submitted, or who left a specific column blank, requires tedious manual cross-referencing, followed by manual emails.

SUBMIVANTA digitizes this end-to-end. We built a MERN stack application with three roles: Admin, Faculty, and Student. Faculty can build dynamic forms and assign them to specific students with strict deadlines. The real innovation lies in the tracking and automation. 

First, our backend utilizes `node-cron` schedulers. These background jobs run daily, analyzing approaching deadlines, and automatically dispatch email and in-app reminders to students who haven't submitted, without any faculty intervention. 

Second, we integrated the Google Sheets API. Faculty can link an external spreadsheet. Our system automatically parses the sheet, matches the rows to our student database, detects exactly which mandatory columns are empty, and dispatches targeted emails telling the student precisely what they missed.

By centralizing form assignments, tracking real-time status, and automating reminders, SUBMIVANTA drastically reduces administrative overhead and ensures much higher data completion rates."

### 10-Minute Complete Presentation Script
*(Use this script in conjunction with the 26 Slides above. Follow the Speaker Notes provided under each slide in Section 1. The combination of the slide notes will take approximately 8-10 minutes when spoken at a normal, clear pace.)*

---

## 3. Live Demo Sequence Guide

1. **Admin Verification:** Log in as Admin. Show the high-level dashboard and the User Management table to prove RBAC exists. Log out.
2. **Form Creation:** Log in as Faculty. Navigate to the Form Builder. Create a simple form (e.g., "Industrial Visit Consent") with a text and date field. 
3. **Assignment:** Assign the new form to a test Student account. Set the deadline.
4. **Student Action:** Log in as the test Student. Show the in-app notification. Open the form, fill in partial data, click "Save Draft". Then complete it and click "Submit". Log out.
5. **Faculty Review:** Log back in as Faculty. Show the Tracking Dashboard. Demonstrate how the student's status changed from 'Not Started' to 'Submitted'. 
6. **Google Sheet Integration:** Navigate to the External Tracking module. Connect a pre-prepared Google Sheet containing missing cells. 
7. **Tracking & Reminders:** Show how the dashboard automatically flags the missing fields. Click the "Manual Remind" button to show the immediate dispatch, then show the Delivery Log table proving the email was queued/sent.

---

## 4. Key Technical Points for Viva
If asked about technical implementations, use these points:
- **How do reminders run without user interaction?** "We used `node-cron` in the Node.js backend. The server spins up a background process on boot that evaluates database timestamps against current time independently of HTTP requests."
- **How is security handled?** "We use stateless JWTs stored securely on the client. On the backend, an `authorize` middleware checks the decoded token's role array before allowing access to specific endpoints. Passwords are salted and hashed using `bcryptjs`."
- **How does the Google Sheet sync work?** "We use a GCP Service Account. The backend passes the JWT credentials to the `googleapis` library, fetches the grid data, maps the headers to JSON keys, and runs an array comparison against our MongoDB `User` collection."
- **Why MongoDB?** "Because form structures are dynamic (faculty can add varying numbers and types of fields), a NoSQL document store allows us to save arbitrary form schemas and submission payloads easily without migrating rigid SQL schemas."

---

## 5. Required Assets to Prepare

**List of Screenshots Required (For Slide 20):**
1. Login screen showing role selection.
2. Admin Dashboard showing system KPIs.
3. Faculty Form Builder interface.
4. Student Dashboard showing "My Tasks" and progress bars.
5. Faculty Tracking page showing a table of students and statuses.
6. Google Sheet Connection page showing the missing-field UI.
7. Delivery Logs table showing Sent/Failed emails.

**List of Diagrams Required (For PPT creation):**
1. System Architecture Diagram (Slide 9 - block diagram).
2. Proposed System Flowchart (Slide 5 - tree diagram).
3. Database Entity Relationship Map (Slide 17).
4. Google Sheet Workflow (Slide 15 - decision tree).
