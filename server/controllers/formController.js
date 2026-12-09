const Form = require('../models/Form');
const { sendImmediateFormReminders } = require('../services/immediateReminderService');

const OPTION_TYPES = ['dropdown', 'radio', 'checkbox'];

/**
 * Validates an array of fields before saving.
 * Returns an error message string, or null if valid.
 */
const validateFields = (fields) => {
  if (!Array.isArray(fields)) return 'Fields must be an array';
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    if (!f.label || !f.label.trim()) return `Field ${i + 1}: label is required`;
    if (!f.type) return `Field "${f.label}": type is required`;
    if (OPTION_TYPES.includes(f.type)) {
      if (!f.options || f.options.length < 2) {
        return `Field "${f.label}": ${f.type} requires at least 2 options`;
      }
    }
  }
  return null;
};

// @desc    Get faculty dashboard stats
// @route   GET /api/forms/stats
// @access  Private/Faculty
exports.getFacultyStats = async (req, res) => {
  try {
    const facultyId = req.user.id;
    const totalForms = await Form.countDocuments({ createdBy: facultyId });
    const publishedForms = await Form.countDocuments({ createdBy: facultyId, status: 'published' });
    const draftForms = await Form.countDocuments({ createdBy: facultyId, status: 'draft' });
    const closedForms = await Form.countDocuments({ createdBy: facultyId, status: 'closed' });

    res.status(200).json({
      success: true,
      data: { totalForms, publishedForms, draftForms, closedForms },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create a new form
// @route   POST /api/forms
// @access  Private/Faculty
exports.createForm = async (req, res) => {
  try {
    const { title, description, fields } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Form title is required' });
    }

    if (fields && fields.length > 0) {
      const err = validateFields(fields);
      if (err) return res.status(400).json({ success: false, message: err });
    }

    const form = await Form.create({
      title: title.trim(),
      description: description ? description.trim() : '',
      fields: fields || [],
      createdBy: req.user.id, // Always use server-verified user ID
    });

    res.status(201).json({ success: true, data: form });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all forms belonging to logged-in faculty
// @route   GET /api/forms
// @access  Private/Faculty
exports.getForms = async (req, res) => {
  try {
    const { search, status } = req.query;
    let query = { createdBy: req.user.id };

    if (status && ['draft', 'published', 'closed'].includes(status)) {
      query.status = status;
    }

    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }

    const forms = await Form.find(query).sort({ updatedAt: -1 });

    res.status(200).json({ success: true, count: forms.length, data: forms });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get a single form by ID
// @route   GET /api/forms/:id
// @access  Private/Faculty (own forms only)
exports.getForm = async (req, res) => {
  try {
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });

    // Ownership check — faculty can only see their own forms
    if (form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this form' });
    }

    res.status(200).json({ success: true, data: form });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update a draft form
// @route   PATCH /api/forms/:id
// @access  Private/Faculty (own draft forms only)
exports.updateForm = async (req, res) => {
  try {
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });

    if (form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to edit this form' });
    }

    if (form.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Only draft forms can be edited' });
    }

    const { title, description, fields } = req.body;

    if (fields !== undefined && fields.length > 0) {
      const err = validateFields(fields);
      if (err) return res.status(400).json({ success: false, message: err });
    }

    form.title = title !== undefined ? title.trim() : form.title;
    form.description = description !== undefined ? description.trim() : form.description;
    form.fields = fields !== undefined ? fields : form.fields;

    const updated = await form.save();

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Publish a draft form
// @route   PATCH /api/forms/:id/publish
// @access  Private/Faculty (own draft forms only)
exports.publishForm = async (req, res) => {
  try {
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });

    if (form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to publish this form' });
    }

    if (form.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Only draft forms can be published' });
    }

    if (!form.fields || form.fields.length === 0) {
      return res.status(400).json({ success: false, message: 'Cannot publish a form with no fields' });
    }

    const err = validateFields(form.fields);
    if (err) return res.status(400).json({ success: false, message: err });

    form.status = 'published';
    const updated = await form.save();

    // Trigger immediate INITIAL reminders for all assigned students.
    // Fire-and-forget: do not block or fail the publish request.
    let reminderSummary = { sent: 0, failed: 0, skipped: 0, completed: 0 };
    setImmediate(async () => {
      try {
        const result = await sendImmediateFormReminders(updated._id);
        if (result && result.summary) {
          // Log summary for observability; not returned in HTTP response.
          const s = result.summary;
          console.log(`[formController] publishForm immediate reminders — sent:${s.sent} failed:${s.failed} skipped:${s.skipped} completed:${s.completed}`);
        }
      } catch (err) {
        console.error('[formController] publishForm immediate reminder error:', err.message);
      }
    });

    res.status(200).json({ success: true, data: updated, reminderSummary });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Close a published form
// @route   PATCH /api/forms/:id/close
// @access  Private/Faculty (own published forms only)
exports.closeForm = async (req, res) => {
  try {
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });

    if (form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to close this form' });
    }

    if (form.status !== 'published') {
      return res.status(400).json({ success: false, message: 'Only published forms can be closed' });
    }

    form.status = 'closed';
    const updated = await form.save();

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a draft form
// @route   DELETE /api/forms/:id
// @access  Private/Faculty (own draft forms only)
exports.deleteForm = async (req, res) => {
  try {
    const form = await Form.findById(req.params.id);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });

    if (form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this form' });
    }

    if (form.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Only draft forms can be deleted' });
    }

    await form.deleteOne();

    res.status(200).json({ success: true, message: 'Form deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get prefill data for a form
// @route   GET /api/forms/:id/prefill
// @access  Private/Student
exports.getFormPrefill = async (req, res) => {
  try {
    const Assignment = require('../models/Assignment');
    const Submission = require('../models/Submission');
    const User = require('../models/User');
    const StudentRoster = require('../models/StudentRoster');

    const formId = req.params.id;
    const studentId = req.user.id;

    // 1. Verify student has an assignment for this form
    const assignment = await Assignment.findOne({ form: formId, student: studentId });
    if (!assignment) {
      return res.status(403).json({ success: false, message: 'Not authorized for this form' });
    }

    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });

    // 2. Fetch User and Roster
    const user = await User.findById(studentId);
    const roster = await StudentRoster.findOne({ linkedUser: studentId });

    const prefillValues = {};

    // For reuse resolution: find recent submissions
    const recentSubmissions = await Submission.find({ student: studentId, status: { $ne: 'Draft' } })
                                              .sort({ submittedAt: -1 })
                                              .populate('form');

    for (const field of form.fields) {
      let value = null;
      let source = null;
      let locked = field.lockPrefilled;

      // Profile/Roster resolution
      if (field.prefillKey) {
        if (field.prefillKey === 'name') value = user.name || roster?.name;
        if (field.prefillKey === 'email') value = user.email || roster?.email;
        if (field.prefillKey === 'phone') value = user.phone || roster?.phone;
        if (field.prefillKey === 'registerNumber') value = roster?.registerNumber;
        if (field.prefillKey === 'department') value = roster?.department;
        if (field.prefillKey === 'year') value = roster?.year;
        if (field.prefillKey === 'section') value = roster?.section;
        if (field.prefillKey === 'batch') value = roster?.batch;

        if (value) source = 'profile'; // generic source label (or roster)
      }

      // Reuse resolution
      if (!value && field.reuseKey && !field.sensitive) {
        // Find latest submission that had this reuseKey
        for (const sub of recentSubmissions) {
          const matchingField = sub.form.fields.find(f => f.reuseKey === field.reuseKey && f.reusable && !f.sensitive);
          if (matchingField) {
            const answer = sub.answers.find(a => a.fieldId.toString() === matchingField._id.toString());
            if (answer && answer.value !== null && answer.value !== undefined && answer.value !== '') {
              value = answer.value;
              source = 'previous';
              locked = false; // reuse values are never locked
              break;
            }
          }
        }
      }

      if (value !== null && value !== undefined) {
        // If locked but we didn't find it from roster/profile (or failed to), we shouldn't strictly block them from filling it
        // Actually, if it's found, we lock it.
        prefillValues[field._id] = { value, source, locked: !!(locked && source === 'profile') };
      }
    }

    res.status(200).json({ success: true, data: { values: prefillValues } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
