const mongoose = require('mongoose');

const escalationDeliverySchema = new mongoose.Schema({
  form: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Form',
    required: true,
  },
  stageKey: {
    type: String,
    required: true, // e.g. 'stage_1', 'faculty_digest_2'
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true, // Faculty, HOD, Admin
  },
  dayBucket: {
    type: String,
    required: true, // e.g. '2026-09-28' for rate-limiting daily digests
  },
  status: {
    type: String,
    enum: ['pending', 'sending', 'sent', 'failed', 'skipped'],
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
  lastError: {
    type: String,
    default: null,
  }
}, { timestamps: true });

// Ensures exactly one digest per stage per recipient per day for a form
escalationDeliverySchema.index(
  { form: 1, stageKey: 1, recipient: 1, dayBucket: 1 },
  { unique: true }
);

escalationDeliverySchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60 }
);

module.exports = mongoose.model('EscalationDelivery', escalationDeliverySchema);
