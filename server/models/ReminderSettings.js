/**
 * ReminderSettings — stores institution-wide reminder defaults.
 * Only one document exists (singleton). Faculty-level overrides are stored
 * directly on the Assignment document via the remindersEnabled field that
 * was added to Assignment.js in this step.
 */
const mongoose = require('mongoose');

const reminderSettingsSchema = new mongoose.Schema(
  {
    // Singleton guard — only one global config document allowed
    _singleton: {
      type: String,
      default: 'global',
      unique: true,
      immutable: true,
    },

    // Whether the reminder system is active institution-wide
    enabled: {
      type: Boolean,
      default: true,
    },

    // Hours before due date to send reminders (e.g. [48, 24])
    hoursBeforeReminders: {
      type: [Number],
      default: [48, 24],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.every((h) => Number.isInteger(h) && h > 0),
        message:   'hoursBeforeReminders must be an array of positive integers',
      },
    },

    // Days after due date to send overdue notices (e.g. [1, 3])
    overdueReminderDays: {
      type: [Number],
      default: [1, 3],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.every((d) => Number.isInteger(d) && d > 0),
        message:   'overdueReminderDays must be an array of positive integers',
      },
    },

    // Channel configurations (Feature 3)
    channelConfig: {
      sms: { enabled: { type: Boolean, default: false } },
      whatsapp: { 
        enabled: { type: Boolean, default: false },
        templateNames: { type: [String], default: [] }
      },
      push: { enabled: { type: Boolean, default: false } }
    },

    // Quiet hours (Feature 3)
    quietHours: {
      enabled: { type: Boolean, default: false },
      start: { type: String, default: '21:00' },
      end: { type: String, default: '07:00' },
      timezone: { type: String, default: 'Asia/Kolkata' }
    },

    // Escalation ladder (Feature 3)
    escalation: {
      enabled: { type: Boolean, default: false },
      stages: [{
        key: { type: String, required: true },
        afterOverdueDays: { type: Number, required: true },
        recipientType: { 
          type: String, 
          enum: ['student', 'faculty', 'admin', 'class_advisor', 'hod'], 
          required: true 
        },
        channels: { type: [String], default: [] },
        templateKey: { type: String, required: true }
      }]
    },

    // Who last updated the settings
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref:  'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.ReminderSettings || mongoose.model('ReminderSettings', reminderSettingsSchema);
