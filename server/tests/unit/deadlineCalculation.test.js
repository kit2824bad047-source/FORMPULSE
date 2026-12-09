import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as reminderJob from '../../jobs/reminderJob.js';

import ReminderDelivery from '../../models/ReminderDelivery.js';
import Assignment from '../../models/Assignment.js';
import Notification from '../../models/Notification.js';
import emailService from '../../services/emailService.js';

describe('TEST REMINDER DEADLINE CALCULATION', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(ReminderDelivery, 'findOneAndUpdate').mockResolvedValue({
      lastErrorObject: { updatedExisting: false },
      value: { _id: 'newdoc' }
    });
    vi.spyOn(ReminderDelivery, 'updateOne').mockResolvedValue({});
    vi.spyOn(Assignment, 'findById').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ status: 'Not Started' })
      })
    });
    vi.spyOn(Notification, 'create').mockResolvedValue(true);
    vi.spyOn(emailService, 'sendEmail').mockResolvedValue({ success: true, messageId: 'm1' });
    vi.spyOn(emailService.templates, 'buildDeadlineReminderEmail').mockReturnValue('<html>mock deadline html</html>');
    vi.spyOn(emailService.templates, 'buildOverdueEmail').mockReturnValue('<html>mock overdue html</html>');
  });

  const getTestAssignment = (dueDateStr) => ({
    _id: 'a1',
    dueDate: dueDateStr ? new Date(dueDateStr) : null,
    status: 'Not Started',
    remindersEnabled: true,
    student: { _id: 's1', name: 'Test Student', email: 'test@test.com', notificationPrefs: { email: true, inApp: true } },
    form: { _id: 'f1', title: 'Test Form' }
  });

  const getSettings = () => ({
    enabled: true,
    hoursBeforeReminders: [48, 24],
    channelConfig: { email: { enabled: true }, inApp: { enabled: true } }
  });

  it('Example: Assignment deadline 2026-10-01 18:00, 48 hours reminder fires exactly at -48h', async () => {
    const dueDate = '2026-10-01T18:00:00.000Z';
    const assignment = getTestAssignment(dueDate);
    const settings = getSettings();
    
    // Test 48 hours before (should fire 48h)
    // now = 2026-09-29 18:00
    const now48 = new Date('2026-09-29T18:00:01.000Z').getTime();
    vi.spyOn(Date, 'now').mockReturnValue(now48);

    const sent48 = await reminderJob._test.processDeadlineReminders(assignment, [48, 24], settings);
    expect(sent48).toBe(1);

    // Test 24 hours before (should fire 24h)
    // now = 2026-09-30 18:00
    const now24 = new Date('2026-09-30T18:00:01.000Z').getTime();
    vi.spyOn(Date, 'now').mockReturnValue(now24);
    
    const sent24 = await reminderJob._test.processDeadlineReminders(assignment, [48, 24], settings);
    expect(sent24).toBe(1);
    
    vi.restoreAllMocks();
  });

  it('TEST CATCH-UP REMINDERS: Scheduler starts only 10 hours before deadline', async () => {
    const dueDate = '2026-10-01T18:00:00.000Z';
    const assignment = getTestAssignment(dueDate);
    const settings = getSettings();
    
    // Test 10 hours before (should fire 24h milestone, but say ~10 hours)
    const now10 = new Date('2026-10-01T08:00:01.000Z').getTime();
    vi.spyOn(Date, 'now').mockReturnValue(now10);


    
    const sent10 = await reminderJob._test.processDeadlineReminders(assignment, [48, 24], settings);
    expect(sent10).toBe(1);
    
    // Verify it calculates ACTUAL remaining time
    expect(emailService.templates.buildDeadlineReminderEmail).toHaveBeenCalledWith(expect.objectContaining({
      hoursUntilDue: 10
    }));

    vi.restoreAllMocks();
  });

  it('deadline already passed → no standard reminder', async () => {
    const dueDate = '2026-10-01T18:00:00.000Z';
    const assignment = getTestAssignment(dueDate);
    const settings = getSettings();
    
    const now = new Date('2026-10-02T18:00:00.000Z').getTime();
    vi.spyOn(Date, 'now').mockReturnValue(now);

    const sent = await reminderJob._test.processDeadlineReminders(assignment, [48, 24], settings);
    expect(sent).toBe(0); // already past, handled by overdue
    vi.restoreAllMocks();
  });

  it('deadline far in the future → no reminder', async () => {
    const dueDate = '2026-10-01T18:00:00.000Z';
    const assignment = getTestAssignment(dueDate);
    const settings = getSettings();
    
    // 100 hours before
    const now = new Date('2026-09-27T14:00:00.000Z').getTime();
    vi.spyOn(Date, 'now').mockReturnValue(now);

    const sent = await reminderJob._test.processDeadlineReminders(assignment, [48, 24], settings);
    expect(sent).toBe(0);
    vi.restoreAllMocks();
  });

  it('assignment without dueDate must not become overdue', async () => {
    const assignment = getTestAssignment(null);
    const settings = getSettings();
    
    // In actual system runReminders skips if no dueDate, but if it reaches here:
    // It should handle gracefully, processDeadlineReminders does isNaN check via getTime
    // Wait, the real job filters out dueDate=null before calling processDeadlineReminders.
    // If called directly, it returns 0
    const sent = await reminderJob._test.processDeadlineReminders(assignment, [48, 24], settings);
    expect(sent).toBe(0);
  });
});
