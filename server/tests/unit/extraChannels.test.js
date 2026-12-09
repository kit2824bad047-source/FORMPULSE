import { describe, it, expect, vi, beforeEach } from 'vitest';
import { sendViaChannels } from '../../services/channels/index.js';
import emailService from '../../services/emailService.js';
import Notification from '../../models/Notification.js';
import * as smsChannel from '../../services/channels/smsChannel.js';
import * as inAppChannel from '../../services/channels/inAppChannel.js';

vi.mock('../../services/emailService.js', () => ({
  default: {
    sendEmail: vi.fn()
  }
}));

vi.mock('../../models/Notification.js', () => ({
  default: {
    create: vi.fn()
  }
}));

vi.mock('../../services/channels/smsChannel.js', () => ({
  isConfigured: vi.fn(),
  send: vi.fn()
}));

vi.mock('../../services/channels/inAppChannel.js', () => ({
  isConfigured: vi.fn(),
  send: vi.fn()
}));

describe('TEST EXTRA CHANNELS AND PARTIAL FAILURE', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const recipient = { _id: 'user1', email: 'test@test.com', phone: '1234567890', consent: { sms: { given: true } } };
  const settings = { quietHours: { enabled: false } };
  const params = { title: 'Test', message: 'Message' };

  it('If a provider is not actually configured, DO NOT pretend it was successfully sent', async () => {
    smsChannel.isConfigured.mockReturnValue(false); // SMS not configured
    
    const results = await sendViaChannels({
      channels: ['sms'],
      recipient,
      templateKey: 'manual',
      params,
      settings
    });

    const smsResult = results.find(r => r.channel === 'sms');
    expect(smsResult.status).toBe('skipped');
    expect(smsResult.skipReason).toBe('not_configured');
    expect(smsChannel.send).not.toHaveBeenCalled();
  });

  it('TEST PARTIAL CHANNEL FAILURE: Email succeeds, In-App fails → preserve distinction', async () => {
    // We mock emailChannel to succeed and in_app to fail
    const { adapters } = await import('../../services/channels/index.js');
    
    vi.spyOn(adapters.email, 'isConfigured').mockReturnValue(true);
    vi.spyOn(adapters.email, 'send').mockResolvedValue({ status: 'sent', messageId: '123' });
    
    vi.spyOn(adapters.in_app, 'isConfigured').mockReturnValue(true);
    vi.spyOn(adapters.in_app, 'send').mockRejectedValue(new Error('In-app DB down'));

    const results = await sendViaChannels({
      channels: ['email', 'in_app'],
      recipient,
      templateKey: 'manual',
      params,
      settings
    });

    expect(results).toHaveLength(2);
    
    const emailResult = results.find(r => r.channel === 'email');
    expect(emailResult.status).toBe('sent');
    
    const inAppResult = results.find(r => r.channel === 'in_app');
    expect(inAppResult.status).toBe('failed');
    expect(inAppResult.error).toBe('In-app DB down');
  });
});
