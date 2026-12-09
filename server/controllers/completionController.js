const AssignmentRaw = require('../models/Assignment.js');
const Assignment = AssignmentRaw.default || AssignmentRaw;
const FormRaw = require('../models/Form.js');
const Form = FormRaw.default || FormRaw;
const User = require('../models/User');
const StudentRoster = require('../models/StudentRoster');
const ManualReminderLogRaw = require('../models/ManualReminderLog.js');
const ManualReminderLog = ManualReminderLogRaw.default || ManualReminderLogRaw;
const ReminderDelivery = require('../models/ReminderDelivery');
const createNotification = require('../utils/createNotification');
const emailService = require('../services/emailService');
const { getFormReminderStats } = require('../services/immediateReminderService');
const exceljs = require('exceljs');


const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const STUDENT_DASHBOARD = `${CLIENT_URL}/student`;
const MANUAL_REMINDER_COOLDOWN_HOURS = Number(process.env.MANUAL_REMINDER_COOLDOWN_HOURS) || 6;

// @desc    Get completion stats and pending students for a form
// @route   GET /api/assignments/form/:formId/completion
// @access  Private (Faculty/Admin)
exports.getFormCompletion = async (req, res) => {
  try {
    const { formId } = req.params;
    const { department, year, section, status, search, page = 1, limit = 50 } = req.query;

    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });

    if (req.user.role === 'faculty' && form.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    // Base query for assignments of this form
    const match = { form: form._id };

    // 1. Get overall totals and class breakdown
    const aggResult = await Assignment.aggregate([
      { $match: match },
      {
        $lookup: {
          from: 'users',
          localField: 'student',
          foreignField: '_id',
          as: 'studentDoc'
        }
      },
      { $unwind: '$studentDoc' },
      {
        $group: {
          _id: {
            department: '$studentDoc.department',
            year: '$studentDoc.year',
            section: '$studentDoc.section'
          },
          total: { $sum: 1 },
          notStarted: { $sum: { $cond: [{ $eq: ['$status', 'Not Started'] }, 1, 0] } },
          correctionRequired: { $sum: { $cond: [{ $eq: ['$status', 'Correction Required'] }, 1, 0] } },
          submitted: { $sum: { $cond: [{ $eq: ['$status', 'Submitted'] }, 1, 0] } },
          resubmitted: { $sum: { $cond: [{ $eq: ['$status', 'Resubmitted'] }, 1, 0] } },
          verified: { $sum: { $cond: [{ $eq: ['$status', 'Verified'] }, 1, 0] } },
          overdue: { 
            $sum: { 
              $cond: [
                { $and: [
                  { $in: ['$status', ['Not Started', 'Correction Required']] },
                  { $lt: ['$dueDate', new Date()] }
                ]}, 1, 0
              ] 
            } 
          }
        }
      }
    ]);

    let totals = {
      assigned: 0, notStarted: 0, correctionRequired: 0, 
      submitted: 0, resubmitted: 0, verified: 0, overdue: 0
    };

    const byClass = aggResult.map(group => {
      const cls = group._id;
      const t = {
        total: group.total,
        notStarted: group.notStarted,
        correctionRequired: group.correctionRequired,
        submitted: group.submitted,
        resubmitted: group.resubmitted,
        verified: group.verified,
        overdue: group.overdue
      };
      
      totals.assigned += t.total;
      totals.notStarted += t.notStarted;
      totals.correctionRequired += t.correctionRequired;
      totals.submitted += t.submitted;
      totals.resubmitted += t.resubmitted;
      totals.verified += t.verified;
      totals.overdue += t.overdue;

      const completed = t.submitted + t.resubmitted + t.verified;
      const pending = t.notStarted + t.correctionRequired;
      
      return {
        department: cls.department || 'Unclassified',
        year: cls.year || '',
        section: cls.section || '',
        total: t.total,
        completed,
        pending,
        percent: t.total > 0 ? Math.round((completed / t.total) * 100) : 0
      };
    });

    const awaitingReview = totals.submitted + totals.resubmitted;
    const completedTotal = awaitingReview + totals.verified;
    totals.completionPercent = totals.assigned > 0 ? Math.round((completedTotal / totals.assigned) * 100) : 0;
    totals.verifiedPercent = totals.assigned > 0 ? Math.round((totals.verified / totals.assigned) * 100) : 0;

    // 2. Fetch pending students list (paginated)
    const pendingQuery = { form: form._id, status: { $in: ['Not Started', 'Correction Required'] } };
    
    // Manual status override if requested
    if (status) pendingQuery.status = status;

    let studentFilter = {};
    if (department) studentFilter.department = department;
    if (year) studentFilter.year = Number(year);
    if (section) studentFilter.section = section;
    if (search) {
      studentFilter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    // Find students matching filter
    const matchingStudents = await User.find(studentFilter).select('_id');
    const matchingStudentIds = matchingStudents.map(s => s._id);

    // If any filter is applied, restrict assignment search to those students
    if (Object.keys(studentFilter).length > 0) {
      pendingQuery.student = { $in: matchingStudentIds };
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const pendingAssignments = await Assignment.find(pendingQuery)
      .populate('student', 'name email studentId phone department year section')
      .skip(skip)
      .limit(limitNum)
      .lean();

    // Fetch last reminder log per pending student to show when they were last reminded
    const assignmentIds = pendingAssignments.map(a => a._id);
    const lastLogs = await ManualReminderLog.aggregate([
      { $match: { assignment: { $in: assignmentIds }, status: 'sent' } },
      { $sort: { sentAt: -1 } },
      {
        $group: {
          _id: '$assignment',
          lastReminderAt: { $first: '$sentAt' },
          count: { $sum: 1 }
        }
      }
    ]);

    const logMap = {};
    lastLogs.forEach(l => { logMap[l._id.toString()] = l; });

    // 3a. Fetch ReminderDelivery records for per-student milestone status
    let reminderDeliveryMap = {};
    try {
      const deliveries = await ReminderDelivery.find({
        assignment: { $in: assignmentIds }
      }).select('assignment milestoneType milestoneKey status sentAt lastError').lean();

      for (const d of deliveries) {
        const aid = d.assignment.toString();
        if (!reminderDeliveryMap[aid]) reminderDeliveryMap[aid] = [];
        reminderDeliveryMap[aid].push(d);
      }
    } catch (_) {}

    const pendingStudents = pendingAssignments.map(a => {
      const isOverdue = a.dueDate && new Date(a.dueDate) < new Date();
      let daysPending = 0;
      if (a.dueDate) {
        const diffMs = new Date() - new Date(a.dueDate);
        daysPending = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      } else {
        const diffMs = new Date() - new Date(a.createdAt);
        daysPending = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      }

      const log = logMap[a._id.toString()];
      const milestones = reminderDeliveryMap[a._id.toString()] || [];

      // Determine reminder milestone status for faculty dashboard display
      const initialDelivery = milestones.find(
        d => d.milestoneType === 'INITIAL' || d.milestoneKey === 'INITIAL' || d.milestoneKey === 'initial'
      );
      const deadlineDelivery = milestones.find(
        d => d.milestoneType === 'BEFORE_24H' || d.milestoneType === 'BEFORE_1H' || d.milestoneType === 'deadline_reminder'
      );
      const overdueDelivery = milestones.find(
        d => d.milestoneType === 'OVERDUE_24H' || d.milestoneType === 'overdue'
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

      return {
        assignmentId: a._id,
        studentId: a.student._id,
        name: a.student.name,
        registerNumber: a.student.studentId,
        email: a.student.email,
        phone: a.student.phone,
        className: `${a.student.department || ''} ${a.student.year || ''}-${a.student.section || ''}`.trim(),
        status: a.status,
        dueDate: a.dueDate,
        daysPending,
        isOverdue,
        lastReminderAt: log ? log.lastReminderAt : null,
        reminderCount: log ? log.count : 0,
        remindersEnabled: a.remindersEnabled,
        reminderMilestoneStatus
      };
    });

    // 3. Not registered students (only if class filters applied)
    let notRegistered = [];
    if (department || year || section) {
      const rosterFilter = { linkedUser: null };
      if (department) rosterFilter.department = department;
      if (year) rosterFilter.year = Number(year);
      if (section) rosterFilter.section = section;
      notRegistered = await StudentRoster.find(rosterFilter).lean();
    }

    // 4. Aggregate reminder stats for this form
    let reminderStats = {};
    try {
      reminderStats = await getFormReminderStats(form._id);
    } catch (_) {}

    res.status(200).json({
      success: true,
      data: {
        form: { id: form._id, title: form.title, dueDate: null /* from assignments usually */ },
        totals,
        byClass,
        pendingStudents,
        notRegistered,
        reminderStats
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch completion data', error: error.message });
  }
};

// @desc    Remind pending students
// @route   POST /api/assignments/form/:formId/remind-pending
// @access  Private (Faculty)
exports.remindPending = async (req, res) => {
  try {
    const { formId } = req.params;
    const { assignmentIds, message = '', channels = ['in_app', 'email'] } = req.body;

    const form = await Form.findById(formId);
    if (!form || form.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized or form not found' });
    }

    let query = { form: form._id, status: { $in: ['Not Started', 'Correction Required'] } };
    if (assignmentIds && Array.isArray(assignmentIds) && assignmentIds.length > 0) {
      query._id = { $in: assignmentIds };
    }

    let assignmentModel = Assignment;
    let manualReminderLogModel = ManualReminderLog;
    let channelsService = null;

    try {
      const aMod = await import('../models/Assignment.js');
      if (aMod.default?.find) assignmentModel = aMod.default;
    } catch (_) {}

    try {
      const lMod = await import('../models/ManualReminderLog.js');
      if (lMod.default?.findOne) manualReminderLogModel = lMod.default;
    } catch (_) {}

    try {
      const cMod = await import('../services/channels');
      if (cMod.sendViaChannels || cMod.default?.sendViaChannels) {
        channelsService = cMod.sendViaChannels ? cMod : cMod.default;
      }
    } catch (_) {}

    const assignments = await assignmentModel.find(query).populate('student', 'name email phone notificationPrefs consent');

    if (assignments.length === 0) {
      return res.status(404).json({ success: false, message: 'No pending assignments found' });
    }

    const result = {
      requested: assignments.length,
      sent: 0,
      skippedCooldown: 0,
      skippedDisabled: 0,
      failed: 0,
      details: []
    };

    const cooldownThreshold = new Date(Date.now() - MANUAL_REMINDER_COOLDOWN_HOURS * 60 * 60 * 1000);
    const sanitizedMsg = message.replace(/<[^>]*>?/gm, '').trim() || `Your assignment '${form.title}' is still pending. Please complete it before the deadline.`;

    // Process in batches if large, but we assume node handles async properly
    const promises = assignments.map(async (assignment) => {
      if (!assignment.remindersEnabled) {
        result.skippedDisabled++;
        result.details.push({ student: assignment.student.name, reason: 'Reminders disabled for this assignment' });
        return;
      }

      const recentLog = await manualReminderLogModel.findOne({
        assignment: assignment._id,
        status: 'sent',
        sentAt: { $gte: cooldownThreshold }
      });

      if (recentLog) {
        result.skippedCooldown++;
        result.details.push({ student: assignment.student.name, reason: 'Cooldown active' });
        return;
      }

      let channelOutcomes = {};
      let overallStatus = 'sent';
      let errorMsg = '';

      try {
        const channelsModule = channelsService || require('../services/channels');
        const sendViaChannels = channelsModule.sendViaChannels || channelsModule.default?.sendViaChannels || (typeof channelsModule.default === 'function' ? channelsModule.default : null) || channelsModule;
        
        const params = {
          formTitle: form.title,
          studentName: assignment.student.name,
          facultyName: req.user.name,
          dueDate: assignment.dueDate || null,
          dashboardUrl: STUDENT_DASHBOARD,
          message: sanitizedMsg
        };

        const channelResults = await sendViaChannels({
          channels,
          recipient: assignment.student,
          templateKey: 'manual',
          params,
          settings: {}
        });

        const successCount = channelResults.filter(r => r.status === 'sent').length;
        const failedCount = channelResults.filter(r => r.status === 'failed').length;
        
        if (successCount === 0 && failedCount === 0) {
           overallStatus = 'skipped';
        } else if (successCount > 0 && failedCount > 0) {
           overallStatus = 'partial';
        } else if (successCount === 0 && failedCount > 0) {
           overallStatus = 'failed';
        }

        if (overallStatus === 'failed' || overallStatus === 'partial') {
          errorMsg = channelResults.filter(r => r.status === 'failed').map(r => `${r.channel}: ${r.error}`).join(', ');
        }

        channelResults.forEach(r => {
          channelOutcomes[r.channel] = {
             attempted: true,
             status: r.status,
             error: r.error || r.skipReason || undefined
          };
        });
      } catch (err) {
        overallStatus = 'failed';
        errorMsg = err.message;
      }

      await manualReminderLogModel.create({
        form: form._id,
        assignment: assignment._id,
        student: assignment.student._id,
        sentBy: req.user.id,
        channels,
        message: sanitizedMsg,
        status: overallStatus,
        error: errorMsg || undefined,
        channelOutcomes
      });

      if (overallStatus === 'failed') {
        result.failed++;
        result.details.push({ student: assignment.student.name, reason: 'Failed to send: ' + errorMsg, channelOutcomes });
      } else {
        result.sent++;
        result.details.push({ student: assignment.student.name, channelOutcomes });
      }
    });

    await Promise.all(promises);

    res.status(200).json({ success: true, results: result });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Reminder dispatch failed', error: error.message });
  }
};

// @desc    Export pending list
// @route   GET /api/assignments/form/:formId/pending/export
// @access  Private (Faculty/Admin)
exports.exportPending = async (req, res) => {
  try {
    const { formId } = req.params;
    const form = await Form.findById(formId);
    if (!form || (req.user.role === 'faculty' && form.createdBy.toString() !== req.user.id)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const assignments = await Assignment.find({ form: formId, status: { $in: ['Not Started', 'Correction Required'] } })
      .populate('student', 'name email studentId phone department year section')
      .lean();

    const workbook = new exceljs.Workbook();
    const worksheet = workbook.addWorksheet('Pending Students');

    worksheet.columns = [
      { header: 'Register No', key: 'regNo', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Class', key: 'className', width: 15 },
      { header: 'Email', key: 'email', width: 25 },
      { header: 'Phone', key: 'phone', width: 15 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Days Pending', key: 'daysPending', width: 15 }
    ];

    assignments.forEach(a => {
      const s = a.student;
      let daysPending = 0;
      if (a.dueDate) {
        daysPending = Math.max(0, Math.floor((new Date() - new Date(a.dueDate)) / (1000 * 60 * 60 * 24)));
      } else {
        daysPending = Math.floor((new Date() - new Date(a.createdAt)) / (1000 * 60 * 60 * 24));
      }

      worksheet.addRow({
        regNo: s.studentId || '',
        name: s.name,
        className: `${s.department || ''} ${s.year || ''}-${s.section || ''}`.trim(),
        email: s.email,
        phone: s.phone || '',
        status: a.status,
        daysPending
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Pending_Students_${formId}.xlsx"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    res.status(500).json({ success: false, message: 'Export failed' });
  }
};
