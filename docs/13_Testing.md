# 13. Testing Documentation

SUBMIVANTA utilizes a comprehensive testing strategy using **Jest** and **Supertest** to ensure backend stability and reliable API functionality.

## Test Suites

The testing architecture is organized primarily around backend integration and unit tests, located in the `server/tests/` directory.

### 1. API Route Testing (`apiRoutes.test.js`)
Integration tests that verify HTTP endpoints respond correctly.
- **Authentication Tests**: Verifies user registration, login success, invalid password rejection, and JWT generation.
- **Authorization Tests**: Ensures that a Student token attempting to access Admin or Faculty routes returns a `403 Forbidden` or `401 Unauthorized`.
- **Form & Assignment Tests**: Verifies that forms can be created and properly assigned to database users.

### 2. Service Unit Tests
- **Reminder Logic Tests**: Validates the core logic that calculates due date differences and determines if a reminder threshold (e.g., 48 hours) has been crossed.
- **Email Preference Tests**: Ensures the delivery engine respects global suppression lists or disabled flags in `ReminderSettings`.

## Executing Tests

To run the test suite locally:

1. Navigate to the server directory:
   ```bash
   cd server
   ```
2. Ensure development dependencies are installed:
   ```bash
   npm install
   ```
3. Run the Jest test command:
   ```bash
   npm test
   ```

*Note: Tests utilize an in-memory database or a separate test MongoDB URI to prevent polluting development or production data.*
