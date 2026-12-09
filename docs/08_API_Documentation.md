# 08. API Documentation

The SUBMIVANTA backend exposes a RESTful API. All protected routes require a valid JWT passed in the `Authorization` header (`Bearer <token>`).

## Authentication (`/api/auth`)
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a new user account. |
| POST | `/api/auth/login` | Public | Authenticate and return JWT token. |
| GET | `/api/auth/me` | Authenticated | Retrieve current user profile. |

## Forms (`/api/forms`)
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | `/api/forms` | Faculty | Create a new form template. |
| GET | `/api/forms` | Faculty | List all forms owned by the faculty. |
| PUT | `/api/forms/:id` | Faculty | Update a draft form. |
| DELETE| `/api/forms/:id` | Faculty | Delete a form. |

## Assignments (`/api/assignments`)
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | `/api/assignments/assign` | Faculty | Assign a form to a student/group. |
| GET | `/api/assignments/faculty` | Faculty | Get all assignments created by faculty. |
| GET | `/api/assignments/student` | Student | Get forms assigned to the student. |
| PUT | `/api/assignments/:id/review`| Faculty | Mark assignment as Verified/Correction Required. |

## Submissions (`/api/submissions`)
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | `/api/submissions/:assignmentId` | Student | Submit or save draft responses for a form. |
| GET | `/api/submissions/assignment/:id` | Authenticated | Get the submission data for an assignment. |

## Google Sheet Tracking (`/api/sheet`)
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | `/api/sheet/connect` | Faculty | Validate and save spreadsheet ID and mappings. |
| GET | `/api/sheet/summary` | Faculty | Get tracking KPIs (total, complete, incomplete). |
| POST | `/api/sheet/sync` | Faculty | Trigger manual sync against Google Sheet data. |
| POST | `/api/sheet/remind` | Faculty | Dispatch reminders for missing sheet data. |

## Admin & Settings
| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| GET | `/api/admin/users` | Admin | List all registered users (paginated). |
| GET | `/api/admin/stats` | Admin | Get system KPIs. |
| GET | `/api/admin/reminders/log` | Admin | Fetch paginated reminder delivery logs. |
| GET | `/api/notifications/unread` | Authenticated | Get unread in-app notification count. |
