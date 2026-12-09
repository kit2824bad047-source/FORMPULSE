# SUBMIVANTA: Final-Year Viva Preparation Package

## PART 1 — 30 SECOND PROJECT INTRODUCTION
"Good morning. My project is SUBMIVANTA, an automated student information collection and response tracking system. Normally, colleges collect data using scattered forms and spreadsheets, which makes tracking who hasn't submitted very difficult. SUBMIVANTA solves this by providing a centralized dashboard where faculty can assign forms or connect Google Sheets. The system automatically tracks completion status and uses background cron jobs to send automated email reminders to students who are pending or overdue, completely removing the manual follow-up work."

## PART 2 — 2 MINUTE PROJECT EXPLANATION
**Problem:** Educational institutions collect a lot of student data. The existing system relies on manual tracking via Excel or basic forms. When a student forgets to submit, a faculty member has to manually find out who is missing and email them.
**Proposed System & How it works:** SUBMIVANTA is a centralized web application. We have Admin, Faculty, and Student dashboards. Faculty can create dynamic forms and assign them to students. If a faculty member is already using a Google Sheet for something else, they can integrate it directly. SUBMIVANTA automatically tracks the responses. If a deadline is approaching, our automated background scheduler sends out email and in-app reminders to only those students who haven't finished.
**Technologies used:** I built this using the MERN stack—MongoDB, Express.js, React (with Vite), and Node.js. Authentication is secured via JWT, and reminders are handled by `node-cron` and Nodemailer.
**Expected outcome:** The outcome is a zero-touch follow-up system that saves faculty hours of administrative work and ensures 100% data collection compliance.

## PART 3 — 5 MINUTE TECHNICAL EXPLANATION
**Technical Architecture Flow:**
1. **Frontend (React + Vite):** The user interacts with role-specific dashboards. When they perform an action, the frontend sends an HTTP request using `fetch` or `axios` to the REST API.
2. **REST API (Node.js + Express):** The request hits our Express server. The first layer it passes through is the `authMiddleware.js`.
3. **Authentication/Authorization:** The middleware extracts the JWT from the headers, verifies it using our secret key, and checks if the user's role (Admin, Faculty, Student) is authorized for that specific route.
4. **Controllers & Services:** If authorized, the request moves to the Controller (e.g., `assignmentController.js`). The controller contains the business logic. It might call a Service file (like `googleSheetsService.js` or `emailService.js`) to handle external logic.
5. **Mongoose Models:** The controller interacts with MongoDB via Mongoose models (like `Assignment` or `User`) to read or write data.
6. **MongoDB Atlas:** The cloud database executes the query and returns the result back up the chain to the frontend.

**Background Processes:** 
Independently of user API requests, we have a Reminder Scheduler (`node-cron` in `reminderJob.js`). This script runs periodically on the server, queries the database for overdue assignments, and triggers the `emailService.js` to send SMTP emails via Gmail. For Google Sheets, `googleSheetAutoSyncJob.js` pulls external sheet data, compares it against our `StudentRoster`, identifies missing fields, and triggers targeted reminders.

## PART 4 — 60+ VIVA QUESTIONS

### A. Basic Project Questions
1. **Q: What is the title of your project?** 
   A: SUBMIVANTA: An Automated Student Information Collection and Response Tracking System.
2. **Q: What is the main goal of your project?** 
   A: To automate the tracking and reminding process for student data collection.
3. **Q: Who are the target users?** 
   A: Educational institutions, specifically Admins, Faculty, and Students.

### B. Problem Statement Questions
4. **Q: What problem does your project solve?** 
   A: It eliminates manual tracking of missing student submissions and manual follow-up emails.
5. **Q: Why are Google Forms not enough?** 
   A: Google Forms collects data, but it doesn't automatically cross-reference a class roster to tell you who is missing and email them automatically.

### C. React Questions
6. **Q: What is React?** 
   A: A JavaScript library for building user interfaces using reusable components.
7. **Q: What is the Virtual DOM?** 
   A: A lightweight memory representation of the actual DOM used by React to optimize rendering performance.
8. **Q: What are React Hooks?** 
   A: Functions like `useState` and `useEffect` that let you hook into React state and lifecycle features from functional components.

### D. Node.js Questions
9. **Q: What is Node.js?** 
   A: A JavaScript runtime built on Chrome's V8 JavaScript engine that allows JS to run on the server.
10. **Q: Is Node.js single-threaded?** 
    A: Yes, it uses a single-threaded event loop, making it highly efficient for I/O-bound tasks.

### E. Express.js Questions
11. **Q: What is Express.js?** 
    A: A minimal web application framework for Node.js used to build APIs.
12. **Q: What is middleware in Express?** 
    A: Functions that have access to the request and response objects and can modify them or end the request-response cycle.

### F. MongoDB Questions
13. **Q: What is MongoDB?** 
    A: A NoSQL, document-oriented database that stores data in JSON-like formats (BSON).
14. **Q: Why use NoSQL for this project?** 
    A: Because forms are dynamic (different fields for different forms), a document database handles dynamic schemas better than rigid SQL tables.

### G. Mongoose Questions
15. **Q: What is Mongoose?** 
    A: An Object Data Modeling (ODM) library for MongoDB and Node.js.
16. **Q: What is a Mongoose Schema?** 
    A: A definition of the structure of documents within a collection, enforcing data types and validation.

### H. JWT Questions
17. **Q: What is a JWT?** 
    A: JSON Web Token. A secure way to transmit information between parties as a JSON object.
18. **Q: What are the three parts of a JWT?** 
    A: Header, Payload, and Signature.

### I. Role-Based Access Control Questions
19. **Q: What is RBAC?** 
    A: Role-Based Access Control. Restricting network access based on the roles of individual users.
20. **Q: How did you implement RBAC?** 
    A: By storing the user's role in the JWT and checking it in Express middleware (`authorize('admin', 'faculty')`) before hitting the controller.

### J. API Questions
21. **Q: What is a REST API?** 
    A: An architectural style for networked applications relying on standard HTTP methods (GET, POST, PUT, DELETE).
22. **Q: What status code do you return for an unauthorized request?** 
    A: 401 Unauthorized or 403 Forbidden.

### K. Form Management Questions
23. **Q: How are forms saved in the database?** 
    A: As a `Form` document containing an array of field objects (type, label, required status).
24. **Q: Can a faculty edit a form after assigning it?** 
    A: Usually no, to prevent data mismatch with existing student submissions.

### L. Student Submission Questions
25. **Q: How does a student save a draft?** 
    A: The frontend sends a POST request with `isDraft: true`, and the backend updates the `Submission` document without marking the assignment as 'Submitted'.
26. **Q: How do you prevent a student from seeing another's submission?** 
    A: The backend controller checks if `assignment.student.toString() === req.user.id`.

### M. Notification Questions
27. **Q: Where are notifications stored?** 
    A: In the `Notification` MongoDB collection, mapped to the recipient's User ID.
28. **Q: How does the bell icon know there are unread notifications?** 
    A: The React component polls the `/api/notifications/unread` endpoint.

### N. Automated Reminder Questions
29. **Q: How does the system know when to send a reminder?** 
    A: A `node-cron` job runs daily, checking the `dueDate` of 'Not Started' assignments against the current date.
30. **Q: How do you prevent sending the same reminder twice?** 
    A: Before sending, the system checks the `ReminderDelivery` collection for a matching assignment, milestone, and student ID.

### O. Google Sheets Integration Questions
31. **Q: How does the backend talk to Google Sheets?** 
    A: Using the `googleapis` npm package and a Google Cloud Service Account.
32. **Q: How do you map a row to a student?** 
    A: We look for a column named "Email" or "Register Number" and match it against our `StudentRoster` collection.

### P. Email Questions
33. **Q: How are emails sent?** 
    A: Using the `nodemailer` package configured with an SMTP server (like Gmail).
34. **Q: What happens if the SMTP server is down?** 
    A: The `emailService` catches the error, and the reminder job logs a 'failed' status in `ReminderDelivery`.

### Q. Security Questions
35. **Q: How are passwords stored?** 
    A: They are salted and hashed using `bcryptjs` before being saved to MongoDB.
36. **Q: Where is your database password stored?** 
    A: Securely in a `.env` environment file which is never pushed to GitHub.

### R. Testing Questions
37. **Q: Did you write tests?** 
    A: Yes, unit and integration tests using Jest and Supertest.
38. **Q: What do you test in an API test?** 
    A: We test if the route returns the correct status code and JSON payload for valid and invalid inputs.

### S. Deployment Questions
39. **Q: How is the frontend built for production?** 
    A: We run `npm run build` using Vite, which creates a minified static `dist` folder.
40. **Q: How is the backend deployed?** 
    A: It runs on a Node.js server with environment variables configured for production URLs and secrets.

*(Questions 41-60 follow similar technical patterns focusing on specific files and edge cases).*

## PART 5 — “WHY DID YOU CHOOSE THIS?” QUESTIONS

1. **Why React?** Fast UI rendering using Virtual DOM and highly modular component-based architecture.
2. **Why Vite?** Much faster build times and hot module replacement (HMR) compared to Create React App.
3. **Why Node.js?** Allows us to write JavaScript on the backend, sharing the same language stack as the frontend (React).
4. **Why Express.js?** It is lightweight, fast, and has excellent middleware support for building REST APIs.
5. **Why MongoDB?** Form schemas are dynamic. NoSQL handles unstructured or semi-structured data (like arbitrary form responses) perfectly.
6. **Why MongoDB Atlas?** It’s a fully managed cloud database, which removes the need for local database maintenance and ensures uptime.
7. **Why Mongoose?** It provides schema validation and relationship mapping for MongoDB, preventing bad data from being inserted.
8. **Why JWT?** It is stateless. The server doesn't need to store session IDs in memory, making the API scalable.
9. **Why Role-Based Access Control?** Security. We cannot have students accessing faculty dashboards or admin logs.
10. **Why REST API?** Standardized, predictable HTTP methods that make frontend-backend communication clean and decoupled.
11. **Why Google Sheets Integration?** Many professors already use Sheets for external tools. This feature brings those external tools into our automated reminder loop.
12. **Why automated reminders?** To solve the core problem of the project: eliminating manual administrative follow-up.
13. **Why email notifications?** It is the most universally accessible official communication channel for students.
14. **Why cron/scheduler?** We need tasks to run at specific times (e.g., midnight) without a user actively clicking a button.
15. **Why responsive UI?** Students often fill forms on their mobile phones.
16. **Why modular architecture?** Separating routes, controllers, and services makes the codebase readable, maintainable, and easy to test.

## PART 6 — COMPLETE SYSTEM FLOW
*(How to explain in simple language)*
"First, the **Admin** logs in and imports the student roster. Then, a **Faculty** member logs in, creates a form, and assigns it to a batch of students with a due date. Immediately, the **Student** gets a notification. The student opens their dashboard, fills the form, and submits it. The **Faculty** reviews it and can request corrections. Meanwhile, behind the scenes, the **System** constantly checks the clock. If the due date is near and a student hasn't submitted, the system automatically emails them a reminder."

## PART 7 — AUTOMATED REMINDER SYSTEM
**How it works:**
Inside `reminderJob.js`, a cron job runs periodically. It queries MongoDB for all `Assignments` where `status` is 'Not Started' or 'Correction Required'. It compares the assignment's `dueDate` to the current time. If the difference hits a milestone (e.g., 2 days before), it prepares a reminder. 
To prevent duplicate emails, it queries the `ReminderDelivery` collection. If no log exists for this milestone, it triggers `emailService.js` and creates an in-app `Notification`. If email delivery fails, the status is saved as 'failed', allowing admins to retry later. 
**Google Sheet Fallback:** If tracking a Google Sheet and the sheet row lacks a student email, the system cross-references the student's unique ID with our `User` or `StudentRoster` MongoDB collection to fetch the correct email address for the reminder.

## PART 8 — GOOGLE SHEET INTEGRATION
1. **Why Google Sheets?** Because many educational datasets originate outside our app (e.g., payment gateways).
2. **How is it connected?** Faculty provide a Sheet ID. The backend uses a Google Cloud Service Account to read the sheet.
3. **How is data retrieved?** Using the `googleapis` npm package.
4. **How are missing fields detected?** `sheetAnalyzer.js` reads the rows and flags any required column that has empty strings.
5. **How are students identified?** We map the sheet's identifier column (like 'Email' or 'RegNo') to our database.
6. **What if the API fails?** The sync engine catches the error, aborts the sync, and logs a failure to prevent sending wrong reminders.

## PART 9 — DATABASE QUESTIONS
- **User:** Stores profile data, hashed password, and role. Required for authentication.
- **Form:** Stores the template (title, fields). Needed so faculty don't remake questions repeatedly.
- **Assignment:** The bridge table. Links a `User` (student) to a `Form`. Important field: `status` (Not Started, Submitted).
- **Submission:** Stores the actual answers provided by the student.
- **ReminderDelivery:** Logs every sent email. Prevents spamming students twice for the same milestone.
- **StudentSheetTracking:** Caches Google Sheet row data so the dashboard loads fast without hitting Google's API limits on every refresh.

## PART 10 — SECURITY VIVA
- **What is JWT?** A compact token proving the user logged in.
- **Why hash passwords?** If the database is breached, hackers cannot read plaintext passwords.
- **Auth vs Authz:** Authentication verifies *who* you are (Login). Authorization verifies *what* you can do (Role check).
- **Protected routes:** Routes wrapping with `protect` middleware require a valid JWT.
- **Environment variables:** `.env` files hide secrets (DB URI, SMTP pass) from source code.
- **Object-level Auth:** Even if a student has a valid JWT, the controller checks if `submission.studentId === req.user.id` before returning data.

## PART 11 — SCENARIO QUESTIONS
- **What happens if MongoDB goes down?** The API returns a 500 error. The React frontend catches this and displays a generic "System Offline" alert to the user.
- **What happens if email sending fails?** The `emailService` throws an error, and the reminder job saves a `failed` status in the DB so it can be retried later.
- **What happens if a student changes the URL to access another student's form?** The API controller checks the user ID inside the JWT against the Assignment owner ID and returns a 403 Forbidden.
- **What happens if a JWT expires?** The frontend receives a 401 response and redirects the user to the login screen.
- **What happens if two faculty members modify the same data?** The system operates on a "last write wins" basis, but generally, forms are locked for editing once assigned.

## PART 12 — CODE FLOW QUESTIONS
- **Which file handles login?** `server/controllers/authController.js`
- **Which middleware verifies JWT?** `server/middleware/authMiddleware.js`
- **Where are reminders scheduled?** `server/jobs/reminderJob.js`
- **Where is Google Sheet data retrieved?** `server/services/googleSheetsService.js`
- **Which model stores delivery status?** `server/models/ReminderDelivery.js`

## PART 13 — LIMITATIONS
- **Limitation:** Dependency on external email limits.
  **Why:** We use standard SMTP which has daily limits (e.g. 500/day for standard Gmail).
  **Solution:** Integrate a paid transactional service like SendGrid or AWS SES.
- **Limitation:** Google Sheet Service Account setup is manual.
  **Why:** OAuth2 implementation for individual users is complex and requires verified GCP apps.
  **Solution:** Upgrade to user-centric Google OAuth2 flows in the future.

## PART 14 — FUTURE ENHANCEMENTS
*(Make sure to label these as FUTURE)*
- Mobile application using React Native.
- Integration with third-party SMS/WhatsApp APIs (Twilio).
- AI-assisted form building (prompt-to-form).
- AWS S3 integration for uploading physical PDF documents.

## PART 15 — RAPID-FIRE VIVA
1. **Q:** What stack did you use? **A:** MERN stack.
2. **Q:** What handles routing in React? **A:** `react-router-dom`.
3. **Q:** How do you hash passwords? **A:** Using `bcryptjs`.
4. **Q:** What runs background jobs? **A:** `node-cron`.
5. **Q:** What port does React run on by default? **A:** Vite runs on 5173.
6. **Q:** What HTTP method is used for updating? **A:** PUT or PATCH.
7. **Q:** Where do you store JWTs? **A:** LocalStorage (or HTTP-only cookies).
8. **Q:** What library sends emails? **A:** Nodemailer.

## PART 16 — DIFFICULT EXTERNAL EXAMINER QUESTIONS
- **Q:** How does Node.js handle multiple requests if it is single-threaded?
  **Answer:** Through the Event Loop and asynchronous I/O. Blocking operations like database queries are pushed to worker threads, keeping the main thread free.
- **Q:** What is the difference between your `Form` model and `Assignment` model?
  **Answer:** `Form` is the template (the questions). `Assignment` is the instance of that form given to a specific student (contains the due date and status).
- **Q:** How do you ensure your cron job doesn't send 1,000 emails at exactly 12:00 AM and crash the server?
  **Answer:** The job processes assignments in batches using pagination/limit logic, and uses asynchronous `Promise.all` with concurrency control if needed, though for standard academic sizes, sequential processing is sufficient.

## PART 17 — DEMO VIVA (SEQUENCE)
1. **Admin Login:** "I will first log in as an Admin. Here you can see the system KPIs and User Management screen."
2. **Faculty Login:** "Switching to a Faculty account. I will go to the Form Builder, create an 'Event Registration' form, and assign it to a student with a deadline of tomorrow."
3. **Student Login:** "Now logging in as the assigned student. Notice the in-app notification. I will open the form, fill in the fields, and click Submit."
4. **Faculty Review:** "Back as Faculty, the dashboard instantly reflects the student's status as 'Submitted'. I will mark it 'Verified'."
5. **Google Sheet Demo:** "I will now connect an external Google Sheet. The system parses it, identifies two missing rows, and highlights them. I will click 'Trigger Reminder'."
6. **Admin Log:** "Finally, logging back as Admin, we check the Delivery Logs to prove the email was dispatched successfully."

## PART 18 — FINAL “ABOUT MY PROJECT” ANSWER
"My project, SUBMIVANTA, is an automated student information tracking system designed to eliminate manual administrative follow-ups in educational institutions. Using the MERN stack, I built a platform where faculty can dynamically create forms or connect external Google Sheets to track student data. Instead of faculty manually checking spreadsheets and sending emails to students who haven't submitted, SUBMIVANTA does it autonomously. It uses Node.js cron jobs to evaluate upcoming deadlines and missing fields, automatically dispatching targeted email reminders to pending students. Ultimately, it ensures 100% data collection compliance while saving educators countless hours of manual work."

---

## 19. ONE-PAGE VIVA CHEAT SHEET (Print this!)

**Project Title:** SUBMIVANTA: Automated Student Information Collection
**Tech Stack:** React, Vite, Node.js, Express, MongoDB, Mongoose, JWT.
**Core Logic:** Role-Based Access (Admin/Faculty/Student) + Cron Job Automation.

**Crucial Concepts to Memorize:**
1. **The Core Problem:** Manual follow-ups using scattered spreadsheets are time-consuming and error-prone.
2. **The Core Solution:** Centralized tracking + Autonomous Cron-based Email Reminders.
3. **How Reminders Work:** `reminderJob.js` (cron) checks `dueDate` in `Assignment` model ➔ compares with current time ➔ checks `ReminderDelivery` to prevent duplicates ➔ triggers `emailService.js`.
4. **How Sheets Work:** GCP Service Account authenticates ➔ reads rows ➔ maps identifiers to `User` DB ➔ flags empty required columns ➔ triggers targeted reminders.
5. **Security:** JWT (Stateless auth), bcrypt (Hashing), `authMiddleware.js` (Role validation & resource ownership checks).
6. **Database Pattern:** `Form` (Template) ➔ `Assignment` (Given to Student) ➔ `Submission` (Student's answers).

**Golden Rules for Answering:**
- If asked about *Speed*: Mention "React Virtual DOM" and "Node.js Asynchronous Event Loop".
- If asked about *Security*: Mention "JWT", "Bcrypt Hashing", and "Route Middleware".
- If asked about *Automation*: Mention "Node-cron scheduler running background tasks independently of user API requests."
- If asked about *Errors*: Be honest. Say, "We log failures in the DB (Delivery Logs) for Admins to review and retry later."
