# SUBMIVANTA: Final Project Submission Package

## 1. FINAL PROJECT REPORT STRUCTURE
Ensure your physical or PDF project report follows this exact order:
1. Title Page
2. Certificate
3. Declaration
4. Acknowledgement
5. Abstract
6. Table of Contents
7. List of Figures
8. List of Tables
9. Introduction
10. Problem Statement
11. Existing System
12. Proposed System
13. Objectives
14. Scope
15. Literature Survey
16. Methodology
17. System Architecture
18. Module Description
19. Database Design
20. Implementation
21. Google Sheets Integration
22. Automated Reminder System
23. Security
24. Testing
25. Results
26. Screenshots
27. Limitations
28. Future Enhancements
29. Conclusion
30. References

---

## 2. ABSTRACT
Educational institutions frequently rely on disjointed spreadsheets, standalone forms, and manual email follow-ups to collect and track student data. This conventional approach leads to delayed submissions, incomplete records, and a severe administrative burden caused by manual monitoring. To address these inefficiencies, this project proposes **SUBMIVANTA**, an Automated Student Information Collection and Response Tracking System. 

Developed using the MERN stack (MongoDB, Express.js, React, Node.js), SUBMIVANTA provides a centralized, role-based platform for Administrators, Faculty, and Students. The system digitizes information collection through dynamic form builders and secure, trackable student assignments. A core innovation of the proposed system is its autonomous background scheduling engine (`node-cron`), which continuously evaluates submission deadlines and automatically dispatches targeted email reminders to pending students without faculty intervention. Furthermore, the system securely integrates with the Google Sheets API to ingest external institutional data, automatically map student identifiers, detect missing fields, and trigger contextual reminders. 

The successful implementation of SUBMIVANTA demonstrates a zero-touch follow-up workflow, effectively eliminating manual tracking, ensuring high data collection compliance, and providing educational administrators with real-time visibility into student responsiveness.

---

## 3. PROJECT OBJECTIVES
1. To digitize and centralize student information collection using dynamic, role-based forms.
2. To provide strict Role-Based Access Control (RBAC) ensuring data privacy between Admins, Faculty, and Students.
3. To autonomously track form assignment statuses (Not Started, Draft, Submitted, Verified) in real-time.
4. To eliminate manual follow-ups by implementing background cron jobs that automatically email reminders to pending students before deadlines.
5. To integrate external Google Sheets securely, enabling the system to autonomously detect empty mandatory cells.
6. To log all automated communications for administrative auditing and duplicate-prevention.
7. To provide institutional reporting and export capabilities for finalized data.

---

## 4. SYSTEM ARCHITECTURE

**Core Flow:**
```text
Admin / Faculty / Student
        ↓
React Frontend (Vite)
        ↓
REST API (HTTP/JSON)
        ↓
Node.js + Express
        ↓
Authentication / Authorization (JWT)
        ↓
Controllers / Services
        ↓
Mongoose (ODM)
        ↓
MongoDB Atlas
```

**Automation Flow:**
```text
Google Sheets (External Data)
        ↓
Sheet Sync Engine (Retrieval)
        ↓
Pending Student Detection (Missing Fields)
        ↓
Reminder System Scheduler (Cron Job)
        ↓
Email (SMTP) / In-App Notification
```

---

## 5. MODULES
- **Admin**: Oversees system health, manages users, and monitors global email delivery logs.
- **Faculty**: Creates forms, assigns tasks, connects external Sheets, and reviews responses.
- **Student**: Consumes tasks, saves drafts, and submits final responses.
- **Authentication**: JWT generation, bcrypt password verification, and RBAC middleware.
- **Form Management**: Dynamic schema generation for custom fields.
- **Assignment Management**: Links forms to specific students with hard deadlines.
- **Submission Management**: Captures student data and handles Draft/Final states.
- **Review/Correction**: Allows faculty to request re-submission for incorrect data.
- **Notification**: Real-time in-app alerts for assignments and deadlines.
- **Reminder**: Background cron processor evaluating dates and dispatching emails.
- **Google Sheets**: OAuth/Service Account connection, parsing, and identifier mapping.
- **Reports**: Data aggregation, KPI tracking, and CSV/Excel exports.
- **Security**: Endpoint protection, CORS, input validation, and secret management.

---

## 6. FINAL DIAGRAMS TO PREPARE
*(Use draw.io or Lucidchart to create these for your report)*
1. **System Architecture**: Block diagram showing Frontend, Backend, DB, and Cron.
2. **Data Flow (DFD)**: Level 0 and Level 1 DFDs of the form submission process.
3. **User Workflow**: Flowchart starting from Login to Dashboard routing.
4. **Form Submission Flow**: Faculty creates -> Assigns -> Student Submits -> Faculty Reviews.
5. **Reminder Flow**: Cron ticks -> Checks due date -> Checks `ReminderDelivery` DB -> Sends Email.
6. **Google Sheets Flow**: Sheet connected -> Data pulled -> Missing cells found -> Targeted Email.
7. **Database/ER Diagram**: `User` 1:N `Form` 1:N `Assignment` 1:1 `Submission`.

---

## 7. FINAL SCREENSHOT LIST
Capture these exactly for Chapter 26 of your report:
- [ ] Login Screen
- [ ] Admin Dashboard (System Overview)
- [ ] User Management Table
- [ ] Faculty Dashboard
- [ ] Form Creation (Builder)
- [ ] Form Assignment Modal
- [ ] Student Dashboard (My Tasks)
- [ ] Student Form (Filling interface)
- [ ] Student Submission (Success state)
- [ ] Faculty Review Tracking Table
- [ ] In-App Notification Dropdown
- [ ] Reminder Settings / Trigger
- [ ] Delivery Logs (Tracking)
- [ ] Google Sheet Connection Input
- [ ] Google Sheet Tracking Dashboard (Showing missing fields)
- [ ] Export CSV Action

---

## 8. FINAL PPT CHECK
Ensure your slides follow this exact order:
1. Title
2. Introduction
3. Problem
4. Existing System
5. Proposed System
6. Objectives
7. Features
8. Technology Stack
9. Architecture
10. Modules
11. Workflow
12. Reminder System
13. Google Sheets
14. Database
15. Security
16. Testing
17. Screenshots
18. Results
19. Limitations
20. Future Scope
21. Conclusion
22. Demo
23. Q&A

---

## 9. FINAL VIVA PREPARATION (TOP 20)
1. **Why this project?** To eliminate the massive administrative burden of manually tracking student submissions.
2. **Why React?** Component-based architecture and Virtual DOM provide a fast, seamless Single Page Application.
3. **Why Node.js?** Allows JavaScript on the backend, making it highly efficient for non-blocking I/O tasks like API calls.
4. **Why MongoDB?** Form schemas are dynamic. NoSQL handles unstructured document data better than rigid SQL tables.
5. **Why JWT?** It’s stateless. The server doesn’t need to store session IDs, making it scalable and secure.
6. **How does auth work?** Login provides a JWT. The React app stores it and sends it in the `Authorization` header of every API request.
7. **How does role authorization work?** A middleware intercepts the request, decodes the JWT, and checks if `user.role` is allowed to access the route.
8. **How are forms created?** Faculty define fields, the backend saves a JSON schema to the `Form` model.
9. **How are submissions stored?** As a `Submission` document linked to both the `Student` ID and the `Assignment` ID.
10. **How does the reminder system work?** `node-cron` runs a background job checking dates. If an assignment is near its deadline and incomplete, it triggers Nodemailer.
11. **How does Google Sheets integration work?** We use a GCP Service Account to read the sheet. We map row emails to our DB to find missing cells.
12. **What happens when email is unavailable?** The system logs a 'failed' status in the `ReminderDelivery` DB so Admins can retry later without crashing the app.
13. **How is security handled?** Passwords hashed with bcrypt, strict route protection, object-level ownership checks, and hidden `.env` secrets.
14. **Limitations?** Bound by SMTP provider daily limits (e.g., standard Gmail quotas) and relies on manual Service Account setup for sheets.
15. **Future enhancements?** Mobile app, SMS/Twilio integration, and cloud object storage for file uploads.

---

## 10. FINAL DEMO SCRIPT (5-MINUTES)

- **Login (Admin)**: 
  - *Show*: Login screen to Admin dashboard. 
  - *Say*: "I'll start by logging in as Admin. Here we monitor system health and global user accounts."
- **Login (Faculty)**: 
  - *Show*: Logout, login as Faculty. Open Form Builder. 
  - *Say*: "As Faculty, I can create dynamic forms instantly."
- **Assignment**: 
  - *Show*: Assign the form to a student with a deadline. 
  - *Say*: "I assign this to a student. The system takes over tracking from here."
- **Student & Submission**: 
  - *Show*: Login as student, view notification, fill form, hit Submit. 
  - *Say*: "The student receives an alert, completes the form, and submits the data securely."
- **Faculty Review**: 
  - *Show*: Back to Faculty tracking dashboard. Status is 'Submitted'. 
  - *Say*: "Faculty see this update in real-time and can verify the submission."
- **Reminder**: 
  - *Show*: Admin Delivery Logs. 
  - *Say*: "For students who didn't submit, our background cron scheduler autonomously detected the deadline and sent this email."
- **Google Sheets**: 
  - *Show*: External Sheet tracking module. 
  - *Say*: "If tracking via an external Google Sheet, the system connects, parses the rows, and highlights exact missing fields."
- **Reports**: 
  - *Show*: CSV Export button. 
  - *Say*: "Finally, all clean, verified data can be exported. Thank you."

---

## 11. FINAL FILE STRUCTURE (ZIP FOR SUBMISSION)
```text
SUBMIVANTA_Final/
│
├── Source_Code/
│   ├── client/ (NO node_modules)
│   └── server/ (NO node_modules)
├── Project_Report/
│   └── SUBMIVANTA_Report.pdf
├── PPT/
│   └── SUBMIVANTA_Presentation.pptx
├── Screenshots/
├── Demo_Video/
│   └── SUBMIVANTA_Demo.mp4
├── Documentation/
├── Test_Cases/
├── Architecture_Diagrams/
├── README.md
└── .env.example
```
*(Ensure absolutely NO `.env` files, passwords, or `node_modules` are in the ZIP).*

---

## 12. FINAL BACKUP PLAN
1. **Local Copy**: Keep one raw unzipped copy on your laptop.
2. **External/Cloud**: Zip the `SUBMIVANTA_Final` folder and upload to Google Drive/OneDrive.
3. **GitHub**: Push code to a private or public GitHub repo.
4. **Source ZIP**: Keep a copy on a physical Pendrive.
5. **PPT & Report**: Email the PPT and Report PDFs to yourself.
6. **Demo Video**: Upload the MP4 video unlisted to YouTube or Drive as a failsafe if the live code breaks.

---

## 13. FINAL SUBMISSION CHECKLIST
- [ ] Source code
- [ ] GitHub repository
- [ ] README
- [ ] Project report (Hard & Soft copy)
- [ ] PPT
- [ ] Screenshots
- [ ] Demo video (Recorded as backup)
- [ ] Test cases
- [ ] Architecture diagrams
- [ ] Database diagram
- [ ] .env.example
- [ ] Sample/demo data created in DB
- [ ] Installation guide
- [ ] Viva preparation studied
- [ ] Final demo tested end-to-end
- [ ] Backup created on Cloud/Pendrive
