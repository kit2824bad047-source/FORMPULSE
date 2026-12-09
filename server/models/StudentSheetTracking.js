const mongoose = require('mongoose');

const studentSheetTrackingSchema = new mongoose.Schema(
  {
    connectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GoogleSheetConnection',
      required: true,
    },
    studentIdentifier: {
      type: String,
      required: true,
    },
    studentName: {
      type: String,
      default: '',
    },
    studentEmail: {
      type: String,
      default: '',
    },
    rowNumber: {
      type: Number,
      required: true,
    },
    sourceRowNumber: {
      type: Number,
    },
    completedFields: {
      type: [String],
      default: [],
    },
    missingFields: {
      type: [String],
      default: [],
    },
    fieldValues: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    rawRowData: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    completionPercentage: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['NOT_STARTED', 'PARTIAL', 'COMPLETE', 'INVALID', 'REMOVED_FROM_SOURCE'],
      default: 'NOT_STARTED',
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },
    lastReminderSentAt: {
      type: Date,
      default: null,
    },
    reminderCount: {
      type: Number,
      default: 0,
    },
    syncVersion: {
      type: Number,
      default: 1,
    }
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate records for the same student in a single connection
studentSheetTrackingSchema.index({ connectionId: 1, studentIdentifier: 1 }, { unique: true });

// Useful indexes for dashboard aggregation and querying
studentSheetTrackingSchema.index({ connectionId: 1, status: 1 });
studentSheetTrackingSchema.index({ studentEmail: 1 }); // Useful if cross-referencing with User model via email

module.exports = mongoose.models.StudentSheetTracking || mongoose.model('StudentSheetTracking', studentSheetTrackingSchema);
