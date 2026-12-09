# SUBMIVANTA

**Official Tagline:** Collect. Track. Complete.

**Official Project Title:**  
*SUBMIVANTA – An Intelligent Student Information Collection and Automated Response Tracking System for Educational Institutions.*

---

## Brand Identity & Meaning

- **SUBMI:** Inspired by student information submissions, response intake, and institutional compliance.
- **VANTA:** A distinctive, modern technology-inspired brand identity providing strategic clarity and complete tracking.
- **Brand Description:** SUBMIVANTA is an intelligent platform that simplifies student information collection, automates response tracking, identifies missing student details, and sends automated reminders to ensure complete student records.

---

## Project Overview

SUBMIVANTA is an enterprise-grade Student Information Collection and Automated Response Tracking System engineered specifically for colleges, universities, and academic institutions. It provides a centralized, role-based platform for administrators and faculty to seamlessly create and distribute forms, monitor external Google Sheets, track student submissions, and automate targeted follow-up reminders.

By unifying dynamic student form building with autonomous background cron jobs and Google Sheets synchronization, SUBMIVANTA eliminates administrative bottlenecks and ensures 100% record completeness.

---

## Problem Statement

Educational institutions regularly collect a vast amount of critical information from students using a fragmented patchwork of standalone forms (such as Google Forms), manual emails, and disconnected spreadsheets. This workflow results in:
- Incomplete records and missing student fields.
- Delayed academic submissions and lost compliance deadlines.
- Significant faculty burnout spent manually cross-referencing spreadsheets and emailing individual students.

---

## Proposed Solution: SUBMIVANTA

SUBMIVANTA centralizes and automates this entire lifecycle:
1. **Collect:** Faculty design dynamic forms and assign them to specific student cohorts with strict deadlines.
2. **Track:** SUBMIVANTA tracks completion in real time, connecting directly to Google Sheets to detect missing mandatory fields and identify unresponsive students.
3. **Complete:** Background automation dispatches targeted email reminders specifying exact missing requirements, guaranteeing complete student records.

---

## Key Features

- **Admin Dashboard:** Institution-wide KPI monitoring, user management, student roster imports, and email delivery audit trails.
- **Faculty Dashboard:** Dynamic form creation, student cohort assignments, Google Sheet connection, and response verification.
- **Student Dashboard:** Clean, unified view of assigned forms, draft saving, submission history, and pending requirements.
- **Intelligent Google Sheet Tracking:** Connects external spreadsheets via service accounts to autonomously detect student identifiers and missing columns.
- **Automated Milestone Reminders:** Configurable cron-driven schedules dispatch notifications before deadlines, upon overdue status, and for missing sheet fields.
- **Role-Based Access Control (RBAC):** Strict isolation between Admin, Faculty, and Student accounts.
- **Production Security:** HTTP-only JWT cookies, bcrypt password hashing, CSRF protection, rate limiting, and input sanitization.

---

## Technology Stack

**Frontend:**
- React 19 (Vite)
- Framer Motion (Smooth micro-interactions and transitions)
- Lucide React (SaaS iconography)
- Vanilla CSS with Design System Tokens

**Backend:**
- Node.js & Express 5
- Nodemailer (Automated SMTP Email Dispatch)
- Google Sheets API v4
- ExcelJS (Multi-role institutional export engine)
- Node-Cron (Background scheduling engine)

**Database:**
- MongoDB Atlas
- Mongoose ODM

**Authentication & Security:**
- JSON Web Tokens (JWT) with HttpOnly cookies
- Role-Based Access Control (RBAC)
- Helmet, Rate-Limiting, HPP, and CSRF protection

---

## System Architecture

```mermaid
graph TD
    User([User: Admin / Faculty / Student]) --> |HTTPS / REST| Client[SUBMIVANTA React Frontend]
    Client --> |JWT Session / CSRF Guard| API[SUBMIVANTA Express API]
    API --> Controller[Controllers & Service Layer]
    Controller --> DB[(MongoDB Database)]
    
    Scheduler((node-cron Scheduler)) --> DB
    Scheduler --> |Missing Field Detection| Sheets[Google Sheets API v4]
    Scheduler --> |Automated Reminders| Mail[SMTP Email Notifications]
```

---

## User Roles

### Admin
- Manages institutional accounts and assigns roles.
- Imports institutional student rosters.
- Configures global reminder quiet hours and escalation thresholds.
- Inspects real-time email delivery logs and error diagnostics.

### Faculty
- Builds custom student forms with field-level validation.
- Distributes forms to classes and tracks completion rates.
- Connects Google Sheets for real-time external response tracking.
- Reviews submissions, verifies valid records, or requests student corrections.
- Triggers manual or automated reminders for incomplete students.

### Student
- Logs into an intuitive portal to complete assigned institutional forms.
- Saves form drafts and tracks active requirements.
- Receives automated email alerts with direct links to complete missing details.

---

## Installation & Setup

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/submivanta.git
cd submivanta

# 2. Install backend dependencies
cd server
npm install

# 3. Install frontend dependencies
cd ../client
npm install
```

---

## Environment Variables

Duplicate the template environment file in the `server` directory and populate your credentials:

```bash
cd server
cp .env.example .env
```

Key variables configured in `.env`:
- `MONGODB_URI` — MongoDB connection URI.
- `JWT_SECRET` — Cryptographically secure signing secret.
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` — SMTP credentials.
- `EMAIL_FROM` — `"SUBMIVANTA Notifications <notifications@yourinstitution.edu>"`
- `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY` — Google Sheets service account credentials.

---

## Running Locally

**Start the Backend Server (Port 5000):**
```bash
cd server
npm run dev
```

**Start the Frontend Client (Port 5173):**
```bash
cd client
npm run dev
```

---

## Testing & Verification

Run the test suite from the `server` directory:

```bash
cd server
npm test
```

---

## License

Academic & Institutional Use.
Copyright © 2026 SUBMIVANTA. Collect. Track. Complete.
