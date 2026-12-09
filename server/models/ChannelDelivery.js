const mongoose = require('mongoose');

const channelDeliverySchema = new mongoose.Schema({
  assignment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    required: true,
  },
  milestoneType: {
    type: String,
    required: true, // 'deadline_reminder', 'overdue', etc.
  },
  milestoneKey: {
    type: String,
    required: true, // e.g., 'h48', 'd1'
  },
  channel: {
    type: String,
    required: true, // 'sms', 'whatsapp', 'push'
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'sending', 'sent', 'failed', 'skipped', 'deferred'],
    default: 'pending',
  },
  attempts: {
    type: Number,
    default: 0,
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
  },
  skipReason: {
    type: String,
    default: null, // 'no_phone', 'not_consented', 'channel_disabled', 'quiet_hours', 'submitted'
  }
}, { timestamps: true });

// Exactly-once delivery index per channel
channelDeliverySchema.index(
  { assignment: 1, milestoneType: 1, milestoneKey: 1, channel: 1 },
  { unique: true }
);

// Auto-delete records after 90 days
channelDeliverySchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60 }
);

module.exports = mongoose.models.ChannelDelivery || mongoose.model('ChannelDelivery', channelDeliverySchema);
