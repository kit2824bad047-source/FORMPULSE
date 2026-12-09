# 14. Deployment

SUBMIVANTA is designed to be deployed as two distinct services (Frontend and Backend) or as a monolith where the Node.js server serves the static React build.

## Prerequisites
- Node.js environment (v18+)
- MongoDB cluster (MongoDB Atlas recommended)
- Configured SMTP Provider (e.g., Gmail App Passwords, SendGrid)
- Google Cloud Platform Service Account JSON (for Sheets integration)

## Environment Configuration
The production environment requires the following variables configured securely on the host (e.g., via Heroku Config Vars, Vercel Env, or a production `.env` file):

```env
NODE_ENV=production
PORT=5000
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/submivanta
JWT_SECRET=your_secure_random_string
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
GOOGLE_SERVICE_ACCOUNT_EMAIL=service-account@project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

## Build & Deployment Steps

### 1. Frontend Build
Navigate to the client directory and build the React application for production using Vite:
```bash
cd client
npm install
npm run build
```
This generates optimized static files in the `client/dist` directory.

### 2. Backend Deployment
The Node.js backend acts as the API server. In a monolithic deployment, Express is configured to serve the `client/dist` folder for non-API routes.

```bash
cd server
npm install --production
npm start
```

### 3. Verification & Health Checks
After deployment:
1. Verify the frontend loads without console errors.
2. Verify API connectivity by logging in.
3. Verify background jobs are running by checking server logs (cron jobs initialize on server startup).
4. Send a test manual reminder to verify SMTP connectivity.
