const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
  {
    fieldId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    value: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['Verified', 'Correction Required'],
      required: true,
    },
    comments: {
      type: String,
      default: '',
    },
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const submissionSchema = new mongoose.Schema(
  {
    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      required: true,
      unique: true, // One submission per assignment
    },
    form: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    answers: {
      type: [answerSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Correction Required', 'Resubmitted', 'Verified'],
      default: 'Draft',
    },
    submittedAt: {
      type: Date,
    },
    reviewHistory: {
      type: [reviewSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for fast querying by student or by form
submissionSchema.index({ student: 1, form: 1 });
submissionSchema.index({ form: 1 });

module.exports = mongoose.model('Submission', submissionSchema);
