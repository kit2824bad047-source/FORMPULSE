const createNotification = require('../../utils/createNotification');

module.exports = {
  name: 'in_app',
  isConfigured: () => true,
  send: async ({ to, title, message, type, link, relatedAssignment, relatedForm }) => {
    try {
      await createNotification({
        recipient: to,
        title,
        message,
        type,
        link,
        relatedAssignment,
        relatedForm,
        skipDupeCheck: true
      });
      return { status: 'sent' };
    } catch (err) {
      return { status: 'failed', error: err.message };
    }
  }
};
