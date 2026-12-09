/**
 * emailService.js — Reusable email-sending utility for SUBMIVANTA.
 *
 * All SMTP credentials are read exclusively from environment variables.
 * No credentials, tokens, or student data are ever written to logs.
 *
 * ── Required environment variables ──────────────────────────────────────────
 *  EMAIL_HOST     SMTP hostname          e.g. smtp.gmail.com
 *  EMAIL_PORT     SMTP port              e.g. 587
 *  EMAIL_SECURE   'true' for TLS/465, 'false' for STARTTLS/587  (default false)
 *  EMAIL_USER     SMTP auth username
 *  EMAIL_PASS     SMTP auth password / app password
 *  EMAIL_FROM     Sender string          e.g. SUBMIVANTA Notifications <no-reply@example.edu>
 *
 * ── Optional environment variables ──────────────────────────────────────────
 *  EMAIL_DISPLAY_TIMEZONE   IANA timezone used for date formatting in emails
 *                           Falls back to TZ, then UTC.
 *                           Example: 'Asia/Kolkata', 'America/New_York'
 *
 * ── Behaviour when not configured ───────────────────────────────────────────
 *  If any required variable is absent, sendEmail() returns
 *  { success: false, error: 'Email service not configured' } immediately.
 *  No exception is thrown; the application continues to work without email.
 *
 * ── Safe logging rules ───────────────────────────────────────────────────────
 *  • Email addresses are masked to 'ab***@domain.tld' in every log line.
 *  • Only SMTP error codes (e.g. ECONNREFUSED, EAUTH) are logged — never the
 *    full SMTP exchange, which may contain partial credential echoes.
 *  • Message bodies, student names, and form content are never logged.
 *  • Provider message IDs are logged on success (they contain no sensitive data).
 */

'use strict';

const nodemailer = require('nodemailer');
const { escapeHtml, escapeAttr } = require('../utils/htmlHelper');

// ── Configuration ─────────────────────────────────────────────────────────────

// Dynamic configuration checks — evaluated dynamically against process.env
function isEmailConfigured() {
  return Boolean(
    process.env.EMAIL_HOST &&
    process.env.EMAIL_PORT &&
    process.env.EMAIL_USER &&
    process.env.EMAIL_PASS &&
    process.env.EMAIL_FROM
  );
}

function getEmailConfigStatus() {
  const vars = ['EMAIL_HOST', 'EMAIL_PORT', 'EMAIL_SECURE', 'EMAIL_USER', 'EMAIL_PASS', 'EMAIL_FROM'];
  return vars.map(v => `${v}: ${process.env[v] ? 'SET' : 'MISSING'}`).join(', ');
}

// Timezone used when formatting dates inside email templates.
// Precedence: EMAIL_DISPLAY_TIMEZONE > TZ > 'UTC'
const DISPLAY_TZ = process.env.EMAIL_DISPLAY_TIMEZONE || process.env.TZ || 'UTC';

// Warn once at startup — but not in test mode (tests mock sendEmail directly).
if (!isEmailConfigured() && process.env.NODE_ENV !== 'test') {
  console.warn(
    `[emailService] ⚠️  Email not configured (${getEmailConfigStatus()}) — ` +
    'EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS, and EMAIL_FROM are all required. ' +
    'Email sending is disabled until these env vars are set.',
  );
}

// ── Transporter (lazy, with reset support) ────────────────────────────────────

let _transporter = null;

/**
 * Build or return the cached nodemailer transporter.
 * Returns null when email is not configured.
 */
function getTransporter() {
  if (_transporter) return _transporter;
  if (!isEmailConfigured()) return null;

  _transporter = nodemailer.createTransport({
    host:   process.env.EMAIL_HOST,
    port:   parseInt(process.env.EMAIL_PORT, 10),
    secure: process.env.EMAIL_SECURE === 'true',  // true → implicit TLS (port 465)
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    // Conservative timeouts — prevents scheduler runs from hanging on bad SMTP
    connectionTimeout: 10_000,   // 10 s to establish TCP connection
    greetingTimeout:   10_000,   // 10 s for server greeting
    socketTimeout:     15_000,   // 15 s of socket inactivity
  });

  return _transporter;
}

/**
 * Discard the cached transporter so the next call to getTransporter()
 * creates a fresh one.  Called after a verify failure or in tests.
 */
function resetTransporter() {
  if (_transporter) {
    try { _transporter.close(); } catch { /* ignore */ }
    _transporter = null;
  }
}

// ── verifyConnection ─────────────────────────────────────────────────────────

/**
 * Attempt to verify the SMTP connection.  Called once at server startup.
 * Logs a clear, actionable message on failure without exposing credentials.
 * Never throws.
 *
 * @returns {Promise<boolean>} true if SMTP is reachable and credentials work.
 */
async function verifyConnection() {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`[emailService] ⚠️  SMTP verification skipped: email credentials not configured (${getEmailConfigStatus()}).`);
    }
    return false;
  }

  const transporter = getTransporter();
  try {
    await transporter.verify();
    console.log(
      `[emailService] ✅ SMTP connection verified — host: ${process.env.EMAIL_HOST}:${process.env.EMAIL_PORT}`,
    );
    return true;
  } catch (err) {
    // Reset the transporter so the next attempt creates a fresh connection.
    resetTransporter();

    // Log error code and type only — never the full SMTP exchange.
    const safe = safeSMTPError(err);
    console.warn(
      `[emailService] ⚠️  SMTP verify failed — ${safe}. ` +
      'Check EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS, and EMAIL_SECURE in your .env file.',
    );
    return false;
  }
}

// ── sendEmail ─────────────────────────────────────────────────────────────────

// Simple RFC-5321 surface check — catches null, empty, and missing '@'.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Send one email.
 *
 * @param {object}  opts
 * @param {string}  opts.to       Recipient address  (validated before sending)
 * @param {string}  opts.subject  Subject line
 * @param {string}  opts.html     HTML body
 * @param {string}  [opts.text]   Plain-text fallback (auto-stripped from HTML if omitted)
 *
 * @returns {Promise<{success: boolean, messageId?: string, error?: string}>}
 *   Never throws.  Failures return { success: false, error: '<safe message>' }.
 */
async function sendEmail({ to, subject, html, text } = {}) {
  const globalMock = globalThis.__submivanta_emailService__ || globalThis.__formpulse_emailService__;
  if (globalMock && globalMock.sendEmail !== sendEmail) {
    return globalMock.sendEmail({ to, subject, html, text });
  }

  // ── Guard: service not configured ────────────────────────────────────────
  if (!isEmailConfigured()) {
    return { success: false, error: 'Email service not configured' };
  }

  // ── Guard: required fields ────────────────────────────────────────────────
  if (!to || typeof to !== 'string' || !to.trim()) {
    return { success: false, error: 'Recipient email address is missing' };
  }
  const cleanTo = to.trim();
  if (!EMAIL_RE.test(cleanTo)) {
    // Log masked version — never log the raw invalid address which may contain PII
    console.warn(
      `[emailService] ⚠️  Skipping send — invalid recipient address: ${maskEmail(cleanTo)}`,
    );
    return { success: false, error: 'Invalid recipient email address' };
  }
  if (!subject || !html) {
    return { success: false, error: 'subject and html are required' };
  }

  // ── Send ──────────────────────────────────────────────────────────────────
  const transporter = getTransporter();

  try {
    const info = await transporter.sendMail({
      from:    process.env.EMAIL_FROM,
      to:      cleanTo,
      subject,
      html,
      text:    text || htmlToPlainText(html),
    });

    // Safe log: masked recipient + provider message ID only.
    console.log(
      `[emailService] ✉️  Accepted by provider — to: ${maskEmail(cleanTo)} | id: ${info.messageId}`,
    );
    return { success: true, messageId: info.messageId };

  } catch (err) {
    // On auth / TLS failure, reset transporter so next attempt reconnects.
    if (err.code === 'EAUTH' || err.code === 'ESOCKET' || err.code === 'ECONNREFUSED') {
      resetTransporter();
    }

    const safe = safeSMTPError(err);
    console.error(
      `[emailService] ❌ Delivery failed — to: ${maskEmail(cleanTo)} | ${safe}`,
    );
    return { success: false, error: safe };
  }
}

// ── Date formatting helper ────────────────────────────────────────────────────

/**
 * Format a Date value for display in email templates.
 * Respects the configured DISPLAY_TZ timezone.
 *
 * @param {Date|string|number} date
 * @param {'long'|'short'} [style='long']
 * @returns {string}  e.g. "Monday, 23 September 2026 at 09:00 AM IST"
 */
function formatEmailDate(date, style = 'long') {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return 'Invalid date';

  try {
    if (style === 'short') {
      return d.toLocaleString('en-GB', {
        timeZone: DISPLAY_TZ,
        day:      '2-digit',
        month:    'short',
        year:     'numeric',
        hour:     '2-digit',
        minute:   '2-digit',
        hour12:   false,
      });
    }
    return d.toLocaleString('en-GB', {
      timeZone: DISPLAY_TZ,
      weekday:  'long',
      day:      'numeric',
      month:    'long',
      year:     'numeric',
      hour:     '2-digit',
      minute:   '2-digit',
      hour12:   true,
      timeZoneName: 'short',
    });
  } catch {
    // Fallback if DISPLAY_TZ is an invalid IANA string
    return d.toUTCString();
  }
}

// ── Email templates ───────────────────────────────────────────────────────────

/**
 * Shared HTML shell — responsive, dark-themed, mobile-friendly.
 * Uses inline styles for maximum email client compatibility.
 * title is HTML-escaped before insertion.
 */
function emailTemplate(title, bodyHtml) {
  // Responsive meta + a max-width wrapper ensures readability on mobile clients.
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${escapeHtml(title)}</title>
  <!--[if mso]>
  <noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
  <![endif]-->
  <style>
    @media only screen and (max-width:620px){
      .email-wrapper{padding:20px 12px!important;}
      .email-card{border-radius:8px!important;}
      .email-body{padding:24px 20px!important;}
      .email-header{padding:20px!important;}
      .cta-btn{display:block!important;text-align:center!important;}
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
         style="background-color:#0f172a;" class="email-wrapper">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <!-- Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="max-width:600px;background-color:#1e293b;border-radius:16px;
                      border:1px solid rgba(255,255,255,0.08);overflow:hidden;" class="email-card">
          <!-- Header gradient -->
          <tr>
            <td style="background:linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#06b6d4 100%);
                       padding:28px 32px;text-align:center;" class="email-header">
              <div style="font-size:32px;line-height:1;margin-bottom:8px;" role="img" aria-label="SUBMIVANTA">🚀</div>
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:800;letter-spacing:-0.5px;line-height:1.2;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
                SUBMIVANTA
              </h1>
              <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:13px;letter-spacing:0.05em;font-weight:600;line-height:1.4;text-transform:uppercase;">
                Collect. Track. Complete.
              </p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:32px;" class="email-body">
              ${bodyHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:22px 32px;border-top:1px solid rgba(255,255,255,0.07);text-align:center;">
              <p style="margin:0 0 6px;color:#cbd5e1;font-size:12px;font-weight:700;">
                SUBMIVANTA — Collect. Track. Complete.
              </p>
              <p style="margin:0;color:#64748b;font-size:11px;line-height:1.5;">
                An Intelligent Student Information Collection & Automated Response Tracking System.<br>
                This is an automated notification from SUBMIVANTA Notifications. Please do not reply directly to this email.
              </p>
            </td>
          </tr>
        </table>
        <!-- End card -->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ── Individual template builders ──────────────────────────────────────────────

/**
 * Deadline reminder email.
 *
 * @param {object} p
 * @param {string}       p.studentName
 * @param {string}       p.formTitle
 * @param {Date|string}  p.dueDate
 * @param {number}       p.hoursUntilDue   Approximate hours remaining
 * @param {string}       p.dashboardUrl
 */
function buildDeadlineReminderEmail({ studentName, formTitle, dueDate, hoursUntilDue, dashboardUrl }) {
  const urgencyColor  = hoursUntilDue <= 24 ? '#ef4444' : '#f59e0b';
  const urgencyLabel  = hoursUntilDue <= 24
    ? 'Due today'
    : `~${Math.ceil(hoursUntilDue / 24)} day${Math.ceil(hoursUntilDue / 24) !== 1 ? 's' : ''} remaining`;
  const formattedDue  = formatEmailDate(dueDate);

  const body = `
    <h2 style="margin:0 0 6px;color:#f1f5f9;font-size:20px;font-weight:700;line-height:1.3;">
      ⏰ Assignment Deadline Reminder
    </h2>
    <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;">
      Hi ${escapeHtml(studentName)},
    </p>
    <p style="margin:0 0 20px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      You have an upcoming deadline for the assignment
      <strong style="color:#f1f5f9;">${escapeHtml(formTitle)}</strong>.
    </p>

    <!-- Due-date box -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="background:rgba(0,0,0,0.25);border-radius:10px;margin-bottom:24px;
                  border-left:4px solid ${urgencyColor};overflow:hidden;">
      <tr>
        <td style="padding:18px 20px;">
          <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;
                    text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">
            Due date
          </p>
          <p style="margin:0 0 8px;color:#f1f5f9;font-size:15px;font-weight:600;line-height:1.4;">
            ${escapeHtml(formattedDue)}
          </p>
          <span style="display:inline-block;background:${urgencyColor}33;color:${urgencyColor};
                       font-size:12px;font-weight:700;padding:3px 12px;border-radius:999px;">
            ${urgencyLabel}
          </span>
        </td>
      </tr>
    </table>

    <p style="margin:0 0 28px;color:#94a3b8;font-size:14px;line-height:1.6;">
      Please log in and submit your response before the deadline to avoid
      it being marked overdue.
    </p>
    <a href="${escapeAttr(dashboardUrl)}" class="cta-btn"
       style="display:inline-block;background:linear-gradient(135deg,#6366f1,#3b82f6);
              color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:8px;
              font-weight:700;font-size:15px;line-height:1;">
      Open My Dashboard →
    </a>`;

  return emailTemplate('Assignment Deadline Reminder — SUBMIVANTA', body);
}

/**
 * Overdue assignment email.
 */
function buildOverdueEmail({ studentName, formTitle, dueDate, dashboardUrl }) {
  const formattedDue = formatEmailDate(dueDate);

  const body = `
    <h2 style="margin:0 0 6px;color:#f1f5f9;font-size:20px;font-weight:700;line-height:1.3;">
      🚨 Assignment Overdue
    </h2>
    <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;">
      Hi ${escapeHtml(studentName)},
    </p>
    <p style="margin:0 0 20px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      The following assignment is now
      <strong style="color:#ef4444;">overdue</strong>:
      <strong style="color:#f1f5f9;"> ${escapeHtml(formTitle)}</strong>.
    </p>

    <!-- Due-date box -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="background:rgba(239,68,68,0.08);border-radius:10px;margin-bottom:24px;
                  border-left:4px solid #ef4444;overflow:hidden;">
      <tr>
        <td style="padding:18px 20px;">
          <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;
                    text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">
            Original due date
          </p>
          <p style="margin:0;color:#f1f5f9;font-size:15px;font-weight:600;line-height:1.4;">
            ${escapeHtml(formattedDue)}
          </p>
        </td>
      </tr>
    </table>

    <p style="margin:0 0 28px;color:#94a3b8;font-size:14px;line-height:1.6;">
      If you believe this is an error, please contact your faculty member.
      Otherwise, log in and submit your response as soon as possible.
    </p>
    <a href="${escapeAttr(dashboardUrl)}" class="cta-btn"
       style="display:inline-block;background:linear-gradient(135deg,#6366f1,#3b82f6);
              color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:8px;
              font-weight:700;font-size:15px;line-height:1;">
      Open My Dashboard →
    </a>`;

  return emailTemplate('Overdue Assignment — SUBMIVANTA', body);
}

/**
 * Correction-requested email (student).
 */
function buildCorrectionEmail({ studentName, formTitle, comments, dashboardUrl }) {
  const commentsBlock = comments
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
            style="background:rgba(245,158,11,0.08);border-radius:10px;margin-bottom:24px;
                   border-left:4px solid #f59e0b;overflow:hidden;">
         <tr>
           <td style="padding:18px 20px;">
             <p style="margin:0 0 8px;color:#94a3b8;font-size:11px;
                       text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">
               Faculty comments
             </p>
             <p style="margin:0;color:#f1f5f9;font-size:14px;line-height:1.6;">
               ${escapeHtml(comments)}
             </p>
           </td>
         </tr>
       </table>`
    : '';

  const body = `
    <h2 style="margin:0 0 6px;color:#f1f5f9;font-size:20px;font-weight:700;line-height:1.3;">
      ✏️ Correction Required
    </h2>
    <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;">
      Hi ${escapeHtml(studentName)},
    </p>
    <p style="margin:0 0 20px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      Your faculty has reviewed your submission for
      <strong style="color:#f1f5f9;">${escapeHtml(formTitle)}</strong>
      and has requested corrections.
    </p>
    ${commentsBlock}
    <p style="margin:0 0 28px;color:#94a3b8;font-size:14px;line-height:1.6;">
      Please review the feedback, make the required changes, and resubmit.
    </p>
    <a href="${escapeAttr(dashboardUrl)}" class="cta-btn"
       style="display:inline-block;background:linear-gradient(135deg,#6366f1,#3b82f6);
              color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:8px;
              font-weight:700;font-size:15px;line-height:1;">
      Open My Dashboard →
    </a>`;

  return emailTemplate('Correction Required — SUBMIVANTA', body);
}

/**
 * Submission verified email (student).
 */
function buildVerificationEmail({ studentName, formTitle, dashboardUrl }) {
  const body = `
    <h2 style="margin:0 0 6px;color:#f1f5f9;font-size:20px;font-weight:700;line-height:1.3;">
      ✅ Submission Verified
    </h2>
    <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;">
      Hi ${escapeHtml(studentName)},
    </p>
    <p style="margin:0 0 28px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      Great news! Your submission for
      <strong style="color:#f1f5f9;">${escapeHtml(formTitle)}</strong>
      has been <strong style="color:#34d399;">verified</strong> by your faculty.
    </p>
    <a href="${escapeAttr(dashboardUrl)}" class="cta-btn"
       style="display:inline-block;background:linear-gradient(135deg,#6366f1,#3b82f6);
              color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:8px;
              font-weight:700;font-size:15px;line-height:1;">
      View My Submissions →
    </a>`;

  return emailTemplate('Submission Verified — SUBMIVANTA', body);
}

/**
 * New assignment notification email (student).
 */
function buildAssignmentEmail({ studentName, formTitle, facultyName, dueDate, dashboardUrl }) {
  const formattedDue = dueDate ? formatEmailDate(dueDate) : 'No deadline set';

  const body = `
    <h2 style="margin:0 0 6px;color:#f1f5f9;font-size:20px;font-weight:700;line-height:1.3;">
      📋 New Assignment
    </h2>
    <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;">
      Hi ${escapeHtml(studentName)},
    </p>
    <p style="margin:0 0 20px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <strong style="color:#f1f5f9;">${escapeHtml(facultyName)}</strong> has
      assigned you a new form:
      <strong style="color:#f1f5f9;">${escapeHtml(formTitle)}</strong>.
    </p>

    <!-- Due-date box -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="background:rgba(0,0,0,0.25);border-radius:10px;margin-bottom:28px;overflow:hidden;">
      <tr>
        <td style="padding:18px 20px;">
          <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;
                    text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">
            Due date
          </p>
          <p style="margin:0;color:#f1f5f9;font-size:15px;font-weight:600;line-height:1.4;">
            ${escapeHtml(formattedDue)}
          </p>
        </td>
      </tr>
    </table>

    <a href="${escapeAttr(dashboardUrl)}" class="cta-btn"
       style="display:inline-block;background:linear-gradient(135deg,#6366f1,#3b82f6);
              color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:8px;
              font-weight:700;font-size:15px;line-height:1;">
      Start Now →
    </a>`;

  return emailTemplate('New Assignment — SUBMIVANTA', body);
}

/**
 * Initial reminder email when a form is published/assigned.
 */
function buildInitialReminderEmail({ studentName, formTitle, dueDate, formUrl, dashboardUrl }) {
  const formattedDue = dueDate ? formatEmailDate(dueDate) : 'No deadline set';
  const targetUrl = formUrl || dashboardUrl || 'http://localhost:5173/student';

  const body = `
    <h2 style="margin:0 0 6px;color:#f1f5f9;font-size:20px;font-weight:700;line-height:1.3;">
      🔔 Form Action Required
    </h2>
    <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;">
      Hi ${escapeHtml(studentName || 'Student')},
    </p>
    <p style="margin:0 0 20px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      You have a new required form ready to be completed:
      <strong style="color:#f1f5f9;">${escapeHtml(formTitle)}</strong>.
    </p>

    <!-- Due-date box -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="background:rgba(0,0,0,0.25);border-radius:10px;margin-bottom:28px;overflow:hidden;">
      <tr>
        <td style="padding:18px 20px;">
          <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;
                    text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">
            Deadline
          </p>
          <p style="margin:0;color:#f1f5f9;font-size:15px;font-weight:600;line-height:1.4;">
            ${escapeHtml(formattedDue)}
          </p>
        </td>
      </tr>
    </table>

    <p style="margin:0 0 28px;color:#94a3b8;font-size:14px;line-height:1.6;">
      Please open the form and complete all required questions before the deadline.
    </p>

    <a href="${escapeAttr(targetUrl)}" class="cta-btn"
       style="display:inline-block;background:linear-gradient(135deg,#6366f1,#3b82f6);
              color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:8px;
              font-weight:700;font-size:15px;line-height:1;">
      Open Form →
    </a>`;

  return emailTemplate(`Action Required: ${formTitle} — SUBMIVANTA`, body);
}

/**
 * Initial reminder email when a Google Sheet is connected and synchronized.
 */
function buildSheetInitialReminderEmail({ studentName, sheetTitle, spreadsheetUrl, missingFields = [], completionPercentage = 0, deadlineAt }) {
  const formattedDue = deadlineAt ? formatEmailDate(deadlineAt) : null;
  const missingList = missingFields.length > 0
    ? missingFields.map(f => `<li style="margin-bottom:4px;color:#cbd5e1;">${escapeHtml(f)}</li>`).join('')
    : '<li style="color:#cbd5e1;">Required student details</li>';

  const body = `
    <h2 style="margin:0 0 6px;color:#f1f5f9;font-size:20px;font-weight:700;line-height:1.3;">
      📊 Student Information Required
    </h2>
    <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;">
      Hello ${escapeHtml(studentName || 'Student')},
    </p>
    <p style="margin:0 0 20px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      Your student information in the tracking sheet
      <strong style="color:#f1f5f9;">${escapeHtml(sheetTitle || 'Student Information')}</strong>
      is currently incomplete.
    </p>

    <!-- Status & Missing Info Card -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="background:rgba(0,0,0,0.25);border-radius:10px;margin-bottom:24px;overflow:hidden;">
      <tr>
        <td style="padding:18px 20px;">
          <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;
                    text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">
            Current Completion
          </p>
          <p style="margin:0 0 16px;color:#f1f5f9;font-size:18px;font-weight:700;">
            ${Math.round(completionPercentage)}%
          </p>

          <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;
                    text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">
            Missing Information
          </p>
          <ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.5;">
            ${missingList}
          </ul>
          ${formattedDue ? `
            <div style="margin-top:16px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.08);">
              <p style="margin:0 0 4px;color:#94a3b8;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">Deadline</p>
              <p style="margin:0;color:#f1f5f9;font-size:14px;font-weight:600;">${escapeHtml(formattedDue)}</p>
            </div>
          ` : ''}
        </td>
      </tr>
    </table>

    <p style="margin:0 0 28px;color:#94a3b8;font-size:14px;line-height:1.6;">
      Please access the Google Sheet and provide your missing information:
    </p>

    <a href="${escapeAttr(spreadsheetUrl)}" class="cta-btn"
       style="display:inline-block;background:linear-gradient(135deg,#6366f1,#3b82f6);
              color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:8px;
              font-weight:700;font-size:15px;line-height:1;">
      Open Google Sheet →
    </a>`;

  return emailTemplate('Action Required: Complete Your Student Information — SUBMIVANTA', body);
}

// ── Utility functions ─────────────────────────────────────────────────────────

// Moved escapeHtml and escapeAttr to utils/htmlHelper.js

/**
 * Mask an email address for safe logging.
 * 'alice@example.com' → 'al***@example.com'
 */
function maskEmail(addr) {
  if (typeof addr !== 'string' || !addr.includes('@')) return '***@***';
  const [local, domain] = addr.split('@');
  const visible = Math.min(2, local.length);
  return `${local.slice(0, visible)}***@${domain}`;
}

/**
 * Extract a safe, non-sensitive error summary from an SMTP error.
 * Never returns auth tokens, passwords, or server greeting content.
 */
function safeSMTPError(err) {
  if (!err) return 'unknown error';
  // Prefer the short error code (EAUTH, ECONNREFUSED, etc.) over the full message
  // which may contain the SMTP server's 535 response echoing credentials.
  const code = err.code || err.responseCode;
  if (code) {
    const descriptions = {
      EAUTH:          'Authentication failed — check EMAIL_USER and EMAIL_PASS',
      ECONNREFUSED:   'Connection refused — check EMAIL_HOST and EMAIL_PORT',
      ENOTFOUND:      'Host not found — check EMAIL_HOST',
      ETIMEDOUT:      'Connection timed out — check EMAIL_HOST and EMAIL_PORT',
      ESOCKET:        'Socket error — check EMAIL_SECURE and EMAIL_PORT',
      EMESSAGE:       'Message rejected by provider',
      EENVELOPE:      'Envelope error — check EMAIL_FROM and recipient address',
    };
    return descriptions[code] || `SMTP error: ${code}`;
  }
  // Fallback: truncate the raw message to 120 chars, strip any @ credentials
  const raw = String(err.message || 'unknown').slice(0, 120);
  return raw.replace(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g, '***@***');
}

/**
 * Very basic HTML → plain-text strip for the text/plain fallback.
 * Not a sanitiser — solely for client-compatibility.
 */
function htmlToPlainText(html) {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const serviceInstance = globalThis.__submivanta_emailService__ || globalThis.__formpulse_emailService__ || {
  sendEmail,
  verifyConnection,
  resetTransporter,   // exposed for test isolation
  formatEmailDate,    // exposed so callers can format dates consistently
  isConfigured: isEmailConfigured,
  getEmailConfigStatus,
  templates: {
    buildDeadlineReminderEmail,
    buildOverdueEmail,
    buildCorrectionEmail,
    buildVerificationEmail,
    buildAssignmentEmail,
    buildInitialReminderEmail,
    buildSheetInitialReminderEmail,
  },
};
globalThis.__submivanta_emailService__ = serviceInstance;
globalThis.__formpulse_emailService__ = serviceInstance;

module.exports = serviceInstance;
module.exports.default = serviceInstance;


