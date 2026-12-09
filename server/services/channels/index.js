const emailChannel = require('./emailChannel');
const inAppChannel = require('./inAppChannel');
const smsChannel = require('./smsChannel');
const whatsappChannel = require('./whatsappChannel');
const templates = require('./templates');
const moment = require('moment-timezone'); // Assuming we have moment-timezone
const { escapeHtml, escapeAttr } = require('../../utils/htmlHelper');

const adapters = {
  email: emailChannel,
  in_app: inAppChannel,
  inApp: inAppChannel,
  sms: smsChannel,
  whatsapp: whatsappChannel,
};

const isQuietHours = (settings) => {
  if (!settings?.quietHours?.enabled) return false;
  try {
    const tz = settings.quietHours.timezone || 'Asia/Kolkata';
    const now = moment().tz(tz);
    const startStr = settings.quietHours.start || '21:00';
    const endStr = settings.quietHours.end || '07:00';
    
    const [startH, startM] = startStr.split(':').map(Number);
    const [endH, endM] = endStr.split(':').map(Number);
    
    const start = moment(now).set({ hour: startH, minute: startM, second: 0 });
    const end = moment(now).set({ hour: endH, minute: endM, second: 0 });
    
    if (start.isAfter(end)) {
      // Quiet hours cross midnight (e.g., 21:00 to 07:00)
      return now.isSameOrAfter(start) || now.isBefore(end);
    } else {
      // Quiet hours in same day (e.g., 14:00 to 16:00)
      return now.isBetween(start, end, null, '[)');
    }
  } catch (err) {
    console.error('Quiet hours check failed', err);
    return false; // Default to send if error
  }
};

/**
 * Dispatcher to send messages via multiple channels.
 * Returns array of results per channel.
 */
const sendViaChannels = async ({ channels, recipient, templateKey, params, settings }) => {
  const VALID_TEMPLATES = ['escalation_student', 'overdue', 'deadline', 'manual', 'faculty_digest', 'hod_digest'];
  if (!VALID_TEMPLATES.includes(templateKey)) {
    return channels.map(channel => ({ channel, status: 'failed', error: 'INVALID_TEMPLATE_ID' }));
  }

  const results = [];
  const inQuietHours = isQuietHours(settings);

  for (const channel of channels) {
    const adapter = adapters[channel];
    if (!adapter) continue;

    // Check if channel is configured globally
    if (!adapter.isConfigured()) {
      results.push({ channel, status: 'skipped', skipReason: 'not_configured' });
      continue;
    }

    // Check opt-outs for email and in-app
    if (channel === 'email') {
      const emailPref = recipient.notificationPrefs?.email;
      if (emailPref === false) {
        results.push({ channel, status: 'skipped', skipReason: 'opted_out' });
        continue;
      }
    } else if (channel === 'in_app' || channel === 'inApp') {
      const inAppPref = recipient.notificationPrefs?.inApp ?? recipient.notificationPrefs?.in_app;
      if (inAppPref === false) {
        results.push({ channel, status: 'skipped', skipReason: 'opted_out' });
        continue;
      }
    }

    // Check consent/phone for SMS & WhatsApp
    if (['sms', 'whatsapp'].includes(channel)) {
      if (!recipient.phone) {
        results.push({ channel, status: 'skipped', skipReason: 'no_phone' });
        continue;
      }
      const hasConsent = recipient.consent && recipient.consent[channel] && recipient.consent[channel].given;
      if (!hasConsent) {
        results.push({ channel, status: 'skipped', skipReason: 'not_consented' });
        continue;
      }
      
      // Quiet hours logic (only defer SMS/WA/Push)
      if (inQuietHours) {
        results.push({ channel, status: 'skipped', skipReason: 'quiet_hours' });
        continue;
      }
    }

    // Build message content
    let messageContent = '';
    let emailHtml = '';
    let subject = '';
    
    if (templateKey === 'escalation_student') {
      messageContent = templates.buildTextEscalationStudent(params);
      emailHtml = messageContent; // In a real app, use the email template builder
      subject = `URGENT: Final Notice for ${params.formTitle}`;
    } else if (templateKey === 'overdue') {
      messageContent = templates.buildTextOverdue(params);
      emailHtml = messageContent;
      subject = `Overdue: ${params.formTitle}`;
    } else if (templateKey === 'deadline') {
      messageContent = templates.buildTextReminder(params);
      emailHtml = messageContent;
      subject = `Reminder: ${params.formTitle}`;
    } else if (templateKey === 'manual') {
      messageContent = params.message || (params.formTitle ? `Your assignment '${params.formTitle}' is still pending. Please complete it before the deadline.` : 'Your assignment is still pending. Please complete it before the deadline.');
      emailHtml = `<p>${escapeHtml(messageContent)}</p><p><a href="${escapeAttr(params.dashboardUrl)}">Go to Dashboard</a></p>`;
      subject = params.formTitle ? `Message from Faculty re: ${params.formTitle}` : (params.title || 'Assignment Reminder');
    } else if (templateKey === 'faculty_digest') {
      messageContent = templates.buildDigestFaculty(params);
      emailHtml = messageContent;
      subject = `Digest: ${params.pendingCount} students overdue for ${params.formTitle}`;
    } else if (templateKey === 'hod_digest') {
      messageContent = templates.buildDigestHOD(params);
      emailHtml = messageContent;
      subject = `Escalation: ${params.pendingCount} students severely overdue`;
    }

    try {
      let res;
      if (channel === 'email') {
        if (!emailHtml || emailHtml.trim() === '') throw new Error('BLANK_MESSAGE_CONTENT');
        res = await adapter.send({ to: recipient.email, subject, html: emailHtml });
      } else if (channel === 'in_app' || channel === 'inApp') {
        if (!messageContent || messageContent.trim() === '') throw new Error('BLANK_MESSAGE_CONTENT');
        res = await adapter.send({ 
          to: recipient._id, 
          title: subject, 
          message: messageContent, 
          type: 'reminder', 
          link: params.dashboardUrl 
        });
      } else if (channel === 'sms') {
        if (!messageContent || messageContent.trim() === '') throw new Error('BLANK_MESSAGE_CONTENT');
        res = await adapter.send({ to: recipient.phone, message: messageContent });
      } else if (channel === 'whatsapp') {
        // WhatsApp uses templates so content might be blank here, but it uses templateName
        if (!templateKey) throw new Error('BLANK_MESSAGE_CONTENT');
        res = await adapter.send({ 
          to: recipient.phone, 
          templateName: templateKey, 
          templateParams: params 
        });
      }
      
      results.push({ channel, ...res });
    } catch (err) {
      results.push({ channel, status: 'failed', error: err.message });
    }
  }

  // Fallback logic for SMS/WhatsApp
  const smsOrWaSkipped = results.find(r => ['sms', 'whatsapp'].includes(r.channel) && r.status === 'skipped' && ['no_phone', 'not_consented'].includes(r.skipReason));
  const emailNotAttempted = !results.find(r => r.channel === 'email');
  
  if (smsOrWaSkipped && emailNotAttempted && recipient.email && recipient.notificationPrefs?.email !== false) {
    const emailAdapter = adapters['email'];
    if (emailAdapter && emailAdapter.isConfigured()) {
      let emailHtml = '';
      let subject = '';
      
      if (templateKey === 'escalation_student') {
        emailHtml = templates.buildTextEscalationStudent(params);
        subject = `URGENT: Final Notice for ${params.formTitle}`;
      } else if (templateKey === 'overdue') {
        emailHtml = templates.buildTextOverdue(params);
        subject = `Overdue: ${params.formTitle}`;
      } else if (templateKey === 'deadline') {
        emailHtml = templates.buildTextReminder(params);
        subject = `Reminder: ${params.formTitle}`;
      } else if (templateKey === 'manual') {
        emailHtml = `<p>${escapeHtml(params.message)}</p><p><a href="${escapeAttr(params.dashboardUrl)}">Go to Dashboard</a></p>`;
        subject = `Message from Faculty re: ${params.formTitle}`;
      } else if (templateKey === 'faculty_digest') {
        emailHtml = templates.buildDigestFaculty(params);
        subject = `Digest: ${params.pendingCount} students overdue for ${params.formTitle}`;
      } else if (templateKey === 'hod_digest') {
        emailHtml = templates.buildDigestHOD(params);
        subject = `Escalation: ${params.pendingCount} students severely overdue`;
      }
      
      try {
        if (!emailHtml || emailHtml.trim() === '') throw new Error('BLANK_MESSAGE_CONTENT');
        const res = await emailAdapter.send({ to: recipient.email, subject, html: emailHtml });
        results.push({ channel: 'email', ...res, isFallback: true });
      } catch (err) {
        results.push({ channel: 'email', status: 'failed', error: err.message, isFallback: true });
      }
    }
  }

  return results;
};

module.exports = {
  sendViaChannels,
  isQuietHours,
  adapters
};
