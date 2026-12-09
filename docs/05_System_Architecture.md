# 05. System Architecture

The SUBMIVANTA application follows a modern, decoupled client-server architecture utilizing the MERN stack (MongoDB, Express, React, Node.js). 

## High-Level Architecture Diagram

```text
                ┌───────────────────────┐
                │      USER LAYER       │
                │ Admin / Faculty /     │
                │ Student               │
                └───────────┬───────────┘
                            │ HTTPS / REST
                            ▼
                ┌───────────────────────┐
                │   React Frontend      │
                │   (Vite + React)      │
                └───────────┬───────────┘
                            │ API Calls (JWT Auth)
                            ▼
                ┌───────────────────────┐
                │ REST API (Backend)    │
                │ Node.js + Express.js  │
                └───────────┬───────────┘
                            │
             ┌──────────────┼──────────────┐
             ▼              ▼              ▼
     Authentication   Business Logic   Background Jobs
     (JWT, bcrypt)    (Controllers)    (node-cron)
             │              │              │
             └──────────────┼──────────────┘
                            ▼
                ┌───────────────────────┐
                │ MongoDB / Mongoose    │
                │ (Database Layer)      │
                └───────────────────────┘

                    External Services
                         │
              ┌──────────┼──────────┐
              ▼          ▼          ▼
          Gmail SMTP  Google Sheets
          (Emails)    API (Tracking)
```

## Architecture Components

1. **Frontend (Client)**: A Single Page Application (SPA) built with React and Vite. It handles routing (React Router), state management, and provides specialized dashboards depending on the authenticated user's role.
2. **Backend API (Server)**: An Express.js RESTful API that processes incoming requests. It includes middleware for authentication (`authMiddleware.js`), rate limiting, and error handling.
3. **Database (MongoDB)**: A NoSQL document database accessed via Mongoose ORM. It stores user profiles, forms, assignments, submissions, delivery logs, and system settings.
4. **Background Jobs (Scheduler)**: Utilizes `node-cron` to run periodic tasks asynchronously, separate from the main request-response cycle. These jobs scan the database for approaching deadlines or overdue assignments and dispatch reminders.
5. **External Integrations**:
   - **Google Sheets API**: Uses a GCP Service Account to fetch spreadsheet data, map headers, and identify missing responses for targeted student tracking.
   - **SMTP Mailer**: Uses `nodemailer` to dispatch actual email notifications to users.
