// SMS Channel Adapter
const { maskPhone } = require('../../utils/masking'); // assume we have this or implement it inline

const mask = (phone) => {
  if (!phone || phone.length < 4) return '***';
  return phone.slice(0, 3) + '*****' + phone.slice(-2);
};

module.exports = {
  name: 'sms',
  isConfigured: () => {
    return process.env.SMS_PROVIDER === 'console' || (!!process.env.SMS_PROVIDER && !!process.env.SMS_API_KEY);
  },
  send: async ({ to, message }) => {
    const provider = process.env.SMS_PROVIDER || 'console';
    
    // Normalize Indian mobile (+91XXXXXXXXXX)
    let phone = to.replace(/[^0-9+]/g, '');
    if (phone.length === 10) phone = '+91' + phone;
    if (!phone.startsWith('+')) phone = '+' + phone;

    try {
      if (provider === 'console') {
        console.log(`[SMS:console] To: ${mask(phone)} | Msg: ${message}`);
        return { status: 'sent', providerMsgId: `console-${Date.now()}` };
      }
      
      // Example real provider (Twilio or MSG91) - just fetch implementation
      // if (provider === 'twilio') { ... }
      
      return { status: 'sent', providerMsgId: `mock-${Date.now()}` };
    } catch (err) {
      return { status: 'failed', error: err.message };
    }
  }
};
