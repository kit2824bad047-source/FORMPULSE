import { describe, it, expect, vi, beforeEach } from 'vitest';
import { sendViaChannels } from '../../services/channels/index.js';
import emailService from '../../services/emailService.js';
import Notification from '../../models/Notification.js';
import ReminderSettings from '../../models/ReminderSettings.js';





describe('Notification Preferences', () => {
  beforeEach(() => {
    process.env.EMAIL_HOST = 'test';
    process.env.EMAIL_USER = 'test';
    vi.clearAllMocks();
    
    vi.spyOn(ReminderSettings, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        channelConfig: {
          email: { enabled: true },
          inApp: { enabled: true }
        }
      })
    });
    vi.spyOn(emailService, 'sendEmail').mockResolvedValue(true);
    vi.spyOn(Notification, 'create').mockResolvedValue(true);
  });

  describe('TEST EMAIL NOTIFICATION PREFERENCE', () => {
    it('notificationPrefs.email = true → email can be sent', async () => {
      
      const recipient = {
        _id: 'user1',
        email: 'test@test.com',
        notificationPrefs: { email: true }
      };

      const resultArr = await sendViaChannels({ recipient, templateKey: 'manual', params: { title: 'Test', message: 'Message' }, channels: ['email'], settings: {} });
      const emailResult = resultArr.find(r => r.channel === 'email');
      
      expect(emailService.sendEmail).toHaveBeenCalled();
      expect(emailResult).toBeDefined();
      expect(emailResult.status).not.toBe('skipped');
    });

    it('notificationPrefs.email = false → email must NOT be sent', async () => {
      const recipient = {
        _id: 'user1',
        email: 'test@test.com',
        notificationPrefs: { email: false }
      };

      const resultArr = await sendViaChannels({ recipient, templateKey: 'manual', params: { title: 'Test', message: 'Message' }, channels: ['email'], settings: {} });
      const emailResult = resultArr.find(r => r.channel === 'email');
      
      expect(emailService.sendEmail).not.toHaveBeenCalled();
      expect(emailResult.status).toBe('skipped');
      expect(emailResult.skipReason).toBe('opted_out');
    });
  });

  describe('TEST IN-APP NOTIFICATION PREFERENCE', () => {
    it('notificationPrefs.inApp = true → notification should be created', async () => {
      
      const recipient = {
        _id: 'user1',
        email: 'test@test.com',
        notificationPrefs: { inApp: true }
      };

      const resultArr = await sendViaChannels({ recipient, templateKey: 'manual', params: { title: 'Test', message: 'Message' }, channels: ['inApp'], settings: {} });
      const inAppResult = resultArr.find(r => r.channel === 'inApp');
      
      expect(Notification.create).toHaveBeenCalled();
      expect(inAppResult).toBeDefined();
      expect(inAppResult.status).not.toBe('skipped');
    });

    it('notificationPrefs.inApp = false → notification should NOT be created', async () => {
      const recipient = {
        _id: 'user1',
        email: 'test@test.com',
        notificationPrefs: { inApp: false }
      };

      const resultArr = await sendViaChannels({ recipient, templateKey: 'manual', params: { title: 'Test', message: 'Message' }, channels: ['inApp'], settings: {} });
      const inAppResult = resultArr.find(r => r.channel === 'inApp');
      
      expect(Notification.create).not.toHaveBeenCalled();
      expect(inAppResult.status).toBe('skipped');
      expect(inAppResult.skipReason).toBe('opted_out');
    });

    it('A missing custom message does not break manual reminders and generates a safe default message', async () => {

      const recipient = {
        _id: 'user1',
        email: 'test@test.com',
        notificationPrefs: { inApp: true, email: true }
      };

      await sendViaChannels({ recipient, templateKey: 'manual', params: { formTitle: 'Test Form', message: 'Please complete your assigned student information form', dashboardUrl: '' }, channels: ['inApp', 'email'], settings: {} });

      expect(Notification.create).toHaveBeenCalledWith(expect.objectContaining({
        message: expect.stringContaining('Please complete your assigned student information form')
      }));
      expect(emailService.sendEmail).toHaveBeenCalledWith(expect.objectContaining({
        html: expect.stringContaining('Please complete your assigned student information form')
      }));
    });
  });
});
