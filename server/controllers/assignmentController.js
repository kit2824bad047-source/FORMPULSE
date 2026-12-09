const Assignment  = require('../models/Assignment');
const Form        = require('../models/Form');
const User        = require('../models/User');
const createNotification  = require('../utils/createNotification');
const emailService = require('../services/emailService');
const { sendImmediateFormReminders } = require('../services/immediateReminderService');


const CLIENT_URL       = process.env.CLIENT_URL || 'http://localhost:5173';
const STUDENT_DASHBOARD = `${CLIENT_URL}/student`;

// @desc    Assign a form to students
// @route   POST /api/assignments
// @access  Private/Faculty
exports.assignForm = async (req, res) => {
  try {
    const { formId, studentIds, classes, dueDate } = req.body;

    if (!formId || (!studentIds && !classes)) {
      return res.status(400).json({
        success: false,
        message: 'formId and either studentIds or classes are required',
      });
    }

    // Verify form exists, is published, and belongs to this faculty
    const form = await Form.findById(formId);
    if (!form) {
      return res.status(404).json({ success: false, message: 'Form not found' });
    }
    if (form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to assign this form' });
    }
    if (form.status !== 'published') {
      return res.status(400).json({ success: false, message: 'Only published forms can be assigned' });
    }

    let targetStudentIds = [];
    let unregisteredStudents = [];

    // 1. Resolve from studentIds
    if (studentIds && Array.isArray(studentIds) && studentIds.length > 0) {
      const explicitStudents = await User.find({ _id: { $in: studentIds }, role: 'student' });
      targetStudentIds.push(...explicitStudents.map(s => s._id.toString()));
    }

    // 2. Resolve from classes
    if (classes && Array.isArray(classes) && classes.length > 0) {
      const StudentRoster = require('../models/StudentRoster');
      for (const cls of classes) {
        const query = { department: cls.department, year: cls.year, section: cls.section };
        const rosterEntries = await StudentRoster.find(query);
        for (const entry of rosterEntries) {
          if (entry.linkedUser) {
            targetStudentIds.push(entry.linkedUser.toString());
          } else {
            unregisteredStudents.push(entry);
          }
        }
      }
    }

    // Deduplicate target IDs
    targetStudentIds = [...new Set(targetStudentIds)];

    const students = await User.find({ _id: { $in: targetStudentIds } });

    // Create assignments, skipping duplicates
    const newAssignments = [];
    for (const student of students) {
      const existing = await Assignment.findOne({ form: formId, student: student._id });
      if (!existing) {
        newAssignments.push({
          form:    formId,
          faculty: req.user.id,
          student: student._id,
          dueDate: dueDate ? new Date(dueDate) : undefined,
          remindersEnabled: req.body.remindersEnabled !== false, // Default to true unless explicitly false
          escalationEnabled: req.body.escalationEnabled !== false, // Default to true
          extraChannels: Array.isArray(req.body.extraChannels) ? req.body.extraChannels : [],
          status:  'Not Started',
        });
      }
    }

    let insertedAssignments = [];
    if (newAssignments.length > 0) {
      insertedAssignments = await Assignment.insertMany(newAssignments);
    }

    // ── Notifications & emails for newly assigned students ─────────────────
    // Fire-and-forget after responding — errors here do not fail the assignment
    setImmediate(async () => {
      for (const assignment of insertedAssignments) {
        const student = students.find(
          (s) => s._id.toString() === assignment.student.toString()
        );
        if (!student) continue;

        try {
          // In-app notification
          await createNotification({
            recipient:         student._id,
            sender:            req.user.id,
            title:             `New Assignment: ${form.title}`,
            message:           `${req.user.name} has assigned you a new form: "${form.title}".${dueDate ? ` Due: ${new Date(dueDate).toLocaleDateString()}.` : ''}`,
            type:              'assigned',
            link:              STUDENT_DASHBOARD,
            relatedAssignment: assignment._id,
            relatedForm:       form._id,
          });

          // Email notification
          if (student.email) {
            const html = emailService.templates.buildAssignmentEmail({
              studentName:  student.name,
              formTitle:    form.title,
              facultyName:  req.user.name,
              dueDate:      dueDate || null,
              dashboardUrl: STUDENT_DASHBOARD,
            });
            await emailService.sendEmail({
              to:      student.email,
              subject: `📋 New Assignment: "${form.title}"`,
              html,
            });
          }
        } catch (err) {
          // Log error type only — never log student email or full error body
          console.error(
            `[assignmentController] Notification/email error for assignment ${assignment._id}: ${err.code || err.name || 'Error'}`,
          );
        }
      }
    });

    // ── Fire immediate INITIAL reminders for newly assigned students (published forms only) ──
    // Scoped to the new assignment IDs only — prevents duplicates for existing students.
    if (insertedAssignments.length > 0 && form.status === 'published') {
      setImmediate(async () => {
        try {
          const newIds = insertedAssignments.map(a => a._id);
          const result = await sendImmediateFormReminders(form._id, { assignmentIds: newIds });
          if (result && result.summary) {
            const s = result.summary;
            console.log(`[assignmentController] New-assignment immediate reminders — sent:${s.sent} failed:${s.failed} skipped:${s.skipped} completed:${s.completed}`);
          }
        } catch (err) {
          console.error('[assignmentController] Immediate reminder error for new assignments:', err.message);
        }
      });
    }

    res.status(201).json({
      success: true,
      message: `Form successfully assigned to ${insertedAssignments.length} student(s)`,
      count:   insertedAssignments.length,
      unregisteredCount: unregisteredStudents.length,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get assignments created by the logged-in faculty member
// @route   GET /api/assignments/faculty
// @access  Private/Faculty
exports.getFacultyAssignments = async (req, res) => {
  try {
    const assignments = await Assignment.find({ faculty: req.user.id })
      .populate('form',    'title status')
      .populate('student', 'name email department class')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: assignments.length, data: assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get assignments for the logged-in student
// @route   GET /api/assignments/student
// @access  Private/Student
exports.getStudentAssignments = async (req, res) => {
  try {
    const { status } = req.query;
    const query = { student: req.user.id };
    if (status) query.status = status;

    const assignments = await Assignment.find(query)
      .populate('form',    'title description fields status')
      .populate('faculty', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: assignments.length, data: assignments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all student users (for faculty to select from)
// @route   GET /api/assignments/students
// @access  Private/Faculty
exports.getStudentsForAssignment = async (req, res) => {
  try {
    const { department, studentClass } = req.query;
    const query = { role: 'student' };
    if (department)   query.department = department;
    if (studentClass) query.class      = studentClass;

    const students = await User.find(query)
      .select('name email department class')
      .sort({ name: 1 });

    res.status(200).json({ success: true, count: students.length, data: students });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
