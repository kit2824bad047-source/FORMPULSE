const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'assigned',             // faculty assigned a form to student
  'submitted',            // student submitted a form (notify faculty)
  'resubmitted',          // student resubmitted after correction (notify faculty)
  'correction_requested', // faculty requested corrections (notify student)
  'verified',             // faculty verified response (notify student)
  'deadline_reminder',    // upcoming deadline (notify student)
  'overdue',              // past due and not submitted (notify student)
  'pending_reviews',      // faculty has pending reviews (notify faculty)
  'reminder',             // manual reminder
];

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // sender is optional — system-generated notifications (reminders) have no human sender
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    title: {
      type: String,
      required: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      maxlength: 1000,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    read: {
      type: Boolean,
      default: false,
    },
    // Deep-link the notification to a relevant resource
    link: {
      type: String,
      default: '',
      maxlength: 500,
    },
    // Optional references to related documents
    relatedAssignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      default: null,
    },
    relatedForm: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      default: null,
    },
    relatedSubmission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      default: null,
    },
    // Track whether an email was successfully sent for this notification
    emailSent: {
      type: Boolean,
      default: false,
    },
    emailSentAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Fast queries by recipient + read status and by recipient + type
notificationSchema.index({ recipient: 1, read: 1 });
notificationSchema.index({ recipient: 1, type: 1 });
// Compound index to enforce duplicate-prevention lookups
notificationSchema.index({ recipient: 1, type: 1, relatedAssignment: 1 });

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
module.exports.NOTIFICATION_TYPES = NOTIFICATION_TYPES;
