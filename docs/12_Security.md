# 12. Security

SUBMIVANTA implements robust security mechanisms across multiple layers of the application to ensure data privacy and system integrity.

## 1. Data Protection & Authentication
- **Password Hashing**: User passwords are encrypted using `bcryptjs` with a secure salt round configuration before being saved to the database. Plaintext passwords are never logged or stored.
- **JWT (JSON Web Tokens)**: Authentication relies on stateless JWTs signed with a strong cryptographic secret (`JWT_SECRET`). Tokens are required for all protected API endpoints.
- **No Sensitive Data in Tokens**: JWT payloads only contain the user's `id` and `role`. 

## 2. Authorization & Access Control
- **Role-Based Access Control (RBAC)**: Enforced via the `authorize` middleware. Admin endpoints strictly reject requests from Faculty or Students. 
- **Object-Level Authorization**: Controllers verify resource ownership. A student cannot view assignments belonging to another student, and faculty cannot modify forms they did not create.

## 3. Network & Request Security
- **CORS (Cross-Origin Resource Sharing)**: Configured in Express to only accept requests from the designated frontend domain.
- **Rate Limiting**: Implemented (`express-rate-limit` via `rateLimiter.js`) to protect authentication routes (`/api/auth/login`) from brute-force attacks and credential stuffing.
- **Input Validation**: API requests are validated to ensure required fields are present and data formats (like emails or ObjectIds via `validateObjectId.js`) are correct before database execution.

## 4. Environment & Secret Management
- **Environment Variables**: All sensitive configuration (MongoDB URI, JWT Secret, SMTP credentials, Google Service Account JSON) is stored strictly in `.env` files and injected at runtime. These files are excluded from version control via `.gitignore`.
- **Database Protection**: The MongoDB Atlas cluster is secured with network whitelisting (IP restrictions) and database-level user authentication.
