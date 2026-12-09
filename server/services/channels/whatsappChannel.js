// WhatsApp Channel Adapter

const mask = (phone) => {
  if (!phone || phone.length < 4) return '***';
  return phone.slice(0, 3) + '*****' + phone.slice(-2);
};

module.exports = {
  name: 'whatsapp',
  isConfigured: () => {
    return process.env.WHATSAPP_PROVIDER === 'console' || (!!process.env.WHATSAPP_TOKEN && !!process.env.WHATSAPP_PHONE_ID);
  },
  send: async ({ to, templateName, templateParams }) => {
    // Note: WhatsApp business messages require approved templates and user opt-in.
    const provider = process.env.WHATSAPP_PROVIDER || 'console';
    
    // Normalize Indian mobile (+91XXXXXXXXXX)
    let phone = to.replace(/[^0-9+]/g, '');
    if (phone.length === 10) phone = '91' + phone; // WA API uses format without '+' usually, but let's keep it normalized based on API
    if (phone.startsWith('+')) phone = phone.substring(1);

    try {
      if (provider === 'console') {
        console.log(`[WA:console] To: ${mask(phone)} | Tpl: ${templateName} | Params: ${JSON.stringify(templateParams)}`);
        return { status: 'sent', providerMsgId: `wa-console-${Date.now()}` };
      }
      
      // Real WhatsApp Cloud API call would go here using fetch
      // const res = await fetch(`https://graph.facebook.com/v17.0/${process.env.WHATSAPP_PHONE_ID}/messages`, { ... });
      
      return { status: 'sent', providerMsgId: `wa-mock-${Date.now()}` };
    } catch (err) {
      return { status: 'failed', error: err.message };
    }
  }
};
