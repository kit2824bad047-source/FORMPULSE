/**
 * reminderSettingsController.js
 *
 * GET  /api/admin/reminder-settings          — get current settings (admin)
 * PUT  /api/admin/reminder-settings          — update settings (admin)
 * GET  /api/assignments/:id/reminder-toggle  — get reminders flag on assignment (faculty)
 * PATCH /api/assignments/:id/reminder-toggle — toggle reminders on an assignment (faculty)
 */

const ReminderSettings = require('../models/ReminderSettings');
const Assignment       = require('../models/Assignment');
const ChannelDelivery  = require('../models/ChannelDelivery');

// ── Institution-wide settings (admin) ────────────────────────────────────────

// @desc    Get institution-wide reminder settings
// @route   GET /api/admin/reminder-settings
// @access  Private/Admin
exports.getSettings = async (req, res) => {
  try {
    // Upsert the singleton if it doesn't exist yet
    let settings = await ReminderSettings.findOne({ _singleton: 'global' });
    if (!settings) {
      settings = await ReminderSettings.create({ _singleton: 'global' });
    }
    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update institution-wide reminder settings
// @route   PUT /api/admin/reminder-settings
// @access  Private/Admin
exports.updateSettings = async (req, res) => {
  try {
    const { enabled, hoursBeforeReminders, overdueReminderDays } = req.body;

    const update = { updatedBy: req.user.id };

    if (typeof enabled === 'boolean') {
      update.enabled = enabled;
    }

    if (Array.isArray(hoursBeforeReminders)) {
      const cleaned = hoursBeforeReminders
        .map((h) => parseInt(h, 10))
        .filter((h) => !isNaN(h) && h > 0);
      if (cleaned.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'hoursBeforeReminders must contain at least one positive integer',
        });
      }
      update.hoursBeforeReminders = cleaned;
    }

    if (Array.isArray(overdueReminderDays)) {
      const cleaned = overdueReminderDays
        .map((d) => parseInt(d, 10))
        .filter((d) => !isNaN(d) && d > 0);
      if (cleaned.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'overdueReminderDays must contain at least one positive integer',
        });
      }
      update.overdueReminderDays = cleaned;
    }

    if (req.body.channelConfig) update.channelConfig = req.body.channelConfig;
    if (req.body.quietHours) update.quietHours = req.body.quietHours;
    if (req.body.escalation) update.escalation = req.body.escalation;

    const settings = await ReminderSettings.findOneAndUpdate(
      { _singleton: 'global' },
      { $set: update },
      { returnDocument: 'after', upsert: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── Per-assignment reminder toggle (faculty) ──────────────────────────────────

// @desc    Get reminder-enabled flag for an assignment
// @route   GET /api/assignments/:id/reminder-toggle
// @access  Private/Faculty
exports.getAssignmentReminderToggle = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id).select('faculty remindersEnabled');
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }
    if (assignment.faculty.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    res.status(200).json({ success: true, data: { remindersEnabled: assignment.remindersEnabled } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Toggle reminders for a specific assignment
// @route   PATCH /api/assignments/:id/reminder-toggle
// @access  Private/Faculty
exports.toggleAssignmentReminder = async (req, res) => {
  try {
    const { remindersEnabled } = req.body;

    if (typeof remindersEnabled !== 'boolean') {
      return res.status(400).json({ success: false, message: 'remindersEnabled must be a boolean' });
    }

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }
    if (assignment.faculty.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to modify this assignment' });
    }
    
    if (remindersEnabled && !assignment.dueDate) {
      return res.status(400).json({ success: false, message: 'Cannot enable automatic reminders for an assignment without a due date.' });
    }

    assignment.remindersEnabled = remindersEnabled;
    await assignment.save();

    res.status(200).json({
      success: true,
      message: `Reminders ${remindersEnabled ? 'enabled' : 'disabled'} for this assignment`,
      data:    { remindersEnabled: assignment.remindersEnabled },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── Admin Logs and Tests ──────────────────────────────────────────────────────

exports.getChannelStatus = async (req, res) => {
  try {
    const { adapters } = require('../services/channels');
    const status = {};
    for (const key of Object.keys(adapters)) {
      status[key] = { configured: adapters[key].isConfigured() };
    }
    res.status(200).json({ success: true, data: status });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.testSend = async (req, res) => {
  try {
    const { channel } = req.body;
    const { adapters } = require('../services/channels');
    
    if (!adapters[channel]) return res.status(400).json({ success: false, message: 'Invalid channel' });
    if (!adapters[channel].isConfigured()) return res.status(400).json({ success: false, message: 'Channel not configured' });
    
    let to;
    if (channel === 'email') to = req.user.email;
    else if (['sms', 'whatsapp'].includes(channel)) to = req.user.phone || '+919999999999'; // fallback if admin has no phone
    else if (channel === 'in_app') to = req.user._id;

    if (!to) return res.status(400).json({ success: false, message: 'No destination available for admin user' });
    
    const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
    const params = { formTitle: 'Test Form', dashboardUrl: CLIENT_URL, daysOverdue: 1, pendingCount: 1, facultyName: req.user.name, studentName: 'Test' };
    const resSend = await adapters[channel].send({
      to,
      subject: 'Test Message',
      html: '<p>This is a test message from SUBMIVANTA.</p>',
      message: 'This is a test message from SUBMIVANTA.',
      title: 'Test',
      type: 'reminder',
      link: CLIENT_URL,
      templateName: 'test',
      templateParams: params
    });
    
    res.status(200).json({ success: true, data: resSend });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDeliveryLog = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, channel } = req.query;
    
    let filter = {};
    if (status) filter.status = status;
    if (channel) filter.channel = channel;
    
    const logs = await ChannelDelivery.find(filter)
      .populate('student', 'name email phone')
      .populate('assignment')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();
      
    res.status(200).json({ success: true, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.retryLog = async (req, res) => {
  try {
    const { id } = req.params;
    
    const log = await ChannelDelivery.findById(id);
    if (!log) return res.status(404).json({ success: false, message: 'Log not found' });
    if (log.status !== 'failed') return res.status(400).json({ success: false, message: 'Only failed logs can be retried' });
    
    log.status = 'pending';
    log.attempts = 0;
    await log.save();
    
    res.status(200).json({ success: true, message: 'Marked for retry on next run' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
