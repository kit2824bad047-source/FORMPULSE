import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as completionController from '../../controllers/completionController.js';
import Assignment from '../../models/Assignment.js';
import ManualReminderLog from '../../models/ManualReminderLog.js';
import Form from '../../models/Form.js';
import * as channels from '../../services/channels';



vi.mock('../../models/Assignment.js', () => ({
  default: {
    find: vi.fn(),
  }
}));

vi.mock('../../models/ManualReminderLog.js', () => ({
  default: {
    findOne: vi.fn(),
    create: vi.fn()
  }
}));

vi.mock('../../services/channels', () => ({
  sendViaChannels: vi.fn()
}));

describe('TEST MANUAL REMINDER', () => {
  let req, res;
  beforeEach(() => {
    vi.clearAllMocks();
    req = {
      body: { message: 'Custom message', channels: ['email', 'inApp'] },
      user: { id: 'faculty1', name: 'Dr. Faculty' },
      params: { formId: 'form1' }
    };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn()
    };
    vi.spyOn(Form, 'findById').mockResolvedValue({ _id: 'form1', title: 'Test Form', createdBy: 'faculty1' });
  });

  const getMockAssignment = (overrides = {}) => ({
    _id: 'assign1',
    student: { _id: 'stu1', name: 'Student 1', email: 'stu@test.com' },
    form: { title: 'Test Form', _id: 'form1' },
    remindersEnabled: true,
    ...overrides
  });

  it('A. Valid student / C. With email / G. Custom message', async () => {
    Assignment.find.mockReturnValue({
      populate: vi.fn().mockResolvedValue([getMockAssignment()])
    });
    ManualReminderLog.findOne.mockResolvedValue(null);
    channels.sendViaChannels.mockResolvedValue([
      { channel: 'email', status: 'sent' },
      { channel: 'inApp', status: 'sent' }
    ]);

    await completionController.remindPending(req, res);

    expect(channels.sendViaChannels).toHaveBeenCalledWith(expect.objectContaining({
      params: expect.objectContaining({ message: 'Custom message' })
    }));
    
    // Check results structure
    const jsonArgs = res.json.mock.calls[0][0];
    expect(jsonArgs.success).toBe(true);
    expect(jsonArgs.results.details[0].channelOutcomes.email.status).toBe('sent');
  });

  it('D. Student without email (Unavailable)', async () => {
    Assignment.find.mockReturnValue({
      populate: vi.fn().mockResolvedValue([getMockAssignment({ student: { _id: 'stu1', name: 'No Email' } })])
    });
    ManualReminderLog.findOne.mockResolvedValue(null);
    channels.sendViaChannels.mockResolvedValue([
      { channel: 'email', status: 'skipped', skipReason: 'not_configured' },
      { channel: 'inApp', status: 'sent' }
    ]);

    await completionController.remindPending(req, res);

    const jsonArgs = res.json.mock.calls[0][0];
    const outcomes = jsonArgs.results.details[0].channelOutcomes;
    expect(outcomes.email.status).toBe('skipped');
    expect(outcomes.inApp.status).toBe('sent');
  });

  it('B. Student already completed (Should not be in pending list)', async () => {
    // If completed, the query filters them out.
    Assignment.find.mockReturnValue({
      populate: vi.fn().mockResolvedValue([])
    });

    await completionController.remindPending(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('H. Empty custom message → uses safe default message', async () => {
    req.body.message = '';
    Assignment.find.mockReturnValue({
      populate: vi.fn().mockResolvedValue([getMockAssignment()])
    });
    ManualReminderLog.findOne.mockResolvedValue(null);
    channels.sendViaChannels.mockResolvedValue([{ channel: 'email', status: 'sent' }]);

    await completionController.remindPending(req, res);

    expect(channels.sendViaChannels).toHaveBeenCalledWith(expect.objectContaining({
      params: expect.objectContaining({
        message: expect.stringContaining("still pending. Please complete it")
      })
    }));
  });

  it('J. Duplicate click (Cooldown active)', async () => {
    Assignment.find.mockReturnValue({
      populate: vi.fn().mockResolvedValue([getMockAssignment()])
    });
    ManualReminderLog.findOne.mockResolvedValue({ status: 'sent' }); // Cooldown active

    await completionController.remindPending(req, res);

    const jsonArgs = res.json.mock.calls[0][0];
    expect(jsonArgs.results.skippedCooldown).toBe(1);
    expect(channels.sendViaChannels).not.toHaveBeenCalled();
  });
});
