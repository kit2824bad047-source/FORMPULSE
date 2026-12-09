import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as reminderJob from '../../jobs/reminderJob.js';
import Form from '../../models/Form.js';
import User from '../../models/User.js';



describe('TEST ESCALATION LOGIC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Form, 'findById').mockReturnValue({ populate: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }) });
    vi.spyOn(User, 'find').mockReturnValue({ lean: vi.fn().mockResolvedValue([]) });
  });

  const form = { _id: 'f1', title: 'Test Form' };
  const students = [{ _id: 's1', name: 'Student 1', department: 'CS' }];

  it('Recipient Type: student → should return the students directly', async () => {
    const recipients = await reminderJob._test.resolveRecipients('student', form, students);
    expect(recipients).toEqual(students);
  });

  it('Recipient Type: faculty → should fetch form and return its faculty', async () => {
    const mockFaculty = { _id: 'fac1', name: 'Faculty 1', role: 'faculty' };
    
    Form.findById.mockReturnValue({
      populate: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ faculty: mockFaculty })
      })
    });

    const recipients = await reminderJob._test.resolveRecipients('faculty', form, students);
    expect(recipients).toEqual([mockFaculty]);
    expect(Form.findById).toHaveBeenCalledWith('f1');
  });

  it('Recipient Type: admin → should fetch all admins', async () => {
    const mockAdmins = [{ _id: 'a1', role: 'admin' }, { _id: 'a2', role: 'admin' }];
    
    User.find.mockReturnValue({
      lean: vi.fn().mockResolvedValue(mockAdmins)
    });

    const recipients = await reminderJob._test.resolveRecipients('admin', form, students);
    expect(recipients).toEqual(mockAdmins);
    expect(User.find).toHaveBeenCalledWith({ role: 'admin' });
  });

  it('Recipient Type: hod → should fetch admin with matching department', async () => {
    const mockHod = [{ _id: 'h1', role: 'admin', department: 'CS' }];
    
    User.find.mockReturnValue({
      lean: vi.fn().mockResolvedValue(mockHod)
    });

    const recipients = await reminderJob._test.resolveRecipients('hod', form, students);
    expect(recipients).toEqual(mockHod);
    expect(User.find).toHaveBeenCalledWith({ department: 'CS', role: 'admin' });
  });
});
