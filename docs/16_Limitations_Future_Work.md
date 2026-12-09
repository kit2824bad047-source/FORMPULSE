# 16. Limitations & Future Work

While SUBMIVANTA successfully automates student information collection and follow-up, there are inherent limitations in the current implementation. 

## Current Limitations

1. **Email Provider Dependency**: The system currently relies on standard SMTP via `nodemailer`. If using a basic Gmail account, delivery is subject to stringent daily limits (e.g., 500 emails/day) and aggressive spam filtering. A dedicated transaction email service is required for large institutions.
2. **Google Service Account Requirement**: The Google Sheet integration requires administrative setup of a GCP Service Account. Faculty cannot simply click "Login with Google" (OAuth2) to connect their personal sheets yet; they must share the sheet manually with the service account email.
3. **Channel Limitations**: Currently, reminders are dispatched primarily via Email and In-App notifications. Infrastructure for SMS, WhatsApp, and Push exists in the database schema (`ChannelDelivery`) but requires integration with third-party providers (e.g., Twilio) to be fully functional.
4. **Single-Server Scheduler**: The `node-cron` jobs run in the memory of the Node.js process. If the application is scaled horizontally across multiple instances (e.g., Docker Swarm, Kubernetes without leader election), duplicate cron jobs may run simultaneously, potentially causing duplicate reminder dispatches.
5. **No File Uploads**: The form builder currently supports text, dates, and selections, but lacks the ability for students to upload binary files (e.g., PDF transcripts or images).

## Future Enhancements (FUTURE WORK)

1. **OAuth2 Sheet Connection**: Upgrade the Google integration to use user-based OAuth2 flows, allowing faculty to grant access to their sheets with a single click without manual sharing.
2. **Distributed Job Queue**: Migrate background jobs from in-memory `node-cron` to a distributed queue system like Redis + BullMQ to safely support horizontal server scaling.
3. **Cloud Object Storage (AWS S3)**: Implement file upload fields in the Form Builder, storing student document submissions securely in an S3 bucket with signed URLs.
4. **Third-Party Messaging Integrations**: Complete the SMS and WhatsApp delivery channels by integrating Twilio or MessageBird APIs for more urgent notifications.
5. **Advanced Institutional Reporting**: Create cross-department analytical dashboards for Admins to compare form completion speeds across different faculties or courses.
6. **AI-Assisted Form Generation**: Implement LLM integration allowing faculty to type a prompt (e.g., "Create a field trip consent form") and auto-generate the necessary form schema.
