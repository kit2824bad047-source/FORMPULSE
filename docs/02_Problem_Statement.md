# 02. Problem Statement

## Background
Educational institutions regularly collect a vast amount of information from students, ranging from course registrations and feedback to compliance documents and event sign-ups. Traditionally, this is managed using a combination of standalone forms (like Google Forms), emails, and manually updated spreadsheets.

## The Problem
Relying on manual tools for information collection introduces several inefficiencies:
1. **Incomplete Student Responses**: Students often miss deadlines or submit partial information.
2. **Manual Follow-up**: Faculty must cross-reference submission lists with student rosters and manually email those who haven't responded.
3. **Fragmented Records**: Data is scattered across multiple spreadsheets and email threads, leading to a lack of centralized tracking.
4. **Difficulty Identifying Missing Information**: When tracking data in large spreadsheets, identifying specific missing cells or formatting issues is tedious and error-prone.
5. **Repeated Reminder Work**: Sending reminders before deadlines, on the deadline, and post-deadline consumes significant administrative hours.
6. **Limited Visibility**: Administrators lack top-level insights into how effectively information is being collected across different departments.

## How SUBMIVANTA Addresses the Problem
SUBMIVANTA centralizes the workflow. It allows faculty to create assignments and track them in real-time. By integrating automated cron jobs (schedulers) and Google Sheets, SUBMIVANTA can autonomously detect missing submissions or incomplete spreadsheet rows and trigger reminders directly to the relevant students, drastically reducing the manual workload for faculty.
