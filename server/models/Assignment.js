const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema(
  {
    form: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      required: true,
    },
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    dueDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['Not Started', 'Submitted', 'Correction Required', 'Resubmitted', 'Verified'],
      default: 'Not Started',
    },
    // Faculty can disable reminders for a specific assignment
    remindersEnabled: {
      type: Boolean,
      default: true,
    },
    escalationEnabled: {
      type: Boolean,
      default: true,
    },
    extraChannels: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate assignments of the same form to the same student
assignmentSchema.index({ form: 1, student: 1 }, { unique: true });

module.exports = mongoose.models.Assignment || mongoose.model('Assignment', assignmentSchema);
