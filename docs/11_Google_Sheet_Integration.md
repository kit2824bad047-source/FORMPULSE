# 11. Google Sheet Integration

The Google Sheet integration allows Faculty to track data collected outside the SUBMIVANTA forms (e.g., external vendor forms, legacy spreadsheets) while still leveraging SUBMIVANTA's automated reminder capabilities.

## Connection & Authentication
The integration utilizes the **Google Sheets API v4**. Authentication is handled securely via a Google Cloud Platform (GCP) Service Account. 
- The backend stores the Service Account credentials via the `GOOGLE_APPLICATION_CREDENTIALS` environment variable.
- Faculty users simply input the Google Spreadsheet ID (extracted from the URL) into the SUBMIVANTA UI.
- The Faculty must share the specific Google Sheet with the Service Account email address with "Viewer" permissions.

## Data Synchronization Workflow (`googleSheetSyncEngine.js`)

1. **Scheduled Sync**: The `googleSheetAutoSyncJob` periodically triggers the sync engine for all active connections.
2. **Data Retrieval**: The engine fetches the raw rows from the specified Google Sheet.
3. **Header Mapping**: It parses the first row (headers) to locate the identifier column (typically "Email" or "Student ID").
4. **Student Resolution**: It matches the identifiers found in the sheet rows against the internal `StudentRoster` or `User` database to resolve exactly which student the row belongs to.
5. **Incomplete Detection (`sheetAnalyzer.js`)**: The engine scans the data columns for the resolved row. If required columns are empty or contain invalid placeholders, the row is marked as `incomplete`.
6. **State Storage**: The results are cached in the `StudentSheetTracking` collection for fast dashboard rendering.

## Reminder Dispatch
Once a student is identified as having missing/incomplete fields in the spreadsheet, the `googleSheetReminderJob` evaluates if a reminder is due. If so, it dispatches an email detailing the exact columns that are missing, and logs the action in `SheetReminderDelivery`.
