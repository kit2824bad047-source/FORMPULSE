const mongoose = require('mongoose');

const manualReminderLogSchema = new mongoose.Schema(
  {
    form: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      required: true,
    },
    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    channels: [{
      type: String,
      enum: ['in_app', 'email']
    }],
    message: {
      type: String,
      trim: true,
      maxlength: 300
    },
    status: {
      type: String,
      enum: ['sent', 'failed', 'partial', 'skipped'],
      default: 'sent'
    },
    error: {
      type: String,
    },
    channelOutcomes: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    sentAt: {
      type: Date,
      default: Date.now,
    }
  },
  {
    timestamps: true
  }
);

manualReminderLogSchema.index({ assignment: 1, sentAt: -1 });
// TTL index: 180 days = 15552000 seconds
manualReminderLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15552000 });

module.exports = mongoose.models.ManualReminderLog || mongoose.model('ManualReminderLog', manualReminderLogSchema);
