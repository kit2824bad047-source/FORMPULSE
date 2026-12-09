/**
 * SheetReminderDelivery — persistent, per-milestone delivery record for Google Sheets.
 */
'use strict';

const mongoose = require('mongoose');

const MILESTONE_TYPES = [
  'sheet_reminder',
  'sheet_overdue',
  'initial',
  'sheet_initial',
  'INITIAL',
  'BEFORE_24H',
  'BEFORE_1H',
  'OVERDUE_24H'
];
const STATUSES        = ['pending', 'sending', 'sent', 'failed', 'skipped'];

const sheetReminderDeliverySchema = new mongoose.Schema(
  {
    connection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GoogleSheetConnection',
      required: true,
    },
    studentIdentifier: {
      type: String,
      required: true,
    },
    studentEmail: {
      type: String,
      default: '',
    },
    recipientSource: {
      type: String,
      enum: ['google_sheet', 'formpulse_profile', 'unavailable'],
      default: 'google_sheet',
    },
    milestoneType: {
      type: String,
      enum: MILESTONE_TYPES,
      required: true,
    },
    milestoneKey: {
      type: String,
      required: true,
      maxlength: 30,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: STATUSES,
      default: 'pending',
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    providerMsgId: {
      type: String,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

// Enforce exactly one delivery record per milestone per student per connection
sheetReminderDeliverySchema.index(
  { connection: 1, studentIdentifier: 1, milestoneType: 1, milestoneKey: 1 },
  { unique: true }
);

sheetReminderDeliverySchema.index({ status: 1, scheduledFor: 1 });
sheetReminderDeliverySchema.index({ scheduledFor: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

sheetReminderDeliverySchema.virtual('connectionId').get(function() {
  return this.connection;
});

module.exports = mongoose.models.SheetReminderDelivery || mongoose.model('SheetReminderDelivery', sheetReminderDeliverySchema);
