const mongoose = require('mongoose');

// Schema for individual form fields
const fieldSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Field label is required'],
      trim: true,
    },
    type: {
      type: String,
      required: [true, 'Field type is required'],
      enum: ['short_text', 'long_text', 'number', 'email', 'date', 'dropdown', 'radio', 'checkbox', 'phone', 'url'],
    },
    required: {
      type: Boolean,
      default: false,
    },
    options: {
      type: [String],
      default: [],
    },
    order: {
      type: Number,
      default: 0,
    },
    placeholder: { type: String, trim: true },
    helpText: { type: String, trim: true },
    prefillKey: {
      type: String,
      enum: [null, 'name', 'email', 'registerNumber', 'phone', 'department', 'year', 'section', 'batch'],
      default: null,
    },
    lockPrefilled: { type: Boolean, default: false },
    reuseKey: { type: String, trim: true, match: /^[a-zA-Z0-9_]*$/ },
    reusable: { type: Boolean, default: false },
    sensitive: { type: Boolean, default: false },
    unique: { type: Boolean, default: false },
    validation: {
      preset: { type: String },
      minLength: { type: Number },
      maxLength: { type: Number },
      min: { type: Number },
      max: { type: Number },
      pattern: { type: String },
      patternMessage: { type: String },
      minDate: { type: String },
      maxDate: { type: String },
      allowFuture: { type: Boolean, default: true },
      allowPast: { type: Boolean, default: true },
      allowedEmailDomains: { type: [String], default: [] },
      minSelections: { type: Number },
      maxSelections: { type: Number }
    }
  },
  { _id: true }
);

const formSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Form title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    fields: {
      type: [fieldSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'closed'],
      default: 'draft',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.models.Form || mongoose.model('Form', formSchema);
