# SUBMIVANTA Security Architecture

This document outlines the security architecture and defensive mechanisms implemented across the SUBMIVANTA backend and frontend to ensure data protection, authorization integrity, and resilience against common web vulnerabilities.

---

## 1. Authentication & Session Management (JWT)

SUBMIVANTA uses JSON Web Tokens (JWT) for session management:
- **Generation:** Upon successful login or registration, a JWT is signed using `jsonwebtoken` with a 256-bit cryptographically secure `JWT_SECRET` loaded from environment variables.
- **Storage:** JWTs are never exposed in JSON response bodies or stored in `localStorage`. They are set exclusively as an `HttpOnly` cookie (`token`).
- **Cookie Security Flags:**
  - `httpOnly: true`: Blocks client-side JavaScript access (`document.cookie`), mitigating XSS-based session hijacking.
  - `secure: process.env.NODE_ENV === 'production'`: Enforces transmission over HTTPS in production. Set to `false` in local development to allow HTTP `localhost` testing without SSL configuration.
  - `sameSite`: Configured to `none` in production to permit cross-origin communication between the client SPA and the backend API (accompanied by strict CSRF defenses; see Section 8), and `lax` in local development.
- **Verification:** The `protect` middleware extracts and validates the token. It re-verifies the user document against MongoDB on every request (`select: '-password'`), ensuring that suspended, deleted, or role-modified accounts immediately lose access.

---

## 2. Role-Based Access Control (RBAC) & Registration Safeguards

The system strictly enforces three distinct roles: `admin`, `faculty`, and `student`.

- **Route Authorization:** The `authorize(...roles)` middleware gates endpoints based on `req.user.role`. For example, `/api/forms` and `/api/sheets` are restricted to `faculty`, and `/api/admin` is restricted to `admin`.
- **Privilege Escalation Prevention at Registration:**
  - `admin` registration requires matching the secret `ADMIN_INVITE_CODE`.
  - `faculty` registration requires matching the secret `FACULTY_INVITE_CODE`.
  - Attempts to register as `admin` or `faculty` without valid invite codes are rejected with `400 Bad Request` or `403 Forbidden`.
  - Public registration without an invite code defaults safely to the unprivileged `student` role.

---

## 3. Object-Level Authorization (IDOR Prevention)

To prevent Insecure Direct Object Reference (IDOR) attacks:
- **Forms:** Faculty members can only view (`GET /api/forms/:id`), edit (`PATCH /api/forms/:id`), or delete forms where `form.createdBy.toString() === req.user.id.toString()`. Cross-faculty access is rejected with `403 Forbidden`.
- **Assignments:** Faculty can only assign forms they created.
- **Submissions:** Students can only view or submit for assignments linked directly to their user ID (`assignment.student === req.user.id`). Submissions on behalf of other students are rejected. Faculty can only review submissions for their own forms.
- **Google Sheet Integrations:** Faculty can only inspect, sync, or trigger reminders for sheets belonging to their account (`connection.facultyId === req.user.id`).
- **Notifications:** Users can only view, mark as read, or delete notifications addressed to them.

---

## 4. Input Validation & Data Sanitization

Sanitization is mounted globally in `server/app.js` through `server/middleware/securitySanitize.js`:
- **NoSQL Injection Prevention (`express-mongo-sanitize`):** Strips keys starting with `$` or `.` from `req.body`, `req.params`, and `req.query` in-place, compatible with Express 5 request objects.
- **Cross-Site Scripting (`xss-clean`):** Sanitizes user inputs in request bodies, parameters, and queries by encoding HTML entities to prevent stored or reflected script injection.
- **HTTP Parameter Pollution (`hpp`):** Protects against duplicate query string parameter pollution by selecting the last parameter value and isolating polluted arrays.
- **Schema Validation:** Mongoose schemas enforce data types, enum boundaries, field requirements, and maximum length constraints.

---

## 5. Cross-Site Request Forgery (CSRF) Defense

Because production deployments may use cross-origin cookies (`SameSite=None`), a defense-in-depth CSRF architecture is enforced by `server/middleware/csrfProtection.js`:
- **Origin & Referer Verification:** State-changing HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`) validate `req.headers.origin` and `req.headers.referer` against the explicit CORS whitelist (`CLIENT_URL`). Untrusted origins are rejected with `403 Forbidden`.
- **Custom Header Enforcement:** The client API service (`api.js`) includes `X-Requested-With: XMLHttpRequest`, `X-SUBMIVANTA-Client: true`, and `X-FormPulse-Client: true` on all mutating requests. Standard cross-origin browser form submissions cannot forge custom headers without passing a CORS preflight check.

---

## 6. Password Storage & Policy

- **Minimum Length:** Passwords must be at least **8 characters** (enforced both at the Mongoose schema level and in the registration controller).
- **Maximum Length:** Capped at 128 characters to prevent DoS via CPU exhaustion during hashing.
- **Hashing Algorithm:** Uses `bcryptjs` with 10 salt rounds executed in a Mongoose `pre('save')` hook. Plaintext passwords are never persisted.
- **Query Stripping:** The `password` field has `select: false` on the User schema, preventing accidental leakage in database queries or JSON responses.
- **Timing Attack Mitigation:** Authentication verifies credentials with constant-time bcrypt comparison even when a user is not found.

---

## 7. Security Headers (Helmet)

The `helmet` middleware is configured globally in `server/app.js` with:
- **Content-Security-Policy (CSP):** Restricts script, style, image, connect, and frame ancestor sources (`defaultSrc: ["'self'"]`, `frameAncestors: ["'self'"]`).
- **Frameguard:** Configured with `action: 'sameorigin'` to prevent UI clickjacking.
- **MIME Sniffing & Transport Security:** Enables `X-Content-Type-Options: nosniff` and `Strict-Transport-Security` (HSTS in production).

---

## 8. Rate Limiting (Brute Force & DoS Prevention)

Powered by `express-rate-limit`:
- **Auth Limiter:** Strict limits on `/api/auth/*` endpoints (e.g., 20 requests per 15 minutes per IP) to prevent credential stuffing and brute-force registration.
- **Action Limiter:** Tiered limits on expensive operations such as email dispatch and roster imports.
- **General Limiter:** Applied across all other `/api/*` endpoints to protect backend services from resource exhaustion.
- **Body Limit:** Express JSON body parser enforces a `100kb` maximum payload limit.

---

## 9. Error Handling & Information Disclosure

- **Centralized Error Handler (`server/middleware/errorHandler.js`):** Intercepts exceptions and returns standardized JSON responses.
- **Stack Trace Suppression:** Internal server errors suppress stack traces and database implementation details in production (`NODE_ENV === 'production'`).
- **CORS Error Handling:** Untrusted origins produce predictable `403 Forbidden` responses rather than unhandled exceptions.

---

## 10. Secrets Management & Operational Security

- **Environment Variables:** All secrets (JWT secret, database connection strings, Google Service Account keys, SMTP credentials, invite codes) are loaded strictly via environment variables.
- **Packaging & Distribution Security:**
  - Real `.env` files must NEVER be committed to Git or bundled into release archives (zips).
  - Both `.gitignore` and `server/.gitignore` exclude `.env` and `.env.*` (preserving only safe template files `.env.example` and `.env.production.example`).
  - If a secret is ever exposed or included in an archive, it must be rotated immediately:
    1. Revoke the Google Cloud Service Account key in the Google Cloud Console and generate a new key.
    2. Revoke the Gmail / SMTP App Password in Google Account Security.
    3. Generate a new cryptographically random `JWT_SECRET`.
    4. Rotate `ADMIN_INVITE_CODE` and `FACULTY_INVITE_CODE`.
    5. Update admin credentials from any default passwords.
