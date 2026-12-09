const emailService = require('../emailService');

module.exports = {
  name: 'email',
  isConfigured: () => {
    return !!process.env.EMAIL_HOST && !!process.env.EMAIL_USER;
  },
  send: async ({ to, subject, html }) => {
    try {
      const result = await emailService.sendEmail({ to, subject, html });
      if (result && (result.success || result === true)) {
        return { status: 'sent', providerMsgId: result.messageId || 'sent' };
      }
      return { status: 'failed', error: result?.error || 'failed' };
    } catch (err) {
      return { status: 'failed', error: err.message };
    }
  }
};
