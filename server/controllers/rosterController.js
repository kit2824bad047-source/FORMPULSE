const StudentRoster = require('../models/StudentRoster');
const User = require('../models/User');
const exceljs = require('exceljs');
const stream = require('stream');
const {
  resolveFacultyDepartment,
  departmentsMatch
} = require('../utils/departmentResolver');

// @desc    Get roster with pagination, search, and filters
// @route   GET /api/roster
// @access  Private (Admin / Faculty)
exports.getRoster = async (req, res) => {
  try {
    const { 
      page = 1, limit = 10, search = '', 
      department, year, section, status, linked 
    } = req.query;

    const query = {};

    // Role-based access control
    if (req.user.role === 'faculty') {
      const facultyDept = await resolveFacultyDepartment(req.user._id || req.user);
      if (facultyDept) {
        query.department = facultyDept;
      } else {
        query.department = '__NO_DEPARTMENT__';
      }
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { registerNumber: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Explicit filters (if faculty, department is already forced above)
    if (department && req.user.role !== 'faculty') query.department = department;
    if (year) query.year = Number(year);
    if (section) query.section = section;
    if (status) query.status = status;
    
    if (linked === 'true') query.linkedUser = { $ne: null };
    else if (linked === 'false') query.linkedUser = null;

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const startIndex = (pageNum - 1) * limitNum;

    const total = await StudentRoster.countDocuments(query);
    const students = await StudentRoster.find(query)
      .populate('linkedUser', 'name email role lastLogin')
      .sort({ registerNumber: 1 })
      .skip(startIndex)
      .limit(limitNum);

    res.status(200).json({
      success: true,
      count: students.length,
      total,
      totalPages: Math.ceil(total / limitNum),
      currentPage: pageNum,
      data: students
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch roster.', error: error.message });
  }
};

// @desc    Create single student
// @route   POST /api/roster
// @access  Private (Admin / Faculty)
exports.createStudent = async (req, res) => {
  try {
    const data = { ...req.body, createdBy: req.user._id };

    if (req.user.role === 'faculty') {
      const facultyDept = await resolveFacultyDepartment(req.user._id || req.user);
      if (!facultyDept) {
        return res.status(403).json({ success: false, message: 'Your faculty account is not assigned to a department. Please contact the administrator.' });
      }
      if (!data.department || !departmentsMatch(data.department, facultyDept)) {
        return res.status(403).json({ success: false, message: 'Faculty can only add students to their own department.' });
      }
      data.department = facultyDept;
    }

    if (data.registerNumber) data.registerNumber = data.registerNumber.toUpperCase().trim();

    const existing = await StudentRoster.findOne({ registerNumber: data.registerNumber });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Register number already exists.' });
    }

    const student = await StudentRoster.create(data);
    res.status(201).json({ success: true, data: student });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const msgs = Object.values(error.errors).map(val => val.message);
      return res.status(400).json({ success: false, message: msgs.join(', ') });
    }
    res.status(500).json({ success: false, message: 'Failed to create student.', error: error.message });
  }
};

// @desc    Update single student
// @route   PUT /api/roster/:id
// @access  Private (Admin / Faculty)
exports.updateStudent = async (req, res) => {
  try {
    let student = await StudentRoster.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (req.user.role === 'faculty') {
      const facultyDept = await resolveFacultyDepartment(req.user._id || req.user);
      if (!facultyDept || !departmentsMatch(student.department, facultyDept)) {
        return res.status(403).json({ success: false, message: 'Not authorized to update this student.' });
      }
      if (req.body.department && !departmentsMatch(req.body.department, facultyDept)) {
        return res.status(403).json({ success: false, message: 'Faculty cannot move students to another department.' });
      }
    }

    if (req.body.registerNumber) {
      req.body.registerNumber = req.body.registerNumber.toUpperCase().trim();
      if (req.body.registerNumber !== student.registerNumber) {
        const existing = await StudentRoster.findOne({ registerNumber: req.body.registerNumber });
        if (existing) {
          return res.status(400).json({ success: false, message: 'Register number already in use.' });
        }
      }
    }

    student = await StudentRoster.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    res.status(200).json({ success: true, data: student });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update student.', error: error.message });
  }
};

// @desc    Soft delete student
// @route   DELETE /api/roster/:id
// @access  Private (Admin / Faculty)
exports.deleteStudent = async (req, res) => {
  try {
    const student = await StudentRoster.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (req.user.role === 'faculty') {
      const facultyDept = await resolveFacultyDepartment(req.user._id || req.user);
      if (!facultyDept || !departmentsMatch(student.department, facultyDept)) {
        return res.status(403).json({ success: false, message: 'Not authorized to delete this student.' });
      }
    }

    student.status = 'inactive';
    await student.save();

    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete student.', error: error.message });
  }
};

// @desc    Get classes (distinct department/year/section groups)
// @route   GET /api/roster/classes
// @access  Private
exports.getClasses = async (req, res) => {
  try {
    let match = {};
    if (req.user.role === 'faculty') {
      const facultyDept = await resolveFacultyDepartment(req.user._id || req.user);
      match = facultyDept ? { department: facultyDept } : { department: '__NO_DEPARTMENT__' };
    }
    
    const classes = await StudentRoster.aggregate([
      { $match: match },
      {
        $group: {
          _id: { department: '$department', year: '$year', section: '$section' },
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          _id: 0,
          department: '$_id.department',
          year: '$_id.year',
          section: '$_id.section',
          count: 1
        }
      },
      { $sort: { department: 1, year: 1, section: 1 } }
    ]);

    res.status(200).json({ success: true, data: classes });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch classes.', error: error.message });
  }
};

// ── Import Pipeline ─────────────────────────────────────────────────────────

const parseExcelFile = async (buffer, mimetype, originalname) => {
  const workbook = new exceljs.Workbook();
  const rows = [];
  
  if (originalname.endsWith('.csv') || mimetype === 'text/csv') {
    const bufferStream = new stream.PassThrough();
    bufferStream.end(buffer);
    const worksheet = await workbook.csv.read(bufferStream);
    worksheet.eachRow((row, rowNumber) => {
      rows.push(row.values);
    });
  } else {
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];
    worksheet.eachRow((row, rowNumber) => {
      rows.push(row.values); // row.values[1] is the first column
    });
  }
  
  return rows;
};

const mapHeaders = (headerRow) => {
  const map = {};
  // exceljs row.values puts empty element at index 0
  const startIndex = headerRow[0] === undefined ? 1 : 0;
  
  for (let i = startIndex; i < headerRow.length; i++) {
    const val = String(headerRow[i] || '').toLowerCase().trim();
    if (['reg no', 'register number', 'roll no', 'registernumber'].includes(val)) map.registerNumber = i;
    else if (['name', 'student name'].includes(val)) map.name = i;
    else if (['email', 'email address'].includes(val)) map.email = i;
    else if (['phone', 'mobile', 'contact'].includes(val)) map.phone = i;
    else if (['department', 'dept'].includes(val)) map.department = i;
    else if (['year'].includes(val)) map.year = i;
    else if (['section', 'sec'].includes(val)) map.section = i;
    else if (['batch'].includes(val)) map.batch = i;
  }
  return map;
};

const validateRow = (row, headerMap, userRole, userDept) => {
  const errors = [];
  
  const getVal = (key) => {
    let v = row[headerMap[key]];
    if (v && typeof v === 'object' && v.text) v = v.text; // formula cells in excel
    return v !== undefined && v !== null ? String(v).trim() : '';
  };
  
  const registerNumber = getVal('registerNumber').toUpperCase();
  const name = getVal('name');
  const email = getVal('email').toLowerCase();
  let phone = getVal('phone');
  let department = getVal('department');
  const year = parseInt(getVal('year'), 10);
  const section = getVal('section');
  const batch = getVal('batch');

  if (!registerNumber) errors.push('Register Number is required');
  if (!name) errors.push('Name is required');
  if (email && !/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(email)) errors.push('Invalid email format');
  
  if (phone) {
    phone = phone.replace(/\D/g, '');
    if (phone.length < 10) errors.push('Phone must be at least 10 digits');
  }
  
  if (userRole === 'faculty') {
    if (!userDept) {
      // Faculty account has no department configured
      errors.push('Your faculty account is not assigned to a department. Please contact the administrator.');
    } else {
      if (!department && headerMap.department === undefined) {
        department = userDept;
      }
      if (department && !departmentsMatch(department, userDept)) {
        errors.push(`Faculty can only import students for the ${userDept} department.`);
      }
    }
  }

  if (!department) errors.push('Department is required');
  
  if (isNaN(year) || year < 1 || year > 4) errors.push('Year must be between 1 and 4');
  if (!section) errors.push('Section is required');

  return {
    data: { registerNumber, name, email, phone, department, year, section, batch },
    errors
  };
};

// @desc    Preview roster import
// @route   POST /api/roster/import/preview
// @access  Private (Admin / Faculty)
exports.importPreview = async (req, res) => {
  try {
    console.log('importPreview called. req.file:', req.file ? req.file.originalname : 'undefined');
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded.' });

    const rows = await parseExcelFile(req.file.buffer, req.file.mimetype, req.file.originalname);
    
    if (rows.length < 2) return res.status(400).json({ success: false, message: 'File must contain headers and at least one data row.' });
    if (rows.length > 5001) return res.status(400).json({ success: false, message: 'Maximum 5,000 rows allowed.' });

    const headerMap = mapHeaders(rows[0]);
    console.log('Header map:', headerMap);
    
    if (!headerMap.registerNumber || !headerMap.name) {
      return res.status(400).json({ success: false, message: 'Missing required columns. Ensure Register Number and Name exist.' });
    }
    if (req.user.role !== 'faculty' && headerMap.department === undefined) {
      return res.status(400).json({ success: false, message: 'Missing required columns. Ensure Register Number, Name, and Department exist.' });
    }

    const existingStudents = await StudentRoster.find({}, 'registerNumber').lean();
    const existingSet = new Set(existingStudents.map(s => s.registerNumber));
    
    const results = {
      valid: [],
      errors: [],
      counts: { new: 0, update: 0, error: 0 }
    };
    
    const fileRegSet = new Set();

    let facultyDept = null;
    if (req.user.role === 'faculty') {
      facultyDept = await resolveFacultyDepartment(req.user._id || req.user);
    }

    for (let i = 1; i < rows.length; i++) {
      // Empty row check
      if (!rows[i] || rows[i].length === 0) continue;
      
      const { data, errors } = validateRow(rows[i], headerMap, req.user.role, facultyDept);
      
      if (data.registerNumber) {
        if (fileRegSet.has(data.registerNumber)) {
          errors.push('Duplicate Register Number inside file');
        }
        fileRegSet.add(data.registerNumber);
      }
      
      if (errors.length > 0) {
        results.errors.push({ rowNumber: i + 1, data, errors });
        results.counts.error++;
      } else {
        const isUpdate = existingSet.has(data.registerNumber);
        results.valid.push({ rowNumber: i + 1, data, isUpdate });
        if (isUpdate) results.counts.update++;
        else results.counts.new++;
      }
    }

    res.status(200).json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Import preview failed.', error: error.message });
  }
};

// @desc    Commit roster import
// @route   POST /api/roster/import/commit
// @access  Private (Admin / Faculty)
exports.importCommit = async (req, res) => {
  try {
    const { validRows } = req.body;
    
    if (!validRows || !Array.isArray(validRows)) {
      return res.status(400).json({ success: false, message: 'Invalid payload.' });
    }

    if (validRows.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid rows to commit.' });
    }

    let facultyDept = null;
    if (req.user.role === 'faculty') {
      facultyDept = await resolveFacultyDepartment(req.user._id || req.user);
      if (!facultyDept) {
        return res.status(403).json({
          success: false,
          message: 'Your faculty account is not assigned to a department. Please contact the administrator.'
        });
      }
    }

    const bulkOps = validRows.map(row => {
      const doc = { ...row.data, createdBy: req.user._id };

      if (req.user.role === 'faculty') {
        if (!doc.department || !departmentsMatch(doc.department, facultyDept)) {
          throw new Error(`Faculty can only import students for the ${facultyDept} department.`);
        }
        // Authoritatively set department to prevent any client-side spoofing
        doc.department = facultyDept;
      }

      return {
        updateOne: {
          filter: { registerNumber: doc.registerNumber },
          update: { $set: doc },
          upsert: true
        }
      };
    });

    const result = await StudentRoster.bulkWrite(bulkOps, { ordered: false });

    res.status(200).json({
      success: true,
      data: {
        created: result.upsertedCount || 0,
        updated: result.modifiedCount || 0,
        skipped: 0,
        failed: 0
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Commit failed.', error: error.message });
  }
};

// @desc    Download template
// @route   GET /api/roster/template
// @access  Private
exports.downloadTemplate = async (req, res) => {
  try {
    const workbook = new exceljs.Workbook();
    const worksheet = workbook.addWorksheet('Roster Template');
    
    worksheet.columns = [
      { header: 'Register Number', key: 'reg', width: 20 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Phone', key: 'phone', width: 15 },
      { header: 'Department', key: 'dept', width: 15 },
      { header: 'Year', key: 'year', width: 10 },
      { header: 'Section', key: 'sec', width: 10 },
      { header: 'Batch', key: 'batch', width: 15 }
    ];

    let sampleDept = 'CSE';
    if (req.user && req.user.role === 'faculty') {
      const facDept = await resolveFacultyDepartment(req.user._id || req.user);
      if (facDept) sampleDept = facDept;
    }
    
    worksheet.addRow({
      reg: 'CS101', name: 'John Doe', email: 'john@example.com', 
      phone: '9876543210', dept: sampleDept, year: 1, sec: 'A', batch: '2023-2027'
    });
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Roster_Template.xlsx"');
    
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to generate template.', error: error.message });
  }
};

// @desc    Invite unregistered students
// @route   POST /api/roster/invite
// @access  Private (Admin / Faculty)
exports.inviteToRegister = async (req, res) => {
  try {
    const { rosterIds } = req.body;
    if (!rosterIds || !Array.isArray(rosterIds)) {
      return res.status(400).json({ success: false, message: 'Invalid payload' });
    }

    const students = await StudentRoster.find({ _id: { $in: rosterIds }, linkedUser: null });
    
    let sent = 0;
    let failed = 0;

    const emailService = require('../services/emailService');
    const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

    for (const student of students) {
      if (!student.email) continue;

      try {
        const html = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Action Required: Register for SUBMIVANTA</h2>
            <p>Hi ${student.name},</p>
            <p>You have been added to the official student roster for <strong>${student.department}</strong>.</p>
            <p>Please register your account to access your assigned forms and dashboard.</p>
            <a href="${CLIENT_URL}/register" style="display:inline-block; padding:10px 20px; background:#6366f1; color:#fff; text-decoration:none; border-radius:5px;">Register Now</a>
          </div>
        `;
        await emailService.sendEmail({
          to: student.email,
          subject: 'Action Required: Register for SUBMIVANTA',
          html
        });
        sent++;
      } catch (err) {
        failed++;
      }
    }

    res.status(200).json({ success: true, message: `Sent ${sent} invites. Failed: ${failed}.` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Invite failed' });
  }
};

// Export internal pure helpers for testing and external reuse
exports.resolveFacultyDepartment = resolveFacultyDepartment;
exports.departmentsMatch = departmentsMatch;
exports.validateRow = validateRow;
exports.mapHeaders = mapHeaders;
