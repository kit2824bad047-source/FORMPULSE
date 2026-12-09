/**
 * immediateReminders.test.js
 *
 * Comprehensive unit tests for the SUBMIVANTA immediate reminder system.
 * Covers all 12 test items specified in Requirement 8.
 *
 * Strategy: uses vi.spyOn() on ESM-imported model objects (same pattern as
 * deadlineCalculation.test.js) so that the CJS require() inside the service
 * gets the same patched method on the same shared module instance.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Import the real model objects; vi.spyOn patches their methods in-place.
import GoogleSheetConnection from '../../models/GoogleSheetConnection.js';
import StudentSheetTracking from '../../models/StudentSheetTracking.js';
import SheetReminderDelivery from '../../models/SheetReminderDelivery.js';
import Form from '../../models/Form.js';
import Assignment from '../../models/Assignment.js';
import ReminderDelivery from '../../models/ReminderDelivery.js';
import ReminderSettings from '../../models/ReminderSettings.js';
import User from '../../models/User.js';
import emailService from '../../services/emailService.js';
import Notification from '../../models/Notification.js';
import createNotification from '../../utils/createNotification.js';

import {
  sendImmediateSheetReminders,
  sendImmediateFormReminders,
  getSheetReminderStats,
  getFormReminderStats
} from '../../services/immediateReminderService.js';

// ── Shared helpers ──────────────────────────────────────────────────────────

const makeConnection = (overrides = {}) => ({
  _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  facultyId: 'bbbbbbbbbbbbbbbbbbbbbbbb',
  spreadsheetId: 'sheet123',
  selectedSheetName: 'Sheet1',
  studentIdColumn: 'Roll Number',
  requiredColumns: ['Phone', 'Department'],
  status: 'ACTIVE',
  syncEnabled: true,
  lastSyncStatus: 'SUCCESS',
  ...overrides
});

const makeTracker = (overrides = {}) => ({
  _id: 'cccccccccccccccccccccccc',
  connectionId: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  studentIdentifier: 'S001',
  studentName: 'Alice',
  studentEmail: 'alice@test.com',
  status: 'PARTIAL',
  missingFields: ['Phone'],
  completionPercentage: 50,
  save: vi.fn().mockResolvedValue({}),
  ...overrides
});

const makeForm = (overrides = {}) => ({
  _id: 'dddddddddddddddddddddddd',
  title: 'Test Form',
  status: 'published',
  fields: [{ label: 'Name', type: 'text' }],
  createdBy: 'eeeeeeeeeeeeeeeeeeeeeeee',
  ...overrides
});

const makeAssignment = (overrides = {}) => ({
  _id: 'ffffffffffffffffffffffff',
  form: { _id: 'dddddddddddddddddddddddd', title: 'Test Form' },
  student: {
    _id: '111111111111111111111111',
    name: 'Bob',
    email: 'bob@test.com',
    notificationPrefs: { email: true }
  },
  status: 'Not Started',
  remindersEnabled: true,
  ...overrides
});

const freshClaimResult = () => ({
  lastErrorObject: { updatedExisting: false },
  value: null
});

const alreadySentClaimResult = () => ({
  lastErrorObject: { updatedExisting: true },
  value: { _id: '222222222222222222222222', status: 'sent' }
});

function setupMocks({
  connOverrides = {},
  trackers = null,
  formOverrides = {},
  assignments = null,
  sheetClaimResult = null,
  formClaimResult = null,
  sheetExistingDelivery = null,
  formExistingDelivery = null,
  emailResult = { success: true, messageId: 'msg_ok' },
  userResult = null,
  settingsEnabled = true
} = {}) {
  // Settings
  vi.spyOn(ReminderSettings, 'findOne').mockReturnValue({
    lean: vi.fn().mockResolvedValue({
      enabled: settingsEnabled,
      channelConfig: { email: { enabled: true }, inApp: { enabled: true } }
    })
  });

  // Google Sheet mocks
  const conn = makeConnection(connOverrides);
  vi.spyOn(GoogleSheetConnection, 'findById').mockResolvedValue(conn);
  const trackerList = trackers !== null ? trackers : [makeTracker()];
  vi.spyOn(StudentSheetTracking, 'find').mockResolvedValue(trackerList);
  vi.spyOn(SheetReminderDelivery, 'findOne').mockResolvedValue(sheetExistingDelivery);
  vi.spyOn(SheetReminderDelivery, 'findOneAndUpdate').mockResolvedValue(
    sheetClaimResult !== null ? sheetClaimResult : freshClaimResult()
  );
  vi.spyOn(SheetReminderDelivery, 'updateOne').mockResolvedValue({});
  vi.spyOn(SheetReminderDelivery, 'find').mockResolvedValue([]);

  // Form mocks
  vi.spyOn(Form, 'findById').mockResolvedValue(makeForm(formOverrides));
  const assignmentList = assignments !== null ? assignments : [makeAssignment()];
  vi.spyOn(Assignment, 'find').mockResolvedValue(assignmentList);
  vi.spyOn(ReminderDelivery, 'findOne').mockResolvedValue(formExistingDelivery);
  vi.spyOn(ReminderDelivery, 'findOneAndUpdate').mockResolvedValue(
    formClaimResult !== null ? formClaimResult : freshClaimResult()
  );
  vi.spyOn(ReminderDelivery, 'updateOne').mockResolvedValue({});
  vi.spyOn(ReminderDelivery, 'find').mockResolvedValue([]);

  // User & notification
  vi.spyOn(User, 'findOne').mockResolvedValue(userResult);
  vi.spyOn(Notification, 'create').mockResolvedValue({});
  if (typeof createNotification.default === 'function') {
    vi.spyOn(createNotification, 'default').mockResolvedValue({});
  }

  // Email
  vi.spyOn(emailService, 'sendEmail').mockResolvedValue(emailResult);
  vi.spyOn(emailService.templates, 'buildInitialReminderEmail').mockReturnValue('<html>form-initial</html>');
  vi.spyOn(emailService.templates, 'buildSheetInitialReminderEmail').mockReturnValue('<html>sheet-initial</html>');
}

const CONN_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const FORM_ID = 'dddddddddddddddddddddddd';

describe('IMMEDIATE REMINDERS — Requirement 8', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupMocks();
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 1 — Sheet connect triggers immediate email for incomplete students
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 1 — Sheet connect triggers immediate email for incomplete students', () => {
    it('sends email to incomplete students after successful sync', async () => {
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(result.success).toBe(true);
      expect(result.summary.sent).toBeGreaterThanOrEqual(1);
      expect(emailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'alice@test.com' })
      );
    });

    it('skips COMPLETE tracker students and does not send email', async () => {
      setupMocks({ trackers: [makeTracker({ status: 'COMPLETE', missingFields: [] })] });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
      expect(result.summary.completed).toBeGreaterThanOrEqual(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 2 — No email when sync status is not SUCCESS
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 2 — No email when sync status is not SUCCESS', () => {
    it('returns failure when sync status is FAILED', async () => {
      setupMocks({ connOverrides: { lastSyncStatus: 'FAILED' } });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/sync/i);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('returns failure when lastSyncStatus is PENDING', async () => {
      setupMocks({ connOverrides: { lastSyncStatus: 'PENDING' } });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(result.success).toBe(false);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('returns failure when connection is not found', async () => {
      vi.spyOn(GoogleSheetConnection, 'findById').mockResolvedValue(null);
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(result.success).toBe(false);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 3 — Form publish triggers immediate email for assigned students
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 3 — Form publish triggers immediate email for assigned students', () => {
    it('sends email to assigned students after form is published', async () => {
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.success).toBe(true);
      expect(result.summary.sent).toBeGreaterThanOrEqual(1);
      expect(emailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'bob@test.com' })
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 4 — Draft form must NOT trigger immediate email
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 4 — Draft form must NOT trigger immediate email', () => {
    it('returns failure immediately when form status is draft', async () => {
      setupMocks({ formOverrides: { status: 'draft' } });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/not published/i);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('returns failure when form status is closed', async () => {
      setupMocks({ formOverrides: { status: 'closed' } });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.success).toBe(false);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 5 — Completed students are skipped
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 5 — Completed students are skipped', () => {
    it('skips form assignments with Submitted status', async () => {
      setupMocks({ assignments: [makeAssignment({ status: 'Submitted' })] });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.summary.completed).toBe(1);
      expect(result.summary.sent).toBe(0);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('skips form assignments with Verified status', async () => {
      setupMocks({ assignments: [makeAssignment({ status: 'Verified' })] });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.summary.completed).toBe(1);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('skips COMPLETE tracker for sheet reminders', async () => {
      setupMocks({ trackers: [makeTracker({ status: 'COMPLETE' })] });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(result.summary.completed).toBeGreaterThanOrEqual(1);
      expect(result.summary.sent).toBe(0);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 6 — Invalid / missing email students are skipped; no faculty fallback
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 6 — Invalid / missing email students are skipped; no faculty fallback', () => {
    it('skips form student with empty email', async () => {
      setupMocks({
        assignments: [makeAssignment({
          student: { _id: '111111111111111111111111', name: 'No Email', email: '', notificationPrefs: {} }
        })]
      });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.summary.skipped).toBeGreaterThanOrEqual(1);
      expect(result.summary.sent).toBe(0);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('skips sheet tracker with no email and no profile match', async () => {
      setupMocks({
        trackers: [makeTracker({ studentEmail: '', status: 'PARTIAL' })],
        userResult: null
      });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(result.summary.skipped).toBeGreaterThanOrEqual(1);
      expect(result.summary.sent).toBe(0);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('resolves email from SUBMIVANTA student profile when sheet email is empty', async () => {
      setupMocks({
        trackers: [makeTracker({ studentEmail: '', status: 'PARTIAL' })],
        userResult: { email: 'alice.profile@test.com' }
      });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(emailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'alice.profile@test.com' })
      );
      expect(result.summary.sent).toBeGreaterThanOrEqual(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 7 — Deduplication: reconnect / re-publish does not resend
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 7 — Deduplication: reconnect / re-publish does not resend', () => {
    it('skips form reminder when INITIAL delivery already has status=sent', async () => {
      setupMocks({
        formExistingDelivery: { status: 'sent' },
        formClaimResult: alreadySentClaimResult()
      });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.summary.sent).toBe(0);
      expect(result.summary.skipped).toBeGreaterThanOrEqual(1);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('skips sheet reminder when INITIAL delivery already has status=sent', async () => {
      setupMocks({
        sheetExistingDelivery: { status: 'sent' },
        sheetClaimResult: alreadySentClaimResult()
      });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(result.summary.sent).toBe(0);
      expect(result.summary.skipped).toBeGreaterThanOrEqual(1);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('second call for same form student does not send email again', async () => {
      // First call: fresh claim; second: already sent
      vi.spyOn(ReminderDelivery, 'findOneAndUpdate')
        .mockResolvedValueOnce(freshClaimResult())
        .mockResolvedValue(alreadySentClaimResult());
      const first = await sendImmediateFormReminders(FORM_ID);
      expect(first.summary.sent).toBe(1);
      const second = await sendImmediateFormReminders(FORM_ID);
      expect(second.summary.sent).toBe(0);
      expect(emailService.sendEmail).toHaveBeenCalledTimes(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 8 — Deadline and overdue milestones work correctly (via stats functions)
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 8 — Deadline and overdue milestones work correctly', () => {
    it('getFormReminderStats counts BEFORE_24H as deadlineSent', async () => {
      vi.spyOn(Assignment, 'find').mockResolvedValue([{ _id: '111111111111111111111111' }]);
      vi.spyOn(ReminderDelivery, 'find').mockResolvedValue([
        { milestoneType: 'BEFORE_24H', milestoneKey: 'h24', status: 'sent' },
        { milestoneType: 'INITIAL', milestoneKey: 'INITIAL', status: 'sent' }
      ]);
      const stats = await getFormReminderStats(FORM_ID);
      expect(stats.deadlineSent).toBe(1);
      expect(stats.initialSent).toBe(1);
      expect(stats.overdueSent).toBe(0);
    });

    it('getFormReminderStats counts BEFORE_1H as deadlineSent', async () => {
      vi.spyOn(Assignment, 'find').mockResolvedValue([{ _id: '111111111111111111111111' }]);
      vi.spyOn(ReminderDelivery, 'find').mockResolvedValue([
        { milestoneType: 'BEFORE_1H', milestoneKey: 'h1', status: 'sent' }
      ]);
      const stats = await getFormReminderStats(FORM_ID);
      expect(stats.deadlineSent).toBe(1);
    });

    it('getFormReminderStats counts OVERDUE_24H as overdueSent', async () => {
      vi.spyOn(Assignment, 'find').mockResolvedValue([{ _id: '111111111111111111111111' }]);
      vi.spyOn(ReminderDelivery, 'find').mockResolvedValue([
        { milestoneType: 'OVERDUE_24H', milestoneKey: 'd1', status: 'sent' }
      ]);
      const stats = await getFormReminderStats(FORM_ID);
      expect(stats.overdueSent).toBe(1);
      expect(stats.deadlineSent).toBe(0);
    });

    it('getSheetReminderStats counts BEFORE_24H and OVERDUE_24H correctly', async () => {
      vi.spyOn(SheetReminderDelivery, 'find').mockResolvedValue([
        { milestoneType: 'BEFORE_24H', status: 'sent' },
        { milestoneType: 'OVERDUE_24H', status: 'sent' },
        { milestoneType: 'INITIAL', status: 'sent' }
      ]);
      const stats = await getSheetReminderStats(CONN_ID);
      expect(stats.deadlineSent).toBe(1);
      expect(stats.overdueSent).toBe(1);
      expect(stats.initialSent).toBe(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 9 — Completed students receive no further milestones
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 9 — Completed students receive no further milestones', () => {
    it('sends to pending student, skips submitted student in same batch', async () => {
      setupMocks({
        assignments: [
          makeAssignment({ status: 'Submitted' }),
          makeAssignment({
            _id: '222222222222222222222222',
            status: 'Not Started',
            student: { _id: '333333333333333333333333', name: 'Alice', email: 'alice@test.com', notificationPrefs: {} }
          })
        ]
      });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.summary.completed).toBe(1);
      expect(result.summary.sent).toBe(1);
      expect(emailService.sendEmail).toHaveBeenCalledTimes(1);
    });

    it('getFormReminderStats reflects correct skipped count', async () => {
      vi.spyOn(Assignment, 'find').mockResolvedValue([{ _id: '111111111111111111111111' }]);
      vi.spyOn(ReminderDelivery, 'find').mockResolvedValue([
        { milestoneType: 'INITIAL', milestoneKey: 'INITIAL', status: 'skipped', lastError: 'ALREADY_COMPLETED' }
      ]);
      const stats = await getFormReminderStats(FORM_ID);
      expect(stats.skipped).toBe(1);
      expect(stats.initialSent).toBe(0);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 10 — Email preferences and global disable are respected
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 10 — Email preferences and global disable are respected', () => {
    it('skips sending when global reminders are disabled', async () => {
      setupMocks({ settingsEnabled: false });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.success).toBe(false);
      expect(result.message).toMatch(/disabled/i);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });

    it('skips student who has opted out of email notifications', async () => {
      setupMocks({
        assignments: [makeAssignment({
          student: { _id: '111111111111111111111111', name: 'Opt-Out', email: 'optout@test.com',
            notificationPrefs: { email: false } }
        })]
      });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
      expect(result.summary.skipped).toBeGreaterThanOrEqual(1);
    });

    it('skips assignment when remindersEnabled is false', async () => {
      setupMocks({ assignments: [makeAssignment({ remindersEnabled: false })] });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
      expect(result.summary.skipped).toBeGreaterThanOrEqual(1);
    });

    it('skips sheet student whose tracker has INVALID status', async () => {
      setupMocks({ trackers: [makeTracker({ status: 'INVALID' })] });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(emailService.sendEmail).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 11 — Failed delivery is recorded and retry logic works
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 11 — Failed delivery is recorded and retry logic works', () => {
    it('records status=failed in ReminderDelivery when SMTP fails for form', async () => {
      setupMocks({ emailResult: { success: false, error: 'SMTP timeout' } });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.summary.failed).toBe(1);
      expect(result.summary.sent).toBe(0);
      const failedCall = ReminderDelivery.updateOne.mock.calls.find(
        ([_f, update]) => update.$set && update.$set.status === 'failed'
      );
      expect(failedCall).toBeDefined();
    });

    it('records status=failed in SheetReminderDelivery when SMTP fails for sheet', async () => {
      setupMocks({ emailResult: { success: false, error: 'SMTP timeout' } });
      const result = await sendImmediateSheetReminders(CONN_ID);
      expect(result.summary.failed).toBe(1);
      const failedCall = SheetReminderDelivery.updateOne.mock.calls.find(
        ([_f, update]) => update.$set && update.$set.status === 'failed'
      );
      expect(failedCall).toBeDefined();
    });

    it('retry is eligible when existing doc has status=failed and attempts < MAX_RETRIES', async () => {
      // Override claim to return a failed doc with attempts < MAX_RETRIES
      vi.spyOn(ReminderDelivery, 'findOneAndUpdate').mockResolvedValue({
        lastErrorObject: { updatedExisting: true },
        value: { _id: '444444444444444444444444', status: 'failed', attempts: 1,
          lastAttemptAt: new Date(Date.now() - 600_000) }
      });
      const result = await sendImmediateFormReminders(FORM_ID);
      expect(result.summary.sent).toBe(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // TEST 12 — Manual reminder workflow is unaffected
  // ─────────────────────────────────────────────────────────────────────────
  describe('TEST 12 — Manual reminder workflow is unaffected', () => {
    it('sendViaChannels sends email via the manual channel path', async () => {
      const prevHost = process.env.EMAIL_HOST;
      const prevUser = process.env.EMAIL_USER;
      process.env.EMAIL_HOST = 'smtp.test.com';
      process.env.EMAIL_USER = 'test@test.com';

      try {
        const { sendViaChannels } = await import('../../services/channels/index.js');
        vi.spyOn(emailService, 'sendEmail').mockResolvedValue({ success: true, messageId: 'manual_msg' });

        const results = await sendViaChannels({
          recipient: { _id: 'stu1', email: 'manual@test.com', notificationPrefs: { email: true } },
          templateKey: 'manual',
          params: { title: 'Reminder', message: 'Please complete your form.', dashboardUrl: 'http://localhost:5173/student' },
          channels: ['email'],
          settings: {}
        });

        const emailResult = results.find(r => r.channel === 'email');
        expect(emailResult).toBeDefined();
        expect(emailResult.status).not.toBe('skipped');
        expect(emailService.sendEmail).toHaveBeenCalledWith(
          expect.objectContaining({ to: 'manual@test.com' })
        );
      } finally {
        if (prevHost === undefined) delete process.env.EMAIL_HOST;
        else process.env.EMAIL_HOST = prevHost;
        if (prevUser === undefined) delete process.env.EMAIL_USER;
        else process.env.EMAIL_USER = prevUser;
      }
    });

    it('immediate reminders use ReminderDelivery; manual reminders use ManualReminderLog', async () => {
      const { default: ManualReminderLogModel } = await import('../../models/ManualReminderLog.js');
      const { default: ReminderDeliveryModel } = await import('../../models/ReminderDelivery.js');
      expect(ManualReminderLogModel).not.toBe(ReminderDeliveryModel);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // STATS — Reminder statistics aggregate correctly
  // ─────────────────────────────────────────────────────────────────────────
  describe('STATS — Reminder statistics aggregate correctly', () => {
    it('getSheetReminderStats returns totalDeliveries count', async () => {
      vi.spyOn(SheetReminderDelivery, 'find').mockResolvedValue([
        { milestoneType: 'INITIAL', status: 'sent' },
        { milestoneType: 'INITIAL', status: 'failed' },
        { milestoneType: 'INITIAL', status: 'skipped', lastError: 'NO_EMAIL' }
      ]);
      const stats = await getSheetReminderStats(CONN_ID);
      expect(stats.totalDeliveries).toBe(3);
      expect(stats.initialSent).toBe(1);
      expect(stats.failed).toBe(1);
      expect(stats.skipped).toBe(1);
    });

    it('getFormReminderStats returns correct skipReasons breakdown', async () => {
      vi.spyOn(Assignment, 'find').mockResolvedValue([{ _id: '111111111111111111111111' }]);
      vi.spyOn(ReminderDelivery, 'find').mockResolvedValue([
        { milestoneType: 'INITIAL', status: 'skipped', lastError: 'NO_VALID_EMAIL' },
        { milestoneType: 'INITIAL', status: 'skipped', lastError: 'NO_VALID_EMAIL' },
        { milestoneType: 'INITIAL', status: 'skipped', lastError: 'STUDENT_OPTED_OUT' }
      ]);
      const stats = await getFormReminderStats(FORM_ID);
      expect(stats.skipped).toBe(3);
      expect(stats.skipReasons['NO_VALID_EMAIL']).toBe(2);
      expect(stats.skipReasons['STUDENT_OPTED_OUT']).toBe(1);
    });
  });
});
