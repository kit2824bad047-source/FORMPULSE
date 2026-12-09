const Submission = require('../models/Submission');
const Assignment = require('../models/Assignment');
const Form = require('../models/Form');
const User = require('../models/User');
const createNotification = require('../utils/createNotification');
const emailService = require('../services/emailService');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const STUDENT_DASHBOARD = `${CLIENT_URL}/student`;
const FACULTY_DASHBOARD = `${CLIENT_URL}/faculty`;

// @desc    Save or Submit a form response
// @route   POST /api/submissions
// @access  Private/Student
exports.saveSubmission = async (req, res) => {
  try {
    const { assignmentId, answers, action } = req.body; // action: 'save_draft' | 'submit'

    if (!assignmentId || !answers || !Array.isArray(answers)) {
      return res.status(400).json({ success: false, message: 'Invalid payload' });
    }

    // 1. Fetch assignment and verify ownership
    const assignment = await Assignment.findById(assignmentId).populate('form');
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }
    if (assignment.student.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized for this assignment' });
    }

    const form = assignment.form;
    if (form.status !== 'published') {
      return res.status(400).json({ success: false, message: 'Cannot submit to a closed or draft form' });
    }

    // Check deadline — only enforced for first submissions, NOT for correction resubmissions.
    // If faculty requested a correction after the due date passed, the student must still
    // be able to resubmit; blocking them permanently would break the review workflow.
    if (
      assignment.dueDate &&
      new Date(assignment.dueDate) < new Date() &&
      assignment.status !== 'Correction Required'
    ) {
      return res.status(400).json({ success: false, message: 'Assignment is past due' });
    }

    // Lock check — a submission in any of these statuses must not be overwritten.
    // 'Submitted'   — awaiting first faculty review
    // 'Resubmitted' — awaiting faculty review of a correction resubmission
    // 'Verified'    — final; no further changes allowed
    if (['Submitted', 'Resubmitted', 'Verified'].includes(assignment.status)) {
      return res.status(400).json({ success: false, message: 'Form is already submitted and locked' });
    }

    // Optimistic Concurrency Check (Autosave)
    let submission = await Submission.findOne({ assignment: assignmentId });
    if (submission && req.body.baseUpdatedAt) {
      // Compare without milliseconds if possible, or exact time.
      const clientTime = new Date(req.body.baseUpdatedAt).getTime();
      const serverTime = new Date(submission.updatedAt).getTime();
      // Allow a small drift of 1 second (1000ms) for latency/rounding
      if (serverTime - clientTime > 1000) {
        return res.status(409).json({
          success: false,
          message: 'Conflict: The draft was modified in another session or device.',
          data: submission
        });
      }
    }

    // 2. Validate answers against form schema
    const isSubmit = action === 'submit';

    // Check if the user is tampering with a locked prefill (we handle this securely by fetching profile)
    // To strictly enforce locked prefilled data, we fetch profile/roster here and override.
    const StudentRoster = require('../models/StudentRoster');
    const user = req.user;
    const roster = await StudentRoster.findOne({ linkedUser: req.user.id });

    answers.forEach(a => {
      const field = form.fields.find(f => f._id.toString() === a.fieldId.toString());
      if (field && field.prefillKey && field.lockPrefilled) {
        let profileVal = null;
        if (field.prefillKey === 'name') profileVal = user.name || roster?.name;
        if (field.prefillKey === 'email') profileVal = user.email || roster?.email;
        if (field.prefillKey === 'phone') profileVal = user.phone || roster?.phone;
        if (field.prefillKey === 'registerNumber') profileVal = roster?.registerNumber;
        if (field.prefillKey === 'department') profileVal = roster?.department;
        if (field.prefillKey === 'year') profileVal = roster?.year;
        if (field.prefillKey === 'section') profileVal = roster?.section;
        if (field.prefillKey === 'batch') profileVal = roster?.batch;

        if (profileVal) {
          a.value = profileVal; // Override client tampering
        }
      }
    });

    // Import shared validation
    const { validateSubmission } = require('../utils/fieldValidation');

    const { valid, errors, normalizedAnswers } = validateSubmission(form, answers, { isSubmit });

    if (!valid && isSubmit) {
      return res.status(400).json({
        success: false,
        message: 'Please fix the errors in the form before submitting.',
        errors // per-field errors
      });
    }

    // Unique Constraints Check (Only on Submit)
    if (isSubmit) {
      for (const field of form.fields) {
        if (field.unique) {
          const answer = normalizedAnswers.find(a => a.fieldId.toString() === field._id.toString());
          if (answer && answer.value !== undefined && answer.value !== null && answer.value !== '') {
            // Case-insensitive regex match for strings, exact for others
            let valQuery = answer.value;
            if (typeof answer.value === 'string') {
              // escape regex
              const escaped = answer.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              valQuery = { $regex: new RegExp(`^${escaped}$`, 'i') };
            }

            const exists = await Submission.findOne({
              form: form._id,
              assignment: { $ne: assignmentId },
              answers: { $elemMatch: { fieldId: field._id, value: valQuery } }
            });

            if (exists) {
              return res.status(400).json({
                success: false,
                message: 'Unique constraint violation.',
                errors: [{ fieldId: field._id, label: field.label, message: `This ${field.label} has already been registered in another submission.` }]
              });
            }
          }
        }
      }
    }

    // 3. Determine new statuses
    const wasCorrection = assignment.status === 'Correction Required';
    const submissionStatus = isSubmit
      ? (wasCorrection ? 'Resubmitted' : 'Submitted')
      : 'Draft';

    const assignmentStatus = isSubmit
      ? (wasCorrection ? 'Resubmitted' : 'Submitted')
      : assignment.status;

    // 4. Upsert submission
    // Idempotency: if draft and answers haven't changed, skip save
    if (submission && !isSubmit) {
      // extremely basic deep compare for idempotency (JSON stringify order might vary, but good enough for simple answers array)
      const oldAnswersStr = JSON.stringify(submission.answers.map(a => ({ fieldId: a.fieldId.toString(), value: a.value })));
      const newAnswersStr = JSON.stringify(normalizedAnswers.map(a => ({ fieldId: a.fieldId.toString(), value: a.value })));
      if (oldAnswersStr === newAnswersStr && submission.status === submissionStatus) {
        return res.status(200).json({ success: true, message: 'Draft saved (no changes)', data: submission });
      }
    }

    if (submission) {
      submission.answers = normalizedAnswers;
      submission.status = submissionStatus;
      if (isSubmit) submission.submittedAt = Date.now();
      await submission.save();
    } else {
      submission = await Submission.create({
        assignment: assignmentId,
        form: form._id,
        student: req.user.id,
        faculty: assignment.faculty,
        answers: normalizedAnswers,
        status: submissionStatus,
        submittedAt: isSubmit ? Date.now() : null,
      });
    }

    // 5. Sync assignment status (only updates on submit)
    if (isSubmit) {
      assignment.status = assignmentStatus;
      await assignment.save();
    }

    // 6. Notifications — fire-and-forget so they don't delay the response
    if (isSubmit) {
      const notifType = wasCorrection ? 'resubmitted' : 'submitted';
      const notifTitle = wasCorrection ? 'Form Resubmitted' : 'Form Submitted';
      const notifMessage = wasCorrection
        ? `${req.user.name} has resubmitted their response for "${form.title}".`
        : `${req.user.name} has submitted their response for "${form.title}".`;
      setImmediate(async () => {
        try {
          // In-app → faculty
          await createNotification({
            recipient: assignment.faculty,
            sender: req.user.id,
            title: notifTitle,
            message: notifMessage,
            type: notifType,
            link: FACULTY_DASHBOARD,
            relatedAssignment: assignment._id,
            relatedForm: form._id,
            relatedSubmission: submission._id,
          });

          // Email → faculty (look up faculty user for their email)
          const faculty = await User.findById(assignment.faculty).select('name email');
          if (faculty?.email) {
            await emailService.sendEmail({
              to: faculty.email,
              subject: `${wasCorrection ? '🔄 Resubmission' : '📬 New Submission'}: "${form.title}"`,
              html: buildFacultySubmissionEmail({
                facultyName: faculty.name,
                studentName: req.user.name,
                formTitle: form.title,
                wasCorrection,
                dashboardUrl: FACULTY_DASHBOARD,
              }),
            });
          }
        } catch (err) {
          console.error(`[submissionController] Notification error on submit: ${err.message}`);
        }
      });
    }

    res.status(200).json({
      success: true,
      message: isSubmit ? 'Form submitted successfully' : 'Draft saved successfully',
      data: submission,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get student's submission for an assignment
// @route   GET /api/submissions/student/:assignmentId
// @access  Private/Student
exports.getStudentSubmission = async (req, res) => {
  try {
    const submission = await Submission.findOne({
      assignment: req.params.assignmentId,
      student: req.user.id,
    });

    if (!submission) {
      return res.status(200).json({ success: true, data: null });
    }

    res.status(200).json({ success: true, data: submission });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get overview stats for a specific form (Faculty)
// @route   GET /api/submissions/faculty/:formId/overview
// @access  Private/Faculty
exports.getFacultyFormOverview = async (req, res) => {
  try {
    const formId = req.params.formId;

    const form = await Form.findById(formId);
    if (!form || form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(404).json({ success: false, message: 'Form not found or unauthorized' });
    }

    const assignments = await Assignment.find({ form: formId });

    const stats = {
      totalAssigned: assignments.length,
      notStarted: 0,
      drafts: 0,
      submitted: 0,
      correctionRequired: 0,
      resubmitted: 0,
      verified: 0,
    };

    assignments.forEach((a) => {
      if (a.status === 'Not Started') stats.notStarted++;
      else if (a.status === 'Submitted') stats.submitted++;
      else if (a.status === 'Correction Required') stats.correctionRequired++;
      else if (a.status === 'Resubmitted') stats.resubmitted++;
      else if (a.status === 'Verified') stats.verified++;
    });

    res.status(200).json({ success: true, data: stats });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all submissions for a specific form (Faculty)
// @route   GET /api/submissions/faculty/:formId
// @access  Private/Faculty
exports.getFacultyFormResponses = async (req, res) => {
  try {
    const formId = req.params.formId;

    const form = await Form.findById(formId);
    if (!form || form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(404).json({ success: false, message: 'Form not found or unauthorized' });
    }

    const submissions = await Submission.find({ form: formId })
      .populate('student', 'name email department class')
      .sort({ updatedAt: -1 });

    res.status(200).json({ success: true, count: submissions.length, data: submissions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Review a submission (Faculty)
// @route   POST /api/submissions/faculty/:id/review
// @access  Private/Faculty
exports.reviewSubmission = async (req, res) => {
  try {
    const { action, comments } = req.body;

    if (!['Verified', 'Correction Required'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid review action' });
    }

    const submission = await Submission.findById(req.params.id)
      .populate('assignment')
      .populate('form');

    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found' });
    }

    // Verify faculty owns the form
    if (submission.form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized to review this form' });
    }

    // Valid state transitions only
    if (!['Submitted', 'Resubmitted'].includes(submission.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot review a submission with status: ${submission.status}`,
      });
    }

    // Record review
    submission.reviewHistory.push({
      action,
      comments,
      faculty: req.user.id,
      timestamp: Date.now(),
    });
    submission.status = action;
    await submission.save();

    // Sync assignment status
    const assignment = await Assignment.findById(submission.assignment._id);
    if (assignment) {
      assignment.status = action;
      await assignment.save();
    }

    // ── Notifications to student ──────────────────────────────────────────────
    const isVerified = action === 'Verified';
    const notifType = isVerified ? 'verified' : 'correction_requested';
    const notifTitle = isVerified ? 'Form Verified' : 'Correction Required';
    const notifMessage = isVerified
      ? `Your submission for "${submission.form.title}" has been verified.`
      : `Your faculty requested a correction for "${submission.form.title}".${comments ? ` Comment: "${comments}"` : ''}`;

    setImmediate(async () => {
      try {
        // In-app → student
        await createNotification({
          recipient: submission.student,
          sender: req.user.id,
          title: notifTitle,
          message: notifMessage,
          type: notifType,
          link: STUDENT_DASHBOARD,
          relatedAssignment: submission.assignment._id,
          relatedForm: submission.form._id,
          relatedSubmission: submission._id,
        });

        // Email → student
        const student = await User.findById(submission.student).select('name email');
        if (student?.email) {
          if (isVerified) {
            const html = emailService.templates.buildVerificationEmail({
              studentName: student.name,
              formTitle: submission.form.title,
              dashboardUrl: STUDENT_DASHBOARD,
            });
            await emailService.sendEmail({
              to: student.email,
              subject: `✅ Verified: "${submission.form.title}"`,
              html,
            });
          } else {
            const html = emailService.templates.buildCorrectionEmail({
              studentName: student.name,
              formTitle: submission.form.title,
              comments: comments || '',
              dashboardUrl: STUDENT_DASHBOARD,
            });
            await emailService.sendEmail({
              to: student.email,
              subject: `✏️ Correction Required: "${submission.form.title}"`,
              html,
            });
          }
        }
      } catch (err) {
        console.error(`[submissionController] Notification error on review: ${err.message}`);
      }
    });

    res.status(200).json({
      success: true,
      message: `Submission marked as ${action}`,
      data: submission,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ── Internal email builder for faculty submission alerts ─────────────────────
// Uses the shared emailService template for consistent branding and mobile layout.

function buildFacultySubmissionEmail({ facultyName, studentName, formTitle, wasCorrection, dashboardUrl }) {
  const actionLabel = wasCorrection ? 'Resubmission' : 'New Submission';
  const icon = wasCorrection ? '🔄' : '📬';

  // escapeHtml is replicated here to avoid a circular dependency on emailService.
  // The shared emailService.templates functions use their own internal escapeHtml.
  function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Safe URL: only allow http/https to avoid javascript: URIs in href
  const safeUrl = /^https?:\/\//i.test(dashboardUrl) ? escapeHtml(dashboardUrl) : '#';

  const bodyHtml = `
    <h2 style="margin:0 0 6px;color:#f1f5f9;font-size:20px;font-weight:700;line-height:1.3;">
      ${icon} ${escapeHtml(actionLabel)}
    </h2>
    <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;">
      Hi ${escapeHtml(facultyName)},
    </p>
    <p style="margin:0 0 20px;color:#cbd5e1;font-size:15px;line-height:1.6;">
      <strong style="color:#f1f5f9;">${escapeHtml(studentName)}</strong>
      has ${wasCorrection ? 'resubmitted' : 'submitted'} a response for
      <strong style="color:#f1f5f9;">${escapeHtml(formTitle)}</strong>.
    </p>
    <p style="margin:0 0 28px;color:#94a3b8;font-size:14px;line-height:1.6;">
      Log in to review the submission.
    </p>
    <a href="${safeUrl}"
       style="display:inline-block;background:linear-gradient(135deg,#6366f1,#3b82f6);
              color:#ffffff;text-decoration:none;padding:13px 30px;border-radius:8px;
              font-weight:700;font-size:15px;line-height:1;">
      Review Now →
    </a>`;

  // Reuse the shared responsive shell from emailService
  return emailService.templates._buildShell
    ? emailService.templates._buildShell(`${actionLabel} — SUBMIVANTA`, bodyHtml)
    : fallbackEmailShell(`${actionLabel} — SUBMIVANTA`, bodyHtml);
}

/**
 * Fallback shell used only when emailService._buildShell is not exported.
 * Kept in sync with the emailService template manually — the responsive
 * shared shell in emailService.js is the canonical version.
 */
function fallbackEmailShell(title, bodyHtml) {
  function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#0f172a;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="background:#0f172a;padding:40px 20px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="max-width:600px;background:#1e293b;border-radius:16px;
                    border:1px solid rgba(255,255,255,0.08);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#4f46e5,#7c3aed);
                     padding:28px 32px;text-align:center;">
            <div style="font-size:32px;line-height:1;margin-bottom:8px;">🚀</div>
            <h1 style="margin:0;color:#fff;font-size:24px;font-weight:800;letter-spacing:-0.5px;">SUBMIVANTA</h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:13px;letter-spacing:0.05em;font-weight:600;text-transform:uppercase;">
              Collect. Track. Complete.
            </p>
          </td>
        </tr>
        <tr><td style="padding:32px;">${bodyHtml}</td></tr>
        <tr>
          <td style="padding:18px 32px;border-top:1px solid rgba(255,255,255,0.07);
                     text-align:center;">
            <p style="margin:0;color:#94a3b8;font-size:12px;line-height:1.5;">
              This is an automated notification from SUBMIVANTA Notifications.<br>
              Please do not reply directly to this email.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
