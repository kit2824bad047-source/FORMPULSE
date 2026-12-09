const ExcelJS = require('exceljs');
const Form = require('../models/Form');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');

// --- Helper: Sanitize a cell value to prevent formula injection ---
const sanitize = (val) => {
  if (val === null || val === undefined) return '';
  const str = Array.isArray(val) ? val.join(' | ') : String(val);
  // Neutralize values that could be interpreted as formulas
  if (['+', '-', '=', '@'].includes(str[0])) return `'${str}`;
  return str;
};

// --- Helper: Format a date safely ---
const fmtDate = (d) => (d ? new Date(d).toLocaleString() : '');

// --- Helper: Build the workbook and stream it to the response ---
const buildAndSendWorkbook = async (res, filename, form, rows) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SUBMIVANTA';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Responses', {
    views: [{ state: 'frozen', ySplit: 1 }], // Freeze header row
  });

  // --- Build columns ---
  const staticCols = [
    { header: 'Student Name',     key: 'name',         width: 22 },
    { header: 'Email',            key: 'email',         width: 28 },
    { header: 'Department',       key: 'department',    width: 16 },
    { header: 'Class',            key: 'class',         width: 12 },
    { header: 'Assigned Date',    key: 'assignedDate',  width: 20 },
    { header: 'Due Date',         key: 'dueDate',       width: 20 },
    { header: 'Status',           key: 'status',        width: 18 },
    { header: 'Submitted At',     key: 'submittedAt',   width: 20 },
    { header: 'Verified At',      key: 'verifiedAt',    width: 20 },
  ];

  const fieldCols = (form.fields || []).map((f) => ({
    header: f.label,
    key:    `field_${f._id}`,
    width:  Math.min(Math.max(f.label.length + 4, 18), 40),
  }));

  sheet.columns = [...staticCols, ...fieldCols];

  // --- Style header row ---
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 22;

  // Auto-filter on entire header
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to:   { row: 1, column: staticCols.length + fieldCols.length },
  };

  // --- Add data rows ---
  for (const row of rows) {
    const cells = {
      name:         sanitize(row.studentName),
      email:        sanitize(row.studentEmail),
      department:   sanitize(row.department),
      class:        sanitize(row.class),
      assignedDate: fmtDate(row.assignedDate),
      dueDate:      fmtDate(row.dueDate),
      status:       sanitize(row.status),
      submittedAt:  fmtDate(row.submittedAt),
      verifiedAt:   fmtDate(row.verifiedAt),
    };

    for (const f of form.fields || []) {
      cells[`field_${f._id}`] = sanitize(row.answers[String(f._id)]);
    }

    sheet.addRow(cells);
  }

  // --- Zebra striping ---
  sheet.eachRow((r, i) => {
    if (i > 1 && i % 2 === 0) {
      r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4F8' } };
    }
  });

  // --- Stream to response ---
  const safeFilename = filename.replace(/[^a-z0-9_\-]/gi, '_');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.xlsx"`);
  await workbook.xlsx.write(res);
  res.end();
};

// @desc    Faculty — Export responses for ONE form
// @route   GET /api/export/faculty/:formId
// @access  Private/Faculty
exports.exportFacultyForm = async (req, res) => {
  try {
    const { formId } = req.params;
    const { status, department, class: cls, dateFrom, dateTo } = req.query;

    // 1. Verify the form belongs to the requesting faculty
    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });
    if (form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized: not your form' });
    }

    // 2. Load all assignments for this form (left-join with submissions)
    const assignmentQuery = { form: formId };

    // Status filter applies to assignment.status
    if (status) assignmentQuery.status = status;

    const allAssignments = await Assignment.find(assignmentQuery)
      .populate('student', 'name email department class')
      .sort({ createdAt: 1 });

    // Filter by department/class if provided (on student)
    let filtered = allAssignments;
    if (department) filtered = filtered.filter(a => a.student?.department === department);
    if (cls)        filtered = filtered.filter(a => a.student?.class === cls);
    if (dateFrom)   filtered = filtered.filter(a => new Date(a.createdAt) >= new Date(dateFrom));
    if (dateTo)     filtered = filtered.filter(a => new Date(a.createdAt) <= new Date(dateTo));

    // 3. Load all submissions for this form in one query (keyed by assignmentId)
    const submissionMap = {};
    const submissions = await Submission.find({ form: formId });
    submissions.forEach(s => {
      submissionMap[s.assignment.toString()] = s;
    });

    // 4. Build rows
    const rows = filtered.map(a => {
      const sub = submissionMap[a._id.toString()];
      const answerMap = {};
      if (sub) {
        sub.answers.forEach(ans => {
          answerMap[ans.fieldId.toString()] = ans.value;
        });
      }

      // Verified At = timestamp of last 'Verified' review entry
      let verifiedAt = null;
      if (sub && sub.reviewHistory) {
        const verifiedEntry = [...sub.reviewHistory].reverse().find(r => r.action === 'Verified');
        if (verifiedEntry) verifiedAt = verifiedEntry.timestamp;
      }

      return {
        studentName:  a.student?.name  || '',
        studentEmail: a.student?.email || '',
        department:   a.student?.department || '',
        class:        a.student?.class || '',
        assignedDate: a.createdAt,
        dueDate:      a.dueDate,
        status:       a.status,
        submittedAt:  sub?.submittedAt || null,
        verifiedAt,
        answers:      answerMap,
      };
    });

    await buildAndSendWorkbook(
      res,
      `SUBMIVANTA_${form.title}_responses`,
      form,
      rows
    );
  } catch (err) {
    // Only send JSON error if headers not yet sent
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
};

// @desc    Admin — Export institution-wide responses
// @route   GET /api/export/admin
// @access  Private/Admin
exports.exportAdmin = async (req, res) => {
  try {
    const { formId, facultyId, department, class: cls, status, dateFrom, dateTo } = req.query;

    // formId is required for admin export (to pick columns from a form schema)
    if (!formId) {
      return res.status(400).json({ success: false, message: 'formId query param is required' });
    }

    // Validate ObjectId params from the query string before passing to Mongoose.
    // Without this, a non-ObjectId string like '{"$gt":""}' or 'x' causes an
    // unhandled CastError and leaks query context in the error message.
    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(formId)) {
      return res.status(400).json({ success: false, message: 'Invalid formId.' });
    }
    if (facultyId && !mongoose.Types.ObjectId.isValid(facultyId)) {
      return res.status(400).json({ success: false, message: 'Invalid facultyId.' });
    }

    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });

    // Build assignment filter
    const assignmentQuery = { form: formId };
    if (status)    assignmentQuery.status = status;
    if (facultyId) assignmentQuery.faculty = facultyId;

    let allAssignments = await Assignment.find(assignmentQuery)
      .populate('student', 'name email department class')
      .populate('faculty', 'name email')
      .sort({ createdAt: 1 });

    if (department) allAssignments = allAssignments.filter(a => a.student?.department === department);
    if (cls)        allAssignments = allAssignments.filter(a => a.student?.class === cls);
    if (dateFrom)   allAssignments = allAssignments.filter(a => new Date(a.createdAt) >= new Date(dateFrom));
    if (dateTo)     allAssignments = allAssignments.filter(a => new Date(a.createdAt) <= new Date(dateTo));

    const submissionMap = {};
    const submissions = await Submission.find({ form: formId });
    submissions.forEach(s => { submissionMap[s.assignment.toString()] = s; });

    const rows = allAssignments.map(a => {
      const sub = submissionMap[a._id.toString()];
      const answerMap = {};
      if (sub) sub.answers.forEach(ans => { answerMap[ans.fieldId.toString()] = ans.value; });

      let verifiedAt = null;
      if (sub?.reviewHistory) {
        const v = [...sub.reviewHistory].reverse().find(r => r.action === 'Verified');
        if (v) verifiedAt = v.timestamp;
      }

      return {
        studentName:  a.student?.name  || '',
        studentEmail: a.student?.email || '',
        department:   a.student?.department || '',
        class:        a.student?.class || '',
        assignedDate: a.createdAt,
        dueDate:      a.dueDate,
        status:       a.status,
        submittedAt:  sub?.submittedAt || null,
        verifiedAt,
        answers:      answerMap,
      };
    });

    await buildAndSendWorkbook(res, `SUBMIVANTA_Admin_${form.title}`, form, rows);
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
};
