import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as reminderJob from '../../jobs/reminderJob.js';
import ReminderDelivery from '../../models/ReminderDelivery.js';

let dbMockState = null;
const findOneAndUpdateMock = vi.fn().mockImplementation(async (filter, update, options) => {
  if (!dbMockState) {
    dbMockState = { ...filter, status: 'pending', attempts: 0 };
    return { lastErrorObject: { updatedExisting: false }, value: dbMockState };
  } else {
    return { lastErrorObject: { updatedExisting: true }, value: dbMockState };
  }
});

describe('TEST DUPLICATE REMINDER PREVENTION', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbMockState = null;
    vi.spyOn(ReminderDelivery, 'findOneAndUpdate').mockImplementation(findOneAndUpdateMock);
  });

  it('First execution → reminder sent, Second execution → same milestone must NOT send another reminder', async () => {
    // First execution
    const claim1 = await reminderJob._test.claimMilestone('assign1', 'student1', 'deadline_reminder', 'h48', new Date());
    expect(claim1.action).toBe('claimed');
    
    // Simulate worker marking it as sent
    dbMockState.status = 'sent';

    // Second execution for the same assignment and milestone
    const claim2 = await reminderJob._test.claimMilestone('assign1', 'student1', 'deadline_reminder', 'h48', new Date());
    expect(claim2.action).toBe('already_sent');
    
    // Third execution for pending/sending state
    dbMockState.status = 'sending';
    const claim3 = await reminderJob._test.claimMilestone('assign1', 'student1', 'deadline_reminder', 'h48', new Date());
    expect(claim3.action).toBe('skip');
  });
});
