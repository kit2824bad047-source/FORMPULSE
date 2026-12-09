import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resolveStudentEmail } from '../../utils/emailResolver.js';
import StudentRoster from '../../models/StudentRoster.js';
import User from '../../models/User.js';



describe('Email Resolution Logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(StudentRoster, 'findOne').mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });
    vi.spyOn(User, 'findOne').mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });
  });

  it('CASE 1: Google Sheet contains valid email → use Google Sheet email', async () => {
    const result = await resolveStudentEmail('valid@sheet.com', 'S001');
    expect(result).toBe('valid@sheet.com');
    expect(StudentRoster.findOne).not.toHaveBeenCalled();
    expect(User.findOne).not.toHaveBeenCalled();
  });

  it('CASE 2: Google Sheet email missing, SUBMIVANTA student profile contains email → use SUBMIVANTA profile email', async () => {
    StudentRoster.findOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue({ email: 'valid@roster.com' })
    });
    
    const result = await resolveStudentEmail('', 'S002');
    expect(result).toBe('valid@roster.com');
    expect(StudentRoster.findOne).toHaveBeenCalledWith({ registerNumber: 'S002' });
  });

  it('CASE 3: Google Sheet email invalid, SUBMIVANTA profile contains valid email → use SUBMIVANTA profile email', async () => {
    StudentRoster.findOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue(null)
    });
    User.findOne.mockReturnValue({
      lean: vi.fn().mockResolvedValue({ email: 'valid@user.com' })
    });

    const result = await resolveStudentEmail('invalid-email', 'S003');
    expect(result).toBe('valid@user.com');
    expect(User.findOne).toHaveBeenCalledWith({ registerNumber: 'S003' });
  });

  it('CASE 4: Both emails unavailable → do not send email (returns null)', async () => {

    const result = await resolveStudentEmail('', 'S004');
    expect(result).toBeNull();
  });

  it('CASE 5: Google Sheet email and SUBMIVANTA email are different → follow the configured priority', async () => {
    // Priority is Google Sheet first
    const result = await resolveStudentEmail('priority@sheet.com', 'S005');
    expect(result).toBe('priority@sheet.com');
    expect(StudentRoster.findOne).not.toHaveBeenCalled();
  });

  it('CASE 6: Student identifier does not match any SUBMIVANTA student → email resolution must fail safely', async () => {

    const result = await resolveStudentEmail('', 'UNKNOWN');
    expect(result).toBeNull();
  });
});
