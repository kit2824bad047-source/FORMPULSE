const mongoose = require('mongoose');

const googleSheetConnectionSchema = new mongoose.Schema(
  {
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    spreadsheetId: {
      type: String,
      required: true,
    },
    spreadsheetUrl: {
      type: String,
      required: true,
    },
    spreadsheetName: {
      type: String,
    },
    selectedSheetId: {
      type: String,
    },
    selectedSheetName: {
      type: String,
      required: true,
    },
    studentIdColumn: {
      type: String,
      default: '',
    },
    studentNameColumn: {
      type: String,
      default: '',
    },
    studentEmailColumn: {
      type: String,
      default: '',
    },
    requiredColumns: {
      type: [String],
      default: [],
    },
    trackableColumns: {
      type: [String],
      default: [],
    },
    excludedColumns: {
      type: [String],
      default: [],
    },
    autoDetected: {
      type: Boolean,
      default: true,
    },
    syncEnabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    deadlineAt: {
      type: Date,
      default: null,
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
    lastSyncAttempt: {
      type: Date,
      default: null,
    },
    lastSuccessfulSyncAt: {
      type: Date,
      default: null,
    },
    lastFailedSyncAt: {
      type: Date,
      default: null,
    },
    lastSyncStatus: {
      type: String,
      enum: ['SUCCESS', 'ERROR', 'IN_PROGRESS', 'PENDING', 'ATTENTION_REQUIRED'],
      default: 'PENDING',
    },
    lastSyncError: {
      type: String,
      default: '',
    },
    lastSyncDiagnostics: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'DISCONNECTED', 'ARCHIVED', 'ERROR', 'ATTENTION_REQUIRED'],
      default: 'ACTIVE',
      index: true,
    }
  },
  {
    timestamps: true,
  }
);

// Indexes for common queries and uniqueness constraint
googleSheetConnectionSchema.index({ facultyId: 1, createdAt: -1 });
googleSheetConnectionSchema.index({ facultyId: 1, status: 1 });
// Enforce at most ONE ACTIVE or ATTENTION_REQUIRED connection per faculty
googleSheetConnectionSchema.index(
  { facultyId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['ACTIVE', 'ATTENTION_REQUIRED'] } } }
);

module.exports = mongoose.models.GoogleSheetConnection || mongoose.model('GoogleSheetConnection', googleSheetConnectionSchema);
