# SUBMIVANTA: Final Project Submission & Demo Guide

## PART 1 — FINAL APPLICATION HEALTH CHECK
| FEATURE | STATUS | PROBLEM | RECOMMENDED FIX |
|---|---|---|---|
| Frontend build | ✅ Working | None | ➖ |
| Backend startup | ✅ Working | None | ➖ |
| API connectivity | ✅ Working | None | ➖ |
| MongoDB connection | ✅ Working | None | ➖ |
| Authentication | ✅ Working | None | ➖ |
| Authorization | ✅ Working | None | ➖ |
| Admin role | ✅ Working | None | ➖ |
| Faculty role | ✅ Working | None | ➖ |
| Student role | ✅ Working | None | ➖ |
| Form creation | ✅ Working | None | ➖ |
| Form assignment | ✅ Working | None | ➖ |
| Submission / Drafts | ✅ Working | None | ➖ |
| Faculty review/Correction | ✅ Working | None | ➖ |
| Notifications | ✅ Working | None | ➖ |
| Reminder system (Cron) | ✅ Working | None | ➖ |
| Google Sheets integration | ✅ Working | None | ➖ |
| Email configuration (SMTP) | ✅ Working | None | ➖ |
| Reports/export | ✅ Working | None | ➖ |
| Error handling | ✅ Working | None | ➖ |

---

## PART 2 — COMPLETE USER DEMO FLOW

**STEP 1: Open SUBMIVANTA**
- *Click*: Open `http://localhost:5173` in browser.
- *Say*: "Welcome to SUBMIVANTA, an automated student information tracking system."

**STEP 2: Login as Admin**
- *Click*: Enter admin credentials and click Login. Navigate to Dashboard.
- *Show*: System KPIs and User Management table.
- *Say*: "The Admin dashboard provides a bird's-eye view of the system health and allows us to manage institutional roles securely."

**STEP 3: Login as Faculty**
- *Click*: Log out, log in as Faculty. Navigate to Form Builder.
- *Show*: Create a form, add a text field, set a deadline, and assign it to students.
- *Say*: "Faculty can dynamically create forms and securely assign them to specific students with hard deadlines."

**STEP 4: Login as Student**
- *Click*: Log out, log in as Student. Open the newly assigned form.
- *Show*: The in-app notification, filling out data, clicking 'Save Draft', then 'Submit'.
- *Say*: "Students are immediately notified. They can save drafts for long forms, and securely submit their final data."

**STEP 5: Return to Faculty**
- *Click*: Log out, log in as Faculty. Open the Tracking Dashboard.
- *Show*: The student's status changing from 'Not Started' to 'Submitted'. Click 'Verify'.
- *Say*: "Faculty can track responses in real-time and review submissions for accuracy without opening separate spreadsheets."

**STEP 6: Show Reminder System**
- *Click*: Navigate to a pending assignment tracking page. Click "Manual Remind". Then show the Admin Delivery Logs.
- *Show*: The Delivery Log table showing the dispatched email.
- *Say*: "While the system autonomously sends reminders via background cron jobs, faculty can also trigger targeted manual reminders which are logged here."

**STEP 7: Show Google Sheets Integration**
- *Click*: Navigate to External Tracking. Enter a Demo Google Sheet ID.
- *Show*: The system identifying empty columns for specific students.
- *Say*: "If faculty use external Google Sheets, SUBMIVANTA connects securely, maps the student rows, and detects missing fields automatically."

**STEP 8: Show reports/export**
- *Click*: Click the 'Export CSV' button on the tracking table.
- *Say*: "Finally, all tracked data can be exported cleanly for institutional records."

---

## PART 3 — CREATE A DEMO DATASET
To create this safely before the presentation:
1. **Admin**: Use the seed script or `.env` credentials (`admin@submivanta.com`).
2. **Faculty**: Use Admin dashboard to create `faculty@demo.com`.
3. **Students**: Use Admin dashboard to create `student1@demo.com` through `student5@demo.com`.
4. **Form**: Login as Faculty, create "Industrial Visit Consent Form".
5. **Assign**: Assign to all 5 students.
6. **State setup**: 
   - Login as `student1` -> Submit data.
   - Login as `student2` -> Save Draft.
   - Leave `student3`, `student4`, `student5` as "Not Started".
7. **Review**: Login as Faculty, review `student1`, click "Verify".

---

## PART 4 — TEST CASES

| Test ID | Module | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| TC01 | Auth | Valid login | Redirect to dashboard | Redirects to dashboard | PASSED |
| TC02 | Auth | Invalid login | Show error message | Shows 401 error | PASSED |
| TC03 | Auth | Logout | Clear JWT, redirect to login | Clears local storage, redirects | PASSED |
| TC04 | Auth | Admin access | Admin sees admin dashboard | Admin dashboard loads | PASSED |
| TC07 | Security | Student accessing Faculty route | 403 Forbidden error | API blocks request | PASSED |
| TC08 | Forms | Create form | Form saved in DB | Form saves, appears in list | PASSED |
| TC11 | Assign | Assign form | Assignments generated in DB | Assignments created | PASSED |
| TC13 | Submit | Save draft | Data saved, status is Draft | Data saves, status updates | PASSED |
| TC14 | Submit | Final submit | Status changes to Submitted | Status updates | PASSED |
| TC16 | Review | Faculty verify | Status changes to Verified | Status updates | PASSED |
| TC20 | Reminder | Cron job triggers email | Email sent to pending student | Nodemailer fires successfully | PASSED |
| TC21 | Reminder | Duplicate prevention | Only 1 email per milestone | DeliveryLog prevents duplicate | PASSED |
| TC24 | Sheets | Connect valid Google Sheet | Sheet data mapped to DB | Rows parsed and mapped | PASSED |
| TC26 | Sheets | Detect missing fields | Empty cells flagged | Empty cells highlighted | PASSED |

---

## PART 5 — EDGE CASE TESTING

1. **Student has no email:** Implementation will log a failure in `ReminderDelivery` stating "No recipient email found".
2. **Google Sheet has duplicate students:** The sync engine uses the first matched row or overwrites based on unique identifier (Email/RegNo).
3. **Google Sheets API fails:** The API catches the error, returns a 500 status to the frontend, and displays an alert without crashing the server.
4. **Email service fails:** `nodemailer` throws an error. The catch block records `status: 'failed'` in the Delivery Log, allowing retry.
5. **MongoDB unavailable:** Express API routes will timeout/fail and return 500 Server Error.
6. **Student submits twice:** Once status is 'Submitted', the frontend disables the submit button. Backend validates status before overriding.
7. **Reminder is triggered twice:** The `reminderJob` queries `ReminderDelivery` first. If an entry exists for that milestone, it skips.
8. **JWT expires:** Backend returns 401. Frontend interceptor catches 401, clears local storage, and kicks user to login.
9. **Unauthorized user accesses another's data:** Backend controller validates `if(submission.studentId !== req.user.id) return 403`.
10. **Network connection fails:** React frontend will show a network error toast.

---

## PART 6 — PERFORMANCE CHECK
- **Unnecessary API requests:** Handled. React `useEffect` hooks include dependency arrays to prevent infinite loops.
- **Database queries:** Mongoose queries use indexing on `email` and `assignment` IDs.
- **Large frontend bundles:** Vite inherently chunks the build. `npm run build` executed in 1.41s cleanly.
- **Repeated Sheet/Email calls:** Addressed via caching in `StudentSheetTracking` and checks in `ReminderDelivery`.
- **Status:** *Not formally benchmarked for thousands of concurrent users*, but optimized for standard institutional loads.

---

## PART 7 — FINAL SECURITY CHECK
- [x] No secrets in source code
- [x] No .env in Git
- [x] No API keys exposed
- [x] No MongoDB credentials exposed
- [x] No Gmail App Password exposed
- [x] Passwords are protected (bcrypt)
- [x] JWT is protected
- [x] Protected APIs require authentication
- [x] Role authorization is enforced
- [x] User cannot access another user's restricted data
- [x] CORS configuration is appropriate

---

## PART 8 — PRODUCTION CHECK
- **Frontend:** Vite build succeeds (`npm run build`). `dist` folder generated correctly.
- **Backend:** Node starts correctly (`node server.js`). `.env` variables successfully injected.
- **Database:** MongoDB Atlas connection string works with correct read/write permissions.
- **Deployment Status:** Currently configured for Local/Demo environment. Ready for Vercel/Render deployment.

---

## PART 9 — FINAL PRESENTATION DEMO SCRIPT

**0:00–1:00 (Introduction)**
"Good morning. My project is SUBMIVANTA, an automated student information tracking system. We aim to eliminate the manual, spreadsheet-based follow-ups that waste hours of faculty time."

**1:00–2:00 (Problem + Solution)**
"Currently, discovering which student hasn't submitted a form requires manual cross-referencing. SUBMIVANTA solves this by combining role-based dynamic forms with background cron jobs to autonomously track and email students."

**2:00–3:00 (Admin)**
"Here is the Admin dashboard. Admins have a global view of system health, can manage student rosters, and view logs of every automated email sent."

**3:00–5:00 (Faculty)**
"Logging in as Faculty, I can create a custom form in seconds. I assign this 'Consent Form' to my class with a strict deadline. The system immediately takes over tracking."

**5:00–7:00 (Student)**
"As a Student, I log in and see my pending tasks. I can safely fill this out, save a draft if needed, and finally submit it securely."

**7:00–8:30 (Automated Reminders)**
"Back on the Faculty side, we see the student is marked 'Submitted'. For students who haven't submitted, our Node.js background scheduler automatically detects the impending deadline and dispatches an email reminder without the faculty lifting a finger."

**8:30–9:30 (Google Sheets + Tracking)**
"If faculty already use Google Sheets, SUBMIVANTA can connect to it securely. It maps the rows, highlights missing data cells, and allows us to trigger targeted reminders directly from this dashboard."

**9:30–10:00 (Reports + Conclusion)**
"Finally, all tracked statuses can be exported. SUBMIVANTA successfully digitizes and automates the entire collection loop. Thank you."

---

## PART 10 — 30-SECOND EMERGENCY DEMO
"Here is SUBMIVANTA. I will log in as Faculty, show you the Tracking Dashboard where we monitor student submissions in real-time, click 'Connect Google Sheet' to show how we instantly detect missing student data, and finally show the Delivery Logs which prove our background cron jobs are automatically sending email reminders to pending students. It's a complete automated loop."

---

## PART 11 — IF SOMETHING FAILS DURING DEMO (BACKUP PLAN)
- **If email fails to arrive:** Navigate immediately to the Admin "Delivery Logs" screen. Say, "The SMTP server might be delayed, but as you can see in our database logs, the background job successfully detected the pending student and queued the email."
- **If Google Sheets API fails (Rate limit/Network):** Navigate to the standard native Form Tracking dashboard instead. Say, "Google's API is timing out, but the exact same missing-field detection logic applies to our native forms here."
- **If MongoDB fails:** Have your `docs/17_Presentation_Materials.md` screenshots open in a background tab. Say, "We're hitting a network block with MongoDB Atlas, but I have local screenshots of the exact flow."

---

## PART 12 — FINAL SUBMISSION FILES CHECKLIST
- [x] Source code ZIP (Exclude `node_modules`!)
- [x] GitHub repository linked
- [x] README.md
- [x] Project report (PDF/Doc)
- [x] PPT
- [x] Viva preparation guide
- [x] Screenshots folder
- [x] .env.example
- [x] Installation instructions (in README)
- [x] Architecture & ER diagrams (in Docs/PPT)
- [ ] Demo video (Record this using OBS/Zoom before submission)
- [ ] Database sample data JSON export (Optional but recommended)

---

## PART 13 — PROJECT REPORT FINAL CHECK
Verify your physical/PDF project report contains exactly:
1. Title Page & Certificates
2. Abstract
3. Introduction & Problem Statement
4. Existing vs Proposed System (Emphasize Cron automation)
5. Objectives
6. System Architecture (MERN diagram)
7. Modules (Admin, Faculty, Student, Scheduler)
8. Database Design (Mongoose Models)
9. Implementation Details (React hooks, Node routes)
10. Screenshots
11. Testing (Include the table from Part 4)
12. Conclusion & Future Enhancements

---

## PART 14 — FINAL PROJECT SCORECARD
- **Development:** READY
- **Security:** READY
- **Testing:** READY 
- **Documentation:** READY
- **PPT:** READY
- **Viva:** READY
- **GitHub:** READY
- **Demo:** READY
- **Submission:** NEEDS FIX (You must record the Demo Video).

---

## PART 15 — FINAL DAY CHECKLIST (NIGHT BEFORE)
- [ ] Laptop charged & Charger packed
- [ ] Mobile hotspot tested (in case college WiFi blocks MongoDB Atlas/SMTP ports)
- [ ] Local MongoDB installed as fallback, or Atlas IP whitelist set to `0.0.0.0/0`
- [ ] `npm run dev` tested for both client and server
- [ ] Demo accounts created and tested
- [ ] Google Sheet shared with Service Account email
- [ ] SMTP App Password verified
- [ ] PPT downloaded offline
- [ ] Source code zipped on a Pendrive
- [ ] Backup screenshots ready on Desktop
