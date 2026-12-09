const mongoose = require('mongoose');
const GoogleSheetConnection = require('../models/GoogleSheetConnection');
const StudentSheetTracking = require('../models/StudentSheetTracking');
const SheetReminderDelivery = require('../models/SheetReminderDelivery');
const User = require('../models/User');

const { extractSpreadsheetId, validateSpreadsheet, fetchSheetHeaders } = require('../services/googleSheetsService');
const { syncGoogleSheet } = require('../services/googleSheetSyncEngine');
const { analyzeHeaders } = require('../services/sheetAnalyzer');
const emailService = require('../services/emailService');
const { escapeHtml, escapeAttr } = require('../utils/htmlHelper');
const { sendImmediateSheetReminders, getSheetReminderStats } = require('../services/immediateReminderService');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const resolveStudentReminderEmail = async (tracker) => {
  const isValidEmail = (email) => {
    return email && typeof email === 'string' && email.trim() !== '' && EMAIL_REGEX.test(email.trim());
  };

  if (isValidEmail(tracker.studentEmail)) {
    return { email: tracker.studentEmail.trim(), source: 'google_sheet' };
  }

  if (tracker.studentIdentifier) {
    try {
      const user = await User.findOne({
        $or: [
          { studentId: tracker.studentIdentifier },
          { registerNumber: tracker.studentIdentifier }
        ]
      }).select('email notificationPrefs').lean();
      if (user && isValidEmail(user.email)) {
        return { email: user.email.trim(), source: 'formpulse_profile', user };
      }
    } catch (_) { }
  }

  return { email: null, source: 'unavailable' };
};

// @desc    Diagnostic endpoint for Google Sheet configuration
// @route   GET /api/sheets/status
// @access  Private/Faculty
exports.getStatus = async (req, res) => {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let key = process.env.GOOGLE_PRIVATE_KEY;
  if (key) {
    key = key.replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
  }

  const hasEmail = Boolean(email && email.trim() !== '');
  const hasKey = Boolean(key && key.trim() !== '');
  const isKeyValidFormat = hasKey && key.includes('BEGIN PRIVATE KEY') && key.includes('END PRIVATE KEY');

  res.status(200).json({
    configured: hasEmail && isKeyValidFormat,
    serviceAccountConfigured: hasEmail,
    privateKeyConfigured: hasKey,
    privateKeyFormatValid: isKeyValidFormat,
  });
};

// @desc    Validate URL and fetch metadata (tabs)
// @route   POST /api/sheets/validate
// @access  Private/Faculty
exports.validateUrl = async (req, res, next) => {
  try {
    const { spreadsheetUrl } = req.body;

    if (!spreadsheetUrl) {
      return res.status(400).json({ success: false, message: 'Please provide spreadsheetUrl' });
    }

    const metadata = await validateSpreadsheet(spreadsheetUrl);

    res.status(200).json({
      success: true,
      data: metadata, // { spreadsheetId, title, sheets }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Fetch headers for a specific sheet tab
// @route   POST /api/sheets/headers
// @access  Private/Faculty
exports.getHeaders = async (req, res, next) => {
  try {
    const { spreadsheetId, sheetName } = req.body;

    if (!spreadsheetId || !sheetName) {
      return res.status(400).json({ success: false, message: 'Please provide spreadsheetId and sheetName' });
    }

    const { headers, headerRowIndex } = await fetchSheetHeaders(spreadsheetId, sheetName);

    res.status(200).json({
      success: true,
      data: headers,
      headerRowIndex,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get currently ACTIVE sheet connection for logged in faculty
// @route   GET /api/sheets/connection
// @access  Private/Faculty
exports.getActiveConnection = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findOne({
      facultyId: req.user._id,
      status: 'ACTIVE',
    }).sort('-createdAt');

    if (!connection) {
      return res.status(200).json({
        success: true,
        connected: false,
        data: null,
        studentCount: 0,
      });
    }

    const studentCount = await StudentSheetTracking.countDocuments({
      connectionId: connection._id,
    });

    res.status(200).json({
      success: true,
      connected: true,
      data: {
        _id: connection._id,
        spreadsheetId: connection.spreadsheetId,
        spreadsheetUrl: connection.spreadsheetUrl,
        spreadsheetName: connection.spreadsheetName || 'Student Information',
        selectedSheetId: connection.selectedSheetId,
        selectedSheetName: connection.selectedSheetName,
        studentIdColumn: connection.studentIdColumn,
        studentNameColumn: connection.studentNameColumn,
        studentEmailColumn: connection.studentEmailColumn,
        requiredColumns: connection.requiredColumns,
        syncEnabled: connection.syncEnabled,
        status: connection.status,
        lastSyncedAt: connection.lastSyncedAt,
        lastSuccessfulSyncAt: connection.lastSuccessfulSyncAt,
        lastFailedSyncAt: connection.lastFailedSyncAt,
        lastSyncStatus: connection.lastSyncStatus,
        lastSyncError: connection.lastSyncError,
        createdAt: connection.createdAt,
        updatedAt: connection.updatedAt,
      },
      studentCount,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Connect Google Sheet with AUTOMATIC sheet analysis (no manual required fields)
// @route   POST /api/sheets/connect
// @access  Private/Faculty
exports.connectSheet = async (req, res, next) => {
  try {
    const { spreadsheetUrl, sheetName, sheetId, studentIdColumn } = req.body;
    if (!spreadsheetUrl) {
      return res.status(400).json({ success: false, message: 'Please provide spreadsheetUrl' });
    }

    // Step 1: Validate URL & Google Sheets API access
    const metadata = await validateSpreadsheet(spreadsheetUrl);

    // Select based on provided sheetName, or fallback to first tab
    let selectedTabObj = sheetName ? metadata.sheets.find(s => s.title === sheetName) : metadata.sheets[0];
    if (!selectedTabObj && metadata.sheets.length > 0) selectedTabObj = metadata.sheets[0];

    const selectedTab = selectedTabObj?.title || 'Sheet1';
    const selectedTabId = selectedTabObj?.sheetId || sheetId || '';

    // Step 2: Fetch headers from the tab
    const { headers, headerRowIndex } = await fetchSheetHeaders(metadata.spreadsheetId, selectedTab);

    // Step 3: Automatically analyze headers (Identifier, Name, Email, Trackable fields)
    const analysis = analyzeHeaders(headers, { studentIdColumn });

    if (!analysis.studentIdColumn) {
      return res.status(400).json({
        success: false,
        code: 'STUDENT_IDENTIFIER_NOT_FOUND',
        message: 'No standard student identifier column was detected.',
        detectedHeaders: headers,
        suggestedHeaders: ['Roll Number', 'Register Number', 'Student ID', 'Registration Number', 'USN'],
        headerRowIndex
      });
    }

    // Step 4: Archive any existing ACTIVE connections for this faculty
    await GoogleSheetConnection.updateMany(
      { facultyId: req.user._id, status: 'ACTIVE' },
      { $set: { status: 'ARCHIVED', syncEnabled: false } }
    );

    // Step 5: Create GoogleSheetConnection with auto-detected columns
    const connection = await GoogleSheetConnection.create({
      facultyId: req.user._id,
      spreadsheetUrl,
      spreadsheetId: metadata.spreadsheetId,
      spreadsheetName: metadata.title || selectedTab,
      selectedSheetId: selectedTabId,
      selectedSheetName: selectedTab,
      studentIdColumn: analysis.studentIdColumn,
      studentNameColumn: analysis.studentNameColumn || '',
      studentEmailColumn: analysis.studentEmailColumn || '',
      requiredColumns: analysis.trackableColumns,
      trackableColumns: analysis.trackableColumns,
      autoDetected: true,
      status: 'ACTIVE',
      syncEnabled: true,
    });

    // Step 6: Immediately run initial synchronization
    const summary = await syncGoogleSheet(connection._id, { force: true });
    const updatedConn = await GoogleSheetConnection.findById(connection._id);

    // Step 7: Send immediate initial reminders to eligible incomplete students
    let reminderSummary = { sent: 0, failed: 0, skipped: 0, completed: 0 };
    if (updatedConn && updatedConn.lastSyncStatus === 'SUCCESS') {
      try {
        const remResult = await sendImmediateSheetReminders(updatedConn._id);
        if (remResult && remResult.summary) {
          reminderSummary = remResult.summary;
        }
      } catch (remErr) {
        console.error('[sheetController /connect] Immediate reminder error:', remErr.message);
      }
    }

    return res.status(201).json({
      success: true,
      message: 'Google Sheet connected and automatically analyzed successfully.',
      connection: updatedConn,
      summary,
      reminderSummary,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change Google Sheet with validation-first transaction order & automatic analysis
// @route   POST /api/sheets/change
// @access  Private/Faculty
exports.changeSheet = async (req, res, next) => {
  try {
    const { newSpreadsheetUrl, sheetName, sheetId, studentIdColumn } = req.body;
    if (!newSpreadsheetUrl) {
      return res.status(400).json({ success: false, message: 'Please provide newSpreadsheetUrl' });
    }

    // Step 1: Validate new URL & verify Google Sheets API access FIRST
    let metadata;
    try {
      metadata = await validateSpreadsheet(newSpreadsheetUrl);
    } catch (valErr) {
      return res.status(400).json({
        success: false,
        message: 'Unable to connect to the new Google Sheet. Your existing sheet is still connected.',
        error: valErr.message,
      });
    }

    let selectedTabObj = sheetName ? metadata.sheets.find(s => s.title === sheetName) : metadata.sheets[0];
    if (!selectedTabObj && metadata.sheets.length > 0) selectedTabObj = metadata.sheets[0];

    const selectedTab = selectedTabObj?.title || 'Sheet1';
    const selectedTabId = selectedTabObj?.sheetId || sheetId || '';

    let headers, headerRowIndex;
    try {
      const result = await fetchSheetHeaders(metadata.spreadsheetId, selectedTab);
      headers = result.headers;
      headerRowIndex = result.headerRowIndex;
    } catch (headErr) {
      return res.status(400).json({
        success: false,
        message: 'Unable to connect to the new Google Sheet. Your existing sheet is still connected.',
        error: headErr.message,
      });
    }

    // Step 2: Automatically analyze new headers
    const analysis = analyzeHeaders(headers, { studentIdColumn });

    // Step 3: Archive old connection
    await GoogleSheetConnection.updateMany(
      { facultyId: req.user._id, status: 'ACTIVE' },
      { $set: { status: 'ARCHIVED', syncEnabled: false } }
    );

    // Step 4: Create new connection with automatically detected columns
    const connection = await GoogleSheetConnection.create({
      facultyId: req.user._id,
      spreadsheetUrl: newSpreadsheetUrl,
      spreadsheetId: metadata.spreadsheetId,
      spreadsheetName: metadata.title || selectedTab,
      selectedSheetId: selectedTabId,
      selectedSheetName: selectedTab,
      studentIdColumn: analysis.studentIdColumn,
      studentNameColumn: analysis.studentNameColumn || '',
      studentEmailColumn: analysis.studentEmailColumn || '',
      requiredColumns: analysis.trackableColumns,
      trackableColumns: analysis.trackableColumns,
      autoDetected: true,
      status: 'ACTIVE',
      syncEnabled: true,
    });

    // Step 5: Immediately run initial synchronization for the new sheet
    const summary = await syncGoogleSheet(connection._id, { force: true });
    const updatedConn = await GoogleSheetConnection.findById(connection._id);

    let reminderSummary = { sent: 0, failed: 0, skipped: 0, completed: 0 };
    if (updatedConn && updatedConn.lastSyncStatus === 'SUCCESS') {
      try {
        const remResult = await sendImmediateSheetReminders(updatedConn._id);
        if (remResult && remResult.summary) {
          reminderSummary = remResult.summary;
        }
      } catch (remErr) {
        console.error('[sheetController /change] Immediate reminder error:', remErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Previous Google Sheet archived successfully and new sheet connected.',
      connection: updatedConn,
      summary,
      reminderSummary,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get tracking overview and student rows for the active sheet
// @route   GET /api/sheets/tracking
// @access  Private/Faculty
exports.getTrackingData = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findOne({
      facultyId: req.user._id,
      status: 'ACTIVE'
    }).sort('-createdAt');

    if (!connection) {
      return res.status(200).json({
        success: true,
        configured: false,
        data: null,
        stats: null,
        students: []
      });
    }

    const trackers = await StudentSheetTracking.find({
      connectionId: connection._id,
      status: { $ne: 'REMOVED_FROM_SOURCE' }
    }).sort({ rowNumber: 1, studentIdentifier: 1 });

    const totalStudents = trackers.length;
    let completed = 0;
    let partial = 0;
    let notStarted = 0;
    let invalid = 0;
    let percentageSum = 0;

    trackers.forEach(t => {
      if (t.status === 'COMPLETE') completed++;
      else if (t.status === 'PARTIAL') partial++;
      else if (t.status === 'INVALID') invalid++;
      else notStarted++;

      percentageSum += (t.completionPercentage || 0);
    });

    const overallCompletion = totalStudents > 0
      ? Math.round(percentageSum / totalStudents)
      : 0;

    // Build per-tracker reminder milestone status
    let sheetReminderMap = {};
    let reminderStats = {};
    try {
      const allDeliveries = await SheetReminderDelivery.find({
        connection: connection._id
      }).select('studentIdentifier milestoneType milestoneKey status lastError sentAt').lean();

      for (const d of allDeliveries) {
        const sid = d.studentIdentifier;
        if (!sheetReminderMap[sid]) sheetReminderMap[sid] = [];
        sheetReminderMap[sid].push(d);
      }

      reminderStats = await getSheetReminderStats(connection._id);
    } catch (_) { }

    const students = trackers.map(t => {
      const milestones = sheetReminderMap[t.studentIdentifier] || [];
      const initialDelivery = milestones.find(
        d => d.milestoneType === 'INITIAL' || d.milestoneKey === 'INITIAL' || d.milestoneKey === 'initial' || d.milestoneKey === 'sheet_initial'
      );
      const deadlineDelivery = milestones.find(
        d => d.milestoneType === 'BEFORE_24H' || d.milestoneType === 'BEFORE_1H' || d.milestoneType === 'sheet_reminder'
      );
      const overdueDelivery = milestones.find(
        d => d.milestoneType === 'OVERDUE_24H' || d.milestoneType === 'sheet_overdue'
      );

      let reminderMilestoneStatus = 'none';
      if (overdueDelivery && overdueDelivery.status === 'sent') reminderMilestoneStatus = 'Overdue reminder sent';
      else if (deadlineDelivery && deadlineDelivery.status === 'sent') reminderMilestoneStatus = 'Deadline reminder sent';
      else if (initialDelivery) {
        if (initialDelivery.status === 'sent') reminderMilestoneStatus = 'Initial reminder sent';
        else if (initialDelivery.status === 'pending' || initialDelivery.status === 'sending') reminderMilestoneStatus = 'Initial reminder pending';
        else if (initialDelivery.status === 'failed') reminderMilestoneStatus = 'Failed';
        else if (initialDelivery.status === 'skipped') reminderMilestoneStatus = `Skipped: ${initialDelivery.lastError || 'unknown reason'}`;
      }

      return { ...t.toObject ? t.toObject() : t, reminderMilestoneStatus };
    });

    res.status(200).json({
      success: true,
      configured: true,
      connection,
      stats: {
        totalStudents,
        completed,
        partial,
        notStarted,
        invalid,
        overallCompletion,
        lastSyncedAt: connection.lastSuccessfulSyncAt || connection.lastSyncedAt,
        lastSyncStatus: connection.lastSyncStatus,
        lastSyncError: connection.lastSyncError,
        trackableFields: connection.trackableColumns || connection.requiredColumns || []
      },
      reminderStats,
      students
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get detailed student information including completed/missing fields
// @route   GET /api/sheets/students/:id
// @access  Private/Faculty
exports.getStudentDetail = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findOne({
      facultyId: req.user._id,
      status: 'ACTIVE'
    });

    if (!connection) {
      return res.status(404).json({ success: false, message: 'No active Google Sheet connection.' });
    }

    const tracker = await StudentSheetTracking.findOne({
      connectionId: connection._id,
      $or: [
        { _id: mongoose.isValidObjectId(req.params.id) ? req.params.id : null },
        { studentIdentifier: req.params.id }
      ]
    });

    if (!tracker) {
      return res.status(404).json({ success: false, message: 'Student tracking record not found.' });
    }

    const completedDetails = (tracker.completedFields || []).map(field => ({
      field,
      value: tracker.fieldValues && tracker.fieldValues[field] !== undefined
        ? tracker.fieldValues[field]
        : 'Completed'
    }));

    res.status(200).json({
      success: true,
      data: {
        _id: tracker._id,
        studentIdentifier: tracker.studentIdentifier,
        studentName: tracker.studentName || 'Student',
        studentEmail: tracker.studentEmail || '',
        completionPercentage: tracker.completionPercentage,
        status: tracker.status,
        completedFields: completedDetails,
        missingFields: tracker.missingFields || [],
        fieldValues: tracker.fieldValues || {},
        rawRowData: tracker.rawRowData || [],
        sourceRowNumber: tracker.sourceRowNumber,
        lastSyncedAt: tracker.lastSyncedAt,
        lastReminderSentAt: tracker.lastReminderSentAt,
        reminderCount: tracker.reminderCount,
        eligibleForReminder: ['PARTIAL', 'NOT_STARTED'].includes(tracker.status) &&
          tracker.missingFields.length > 0 &&
          Boolean(tracker.studentEmail) &&
          connection.status === 'ACTIVE'
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get field-level analytics for active sheet
// @route   GET /api/sheets/field-analysis
// @access  Private/Faculty
exports.getFieldAnalysis = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findOne({
      facultyId: req.user._id,
      status: 'ACTIVE'
    });

    if (!connection) {
      return res.status(200).json({ success: true, fields: [], mostMissing: [], totalStudents: 0 });
    }

    const trackers = await StudentSheetTracking.find({
      connectionId: connection._id,
      status: { $ne: 'REMOVED_FROM_SOURCE' }
    }).lean();

    const trackableFields = connection.trackableColumns && connection.trackableColumns.length > 0
      ? connection.trackableColumns
      : connection.requiredColumns || [];

    const fieldMap = {};
    trackableFields.forEach(f => {
      fieldMap[f] = { field: f, total: 0, completed: 0, missing: 0, missingStudents: [] };
    });

    trackers.forEach(s => {
      trackableFields.forEach(f => {
        fieldMap[f].total++;
        if (s.completedFields && s.completedFields.includes(f)) {
          fieldMap[f].completed++;
        } else {
          fieldMap[f].missing++;
          fieldMap[f].missingStudents.push({
            id: s.studentIdentifier,
            name: s.studentName || 'Student',
            email: s.studentEmail || ''
          });
        }
      });
    });

    const fieldStats = Object.values(fieldMap).map(item => ({
      ...item,
      completionPercentage: item.total > 0 ? Math.round((item.completed / item.total) * 100) : 0
    }));

    // Most missing fields sorted by missing count descending
    const mostMissing = [...fieldStats]
      .filter(f => f.missing > 0)
      .sort((a, b) => b.missing - a.missing);

    // Field completion sorted by percentage ascending (most incomplete first)
    const fieldCompletion = [...fieldStats]
      .sort((a, b) => a.completionPercentage - b.completionPercentage);

    res.status(200).json({
      success: true,
      fields: fieldCompletion,
      mostMissing,
      totalStudents: trackers.length,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Optional advanced settings override
// @route   PATCH /api/sheets/advanced-settings
// @access  Private/Faculty
exports.updateAdvancedSettings = async (req, res, next) => {
  try {
    const { studentIdColumn, studentNameColumn, studentEmailColumn, excludedColumns, deadlineAt } = req.body;
    const connection = await GoogleSheetConnection.findOne({
      facultyId: req.user._id,
      status: 'ACTIVE'
    });

    if (!connection) {
      return res.status(404).json({ success: false, message: 'No active Google Sheet connection.' });
    }

    if (studentIdColumn) connection.studentIdColumn = studentIdColumn;
    if (studentNameColumn !== undefined) connection.studentNameColumn = studentNameColumn;
    if (studentEmailColumn !== undefined) connection.studentEmailColumn = studentEmailColumn;
    if (excludedColumns !== undefined) connection.excludedColumns = excludedColumns;
    if (deadlineAt !== undefined) connection.deadlineAt = deadlineAt;

    // Re-detect trackable fields based on updated exclusions
    const { headers } = await fetchSheetHeaders(connection.spreadsheetId, connection.selectedSheetName);
    const analysis = analyzeHeaders(headers, {
      studentIdColumn: connection.studentIdColumn,
      studentNameColumn: connection.studentNameColumn,
      studentEmailColumn: connection.studentEmailColumn,
      excludedColumns: connection.excludedColumns
    });

    connection.trackableColumns = analysis.trackableColumns;
    connection.requiredColumns = analysis.trackableColumns;
    await connection.save();

    // Trigger re-sync with updated settings
    const summary = await syncGoogleSheet(connection._id, { force: true });
    const updated = await GoogleSheetConnection.findById(connection._id);

    res.status(200).json({
      success: true,
      message: 'Advanced settings updated and sheet re-analyzed.',
      connection: updated,
      summary
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Disconnect active Google Sheet without connecting another sheet
// @route   POST /api/sheets/disconnect
// @access  Private/Faculty
exports.disconnectSheet = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findOne({
      facultyId: req.user._id,
      status: 'ACTIVE',
    });

    if (!connection) {
      return res.status(200).json({
        success: true,
        message: 'No active Google Sheet connection found.',
      });
    }

    // Archive active connection and disable automatic sync/reminders
    connection.status = 'ARCHIVED';
    connection.syncEnabled = false;
    await connection.save();

    return res.status(200).json({
      success: true,
      message: 'Google Sheet disconnected and previous tracking history archived.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Save Sheet Integration configuration
// @route   POST /api/sheets/save
// @access  Private/Faculty
exports.saveSheetConfig = async (req, res, next) => {
  try {
    const {
      spreadsheetUrl,
      spreadsheetId,
      sheetName,
      spreadsheetName,
      selectedSheetId,
      studentIdentifierColumn,
      studentIdColumn,
      studentNameColumn,
      studentEmailColumn,
      requiredColumns,
      syncEnabled
    } = req.body;

    const idCol = studentIdColumn || studentIdentifierColumn;

    if (!spreadsheetId || !idCol) {
      return res.status(400).json({ success: false, message: 'Invalid Google Sheets setup. Spreadsheet ID and Student ID Column are required.' });
    }

    const selectedName = sheetName || 'Sheet1';

    // ARCHIVE any existing ACTIVE connection for this faculty member
    await GoogleSheetConnection.updateMany(
      { facultyId: req.user._id, status: 'ACTIVE' },
      { $set: { status: 'ARCHIVED', syncEnabled: false } }
    );

    // Create new GoogleSheetConnection with ACTIVE status
    const connection = await GoogleSheetConnection.create({
      facultyId: req.user._id,
      spreadsheetUrl: spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
      spreadsheetId,
      spreadsheetName: spreadsheetName || selectedName,
      selectedSheetId: selectedSheetId || '',
      selectedSheetName: selectedName,
      studentIdColumn: idCol,
      studentNameColumn: studentNameColumn || '',
      studentEmailColumn: studentEmailColumn || '',
      requiredColumns: requiredColumns || [],
      syncEnabled: syncEnabled !== undefined ? Boolean(syncEnabled) : true,
      status: 'ACTIVE',
    });

    res.status(201).json({
      success: true,
      data: connection
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all sheet connections for the logged in faculty
// @route   GET /api/sheets
// @access  Private/Faculty
exports.getConnections = async (req, res, next) => {
  try {
    const connections = await GoogleSheetConnection.find({ facultyId: req.user._id }).sort('-createdAt');
    res.status(200).json({
      success: true,
      data: connections,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Google Sheet tracking summary for faculty dashboard card
// @route   GET /api/sheets/summary
// @access  Private/Faculty
exports.getSummary = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findOne({
      facultyId: req.user._id,
      status: 'ACTIVE'
    }).sort('-createdAt');

    if (!connection) {
      return res.status(200).json({
        success: true,
        configured: false,
        data: null
      });
    }

    const trackers = await StudentSheetTracking.find({ connectionId: connection._id }).lean();

    let total = trackers.length;
    let completed = 0;
    let incomplete = 0;
    let invalid = 0;

    trackers.forEach(t => {
      if (t.status === 'COMPLETE') completed++;
      else if (t.status === 'INVALID') invalid++;
      else incomplete++;
    });

    const validTotal = total - invalid;
    const completion = validTotal > 0 ? Math.round((completed / validTotal) * 100) : 0;

    let reminderStats = {};
    try {
      reminderStats = await getSheetReminderStats(connection._id);
    } catch (_) { }

    return res.status(200).json({
      success: true,
      configured: true,
      data: {
        connectionId: connection._id,
        spreadsheetName: connection.spreadsheetName || 'Student Information',
        selectedSheetName: connection.selectedSheetName || 'Student Data',
        students: total,
        completed,
        incomplete,
        completion,
        lastSyncedAt: connection.lastSuccessfulSyncAt || connection.lastSyncedAt || null,
        lastSyncStatus: connection.lastSyncStatus || 'PENDING',
        lastSyncError: connection.lastSyncError || '',
        syncEnabled: connection.syncEnabled,
        status: connection.status,
        reminderStats
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single connection details
// @route   GET /api/sheets/:id
// @access  Private/Faculty
exports.getConnectionById = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findById(req.params.id);
    if (!connection) {
      return res.status(404).json({ success: false, message: 'Google Sheet connection not found' });
    }
    if (connection.facultyId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to access this connection' });
    }

    res.status(200).json({
      success: true,
      data: connection
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get tracking data for a specific integration
// @route   GET /api/sheets/:id/trackers
// @access  Private/Faculty
exports.getConnectionTrackers = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findById(req.params.id);
    if (connection) {
      if (connection.facultyId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to access this connection' });
      }

      const trackers = await StudentSheetTracking.find({ connectionId: connection._id })
        .sort({ rowNumber: 1, studentIdentifier: 1 });

      return res.status(200).json({
        success: true,
        connection,
        data: trackers,
      });
    }

    return res.status(404).json({ success: false, message: 'Integration not found' });
  } catch (error) {
    next(error);
  }
};

// @desc    Manually sync active sheet for logged in faculty
// @route   POST /api/sheets/sync
// @access  Private/Faculty
exports.syncActiveSheetHandler = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findOne({
      facultyId: req.user._id,
      status: 'ACTIVE'
    });

    if (!connection) {
      return res.status(404).json({ success: false, message: 'No active Google Sheet connection to synchronize.' });
    }

    try {
      const summary = await syncGoogleSheet(connection._id, { force: true });
      const updatedConn = await GoogleSheetConnection.findById(connection._id);

      return res.status(200).json({
        success: true,
        message: 'Sync completed successfully',
        data: summary,
        connection: updatedConn
      });
    } catch (syncErr) {
      const updatedConn = await GoogleSheetConnection.findById(connection._id);
      return res.status(200).json({
        success: false,
        syncFailed: true,
        message: 'Sync failed — showing last successfully synchronized data.',
        error: syncErr.message,
        connection: updatedConn
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Manually sync a sheet connection / integration
// @route   POST /api/sheets/:id/sync
// @access  Private/Faculty
exports.syncConnectionById = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findById(req.params.id);
    if (connection) {
      if (connection.facultyId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to sync this spreadsheet' });
      }

      if (connection.status && connection.status !== 'ACTIVE') {
        return res.status(400).json({
          success: false,
          message: 'Cannot synchronize an archived or disconnected sheet.'
        });
      }

      try {
        const summary = await syncGoogleSheet(connection._id, { force: true });
        const updatedConn = await GoogleSheetConnection.findById(connection._id);

        return res.status(200).json({
          success: true,
          message: 'Sync completed successfully',
          data: summary,
          connection: updatedConn
        });
      } catch (syncErr) {
        const updatedConn = await GoogleSheetConnection.findById(connection._id);
        return res.status(200).json({
          success: false,
          syncFailed: true,
          message: 'Sync failed — showing last successfully synchronized data.',
          error: syncErr.message,
          connection: updatedConn
        });
      }
    }

    return res.status(404).json({ success: false, message: 'Connection not found' });
  } catch (error) {
    next(error);
  }
};

// @desc    Manually send reminder to a single student
// @route   POST /api/sheets/:id/reminders/manual/:identifier
// @access  Private/Faculty
exports.sendIndividualManualReminder = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findById(req.params.id);
    if (!connection) {
      return res.status(404).json({ success: false, message: 'Connection not found' });
    }
    if (connection.facultyId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to send reminders for this connection' });
    }

    if (connection.status && connection.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'Cannot send reminders for an archived or disconnected sheet.'
      });
    }

    const decodedId = decodeURIComponent(req.params.identifier);
    const tracker = await StudentSheetTracking.findOne({
      connectionId: connection._id,
      $or: [
        { studentIdentifier: decodedId },
        { _id: mongoose.isValidObjectId(decodedId) ? decodedId : null }
      ]
    });

    if (!tracker) {
      return res.status(404).json({ success: false, message: 'Student record not found in this connection' });
    }

    const isComplete = tracker.status === 'COMPLETE' ||
      (tracker.completionPercentage === 100 && (!tracker.missingFields || tracker.missingFields.length === 0));
    if (isComplete) {
      return res.status(400).json({ success: false, message: 'Student is not eligible for a reminder.' });
    }

    const resolved = await resolveStudentReminderEmail(tracker);
    if (!resolved.email) {
      return res.status(400).json({
        success: false,
        code: "STUDENT_EMAIL_UNAVAILABLE",
        message: "Reminder cannot be sent because no valid student email address is available."
      });
    }

    // Cooldown check: 1 hour
    if (tracker.lastReminderSentAt && (Date.now() - tracker.lastReminderSentAt.getTime() < 3600000)) {
      return res.status(429).json({ success: false, message: 'A reminder was sent recently. Please wait an hour.' });
    }

    const missingList = tracker.missingFields.map(f => `- ${f}`).join('\n');
    const studentName = tracker.studentName || 'Student';
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <p>Hello ${escapeHtml(studentName)},</p>
        <p>Your student information in the Google Sheet is incomplete.</p>
        <p><strong>Current completion:</strong><br/>${tracker.completionPercentage}%</p>
        <p><strong>Missing information:</strong><br/>
          ${escapeHtml(missingList)}
        </p>
        <p>Please complete the missing information in the Google Sheet:</p>
        <p>
          <a href="${escapeAttr(connection.spreadsheetUrl)}" style="display: inline-block; padding: 10px 15px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">
            Open Google Sheet
          </a>
        </p>
        <p>Thank you,<br/>SUBMIVANTA Notifications</p>
      </div>
    `;

    const maskedEmail = resolved.email.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + '*'.repeat(b.length) + c);
    console.log(`Student reminder attempt\nRecipient: ${maskedEmail}\nSource: ${resolved.source}`);

    const result = await emailService.sendEmail({
      to: resolved.email,
      subject: `Action Required: Complete Your Student Information in ${connection.spreadsheetName || 'Google Sheet'}`,
      html: emailHtml
    });

    if (result.success) {
      tracker.lastReminderSentAt = new Date();
      tracker.reminderCount = (tracker.reminderCount || 0) + 1;
      await tracker.save();

      await SheetReminderDelivery.create({
        connection: connection._id,
        studentIdentifier: tracker.studentIdentifier,
        studentEmail: resolved.email,
        recipientSource: resolved.source,
        milestoneType: 'sheet_reminder',
        milestoneKey: `m_${Date.now().toString().slice(-8)}`,
        scheduledFor: new Date(),
        status: 'sent',
        attempts: 1,
        sentAt: new Date(),
        providerMsgId: result.messageId
      });

      console.log(`Status: SUCCESS\nReason: Delivered to SMTP provider`);
      return res.status(200).json({ success: true, message: 'Reminder sent successfully', recipient: maskedEmail });
    } else {
      let errorMsg = result.error;
      if (errorMsg === 'Email service not configured') {
        errorMsg = 'Email service is not configured. Configure EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE, EMAIL_USER, EMAIL_PASS and EMAIL_FROM.';
      }
      console.log(`Status: FAILED\nReason: ${errorMsg}`);
      return res.status(400).json({ success: false, message: 'Reminder could not be sent', error: errorMsg });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Manually send reminders to ALL eligible students
// @route   POST /api/sheets/:id/reminders/manual
// @access  Private/Faculty
exports.sendBulkManualReminders = async (req, res, next) => {
  try {
    const connection = await GoogleSheetConnection.findById(req.params.id);
    if (!connection) {
      return res.status(404).json({ success: false, message: 'Connection not found' });
    }
    if (connection.facultyId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to send reminders for this connection' });
    }

    if (connection.status && connection.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'Cannot send reminders for an archived or disconnected sheet.'
      });
    }

    const trackers = await StudentSheetTracking.find({
      connectionId: connection._id,
      status: { $ne: 'REMOVED_FROM_SOURCE' }
    });

    const summary = {
      total: trackers.length,
      sent: 0,
      failed: 0,
      skipped: 0,
      completed: 0,
      missingEmails: 0,
      details: []
    };

    const now = Date.now();

    for (const tracker of trackers) {
      const isComplete = tracker.status === 'COMPLETE' ||
        (tracker.completionPercentage === 100 && (!tracker.missingFields || tracker.missingFields.length === 0));

      if (isComplete) {
        summary.completed++;
        continue;
      }

      if (tracker.status === 'INVALID') {
        summary.skipped++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'skipped',
          reason: 'TRACKER_STATUS_INVALID'
        });
        continue;
      }

      // Cooldown check: 1 hour
      if (tracker.lastReminderSentAt && (now - tracker.lastReminderSentAt.getTime() < 3600000)) {
        summary.skipped++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'skipped',
          reason: 'COOLDOWN_ACTIVE'
        });
        continue;
      }

      const resolved = await resolveStudentReminderEmail(tracker);
      if (!resolved.email) {
        summary.skipped++;
        summary.missingEmails++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'skipped',
          reason: 'EMAIL_UNAVAILABLE'
        });
        continue;
      }

      const missingList = tracker.missingFields.map(f => `- ${f}`).join('\n');
      const studentName = tracker.studentName || 'Student';
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
          <p>Hello ${escapeHtml(studentName)},</p>
          <p>Your student information in the Google Sheet is incomplete.</p>
          <p><strong>Current completion:</strong><br/>${tracker.completionPercentage}%</p>
          <p><strong>Missing information:</strong><br/>
            ${escapeHtml(missingList)}
          </p>
          <p>Please complete the missing information in the Google Sheet:</p>
          <p>
            <a href="${escapeAttr(connection.spreadsheetUrl)}" style="display: inline-block; padding: 10px 15px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">
              Open Google Sheet
            </a>
          </p>
          <p>Thank you,<br/>SUBMIVANTA Notifications</p>
        </div>
      `;

      try {
        const maskedEmail = resolved.email.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + '*'.repeat(b.length) + c);
        console.log(`Student reminder attempt\nRecipient: ${maskedEmail}\nSource: ${resolved.source}`);

        const result = await emailService.sendEmail({
          to: resolved.email,
          subject: `Action Required: Complete Your Student Information in ${connection.spreadsheetName || 'Google Sheet'}`,
          html: emailHtml
        });

        if (result.success) {
          tracker.lastReminderSentAt = new Date();
          tracker.reminderCount = (tracker.reminderCount || 0) + 1;
          await tracker.save();

          await SheetReminderDelivery.create({
            connection: connection._id,
            studentIdentifier: tracker.studentIdentifier,
            studentEmail: resolved.email,
            recipientSource: resolved.source,
            milestoneType: 'sheet_reminder',
            milestoneKey: `m_${Date.now().toString().slice(-8)}_${tracker.studentIdentifier}`,
            scheduledFor: new Date(),
            status: 'sent',
            attempts: 1,
            sentAt: new Date(),
            providerMsgId: result.messageId
          });
          summary.sent++;
          summary.details.push({
            studentIdentifier: tracker.studentIdentifier,
            name: tracker.studentName || 'Student',
            status: 'sent',
            recipient: maskedEmail
          });
          console.log(`Status: SUCCESS\nReason: Delivered to SMTP provider`);
        } else {
          let errorMsg = result.error;
          if (errorMsg === 'Email service not configured') {
            errorMsg = 'Email service is not configured. Configure EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE, EMAIL_USER, EMAIL_PASS and EMAIL_FROM.';
          }
          console.log(`Status: FAILED\nReason: ${errorMsg}`);
          summary.failed++;
          summary.details.push({
            studentIdentifier: tracker.studentIdentifier,
            name: tracker.studentName || 'Student',
            status: 'failed',
            error: errorMsg
          });
        }
      } catch (err) {
        console.error(`Status: FAILED\nReason: ${err.message}`);
        summary.failed++;
        summary.details.push({
          studentIdentifier: tracker.studentIdentifier,
          name: tracker.studentName || 'Student',
          status: 'failed',
          error: err.message
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: `Reminders processed: ${summary.sent} sent, ${summary.failed} failed, ${summary.skipped} skipped (${summary.missingEmails} missing email).`,
      summary
    });
  } catch (error) {
    next(error);
  }
};
