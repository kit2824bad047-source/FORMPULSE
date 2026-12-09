# 09. Authentication & Authorization

SUBMIVANTA implements secure, stateless authentication using JSON Web Tokens (JWT) and strict Role-Based Access Control (RBAC).

## Authentication Flow
1. **Login Request**: User submits email and password.
2. **Verification**: The backend queries the `User` model. `bcrypt` compares the provided password with the hashed password stored in MongoDB.
3. **Token Generation**: If valid, the backend signs a JWT containing the user's `id` and `role`. 
4. **Storage**: The client stores the JWT securely (in local storage/session) and attaches it as a `Bearer` token to the `Authorization` header of subsequent API requests.

## Middleware implementation
The `authMiddleware.js` file handles request verification:

### 1. `protect`
Verifies the JWT signature using the `JWT_SECRET` environment variable. If valid, it attaches the `req.user` object to the request. If invalid, expired, or missing, it returns a `401 Unauthorized`.

### 2. `authorize(...roles)`
A higher-order middleware used after `protect`. It checks if `req.user.role` exists in the allowed roles array.
- Example usage: `router.post('/assign', protect, authorize('faculty'), assignController)`
- If a Student attempts to hit a Faculty route, the middleware returns `403 Forbidden`.

## Object-Level Authorization
Beyond role checks, the controllers implement resource ownership validation:
- A Faculty member can only view or modify `Forms` where `form.createdBy === req.user.id`.
- A Student can only submit data for an `Assignment` where `assignment.student === req.user.id`.
This prevents users from manipulating IDs in the URL to access other users' data.
