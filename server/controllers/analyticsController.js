const Form = require('../models/Form');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');

// @desc    Faculty — Analytics for ONE form
// @route   GET /api/analytics/faculty/:formId
// @access  Private/Faculty
exports.getFacultyFormAnalytics = async (req, res) => {
  try {
    const { formId } = req.params;

    // Verify form ownership
    const form = await Form.findById(formId);
    if (!form) return res.status(404).json({ success: false, message: 'Form not found' });
    if (form.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const assignments = await Assignment.find({ form: formId })
      .populate('student', 'name department class');

    const submissions = await Submission.find({ form: formId });
    const subMap = {};
    submissions.forEach(s => { subMap[s.assignment.toString()] = s; });

    const total = assignments.length;
    let notStarted = 0, drafts = 0, submitted = 0, correctionRequired = 0, resubmitted = 0, verified = 0, overdue = 0;
    const now = new Date();

    // Department breakdown  { deptName: { total, verified, submitted } }
    const deptMap = {};

    let totalTurnaround = 0; // ms
    let turnaroundCount = 0;

    for (const a of assignments) {
      // Count overdue (has due date, not submitted/verified, past deadline)
      if (a.dueDate && new Date(a.dueDate) < now && !['Submitted', 'Resubmitted', 'Verified'].includes(a.status)) overdue++;

      switch (a.status) {
        case 'Not Started': notStarted++; break;
        case 'Submitted':   submitted++;  break;
        case 'Correction Required': correctionRequired++; break;
        case 'Resubmitted': resubmitted++; break;
        case 'Verified':    verified++;  break;
        default:            drafts++;    break; // 'Draft'
      }

      // Department breakdown
      const dept = a.student?.department || 'Unknown';
      if (!deptMap[dept]) deptMap[dept] = { total: 0, verified: 0, submitted: 0 };
      deptMap[dept].total++;
      if (a.status === 'Verified') deptMap[dept].verified++;
      if (['Submitted', 'Resubmitted', 'Verified', 'Correction Required'].includes(a.status)) {
        deptMap[dept].submitted++;
      }

      // Review turnaround: time from submittedAt to first review action
      const sub = subMap[a._id.toString()];
      if (sub && sub.submittedAt && sub.reviewHistory && sub.reviewHistory.length > 0) {
        const firstReview = sub.reviewHistory[0];
        const diff = new Date(firstReview.timestamp) - new Date(sub.submittedAt);
        if (diff > 0) {
          totalTurnaround += diff;
          turnaroundCount++;
        }
      }
    }

    const completionRate = total > 0
      ? Math.round(((submitted + resubmitted + correctionRequired + verified) / total) * 100)
      : 0;

    const verifiedRate = total > 0
      ? Math.round((verified / total) * 100)
      : 0;

    // Average turnaround in hours
    const avgTurnaroundHours = turnaroundCount > 0
      ? Math.round((totalTurnaround / turnaroundCount) / (1000 * 60 * 60) * 10) / 10
      : null;

    // Department array
    const departmentBreakdown = Object.entries(deptMap).map(([dept, d]) => ({
      department: dept,
      total: d.total,
      submitted: d.submitted,
      verified: d.verified,
      completionRate: d.total > 0 ? Math.round((d.submitted / d.total) * 100) : 0,
    }));

    res.status(200).json({
      success: true,
      data: {
        form: { _id: form._id, title: form.title, status: form.status, fieldCount: form.fields?.length || 0 },
        total,
        notStarted,
        drafts,
        submitted,
        correctionRequired,
        resubmitted,
        verified,
        overdue,
        completionRate,
        verifiedRate,
        avgTurnaroundHours,
        departmentBreakdown,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Admin — Institution-wide analytics summary
// @route   GET /api/analytics/admin
// @access  Private/Admin
exports.getAdminAnalytics = async (req, res) => {
  try {
    const { department, facultyId } = req.query;

    // Get all assignments with relevant data
    const query = {};
    if (facultyId) query.faculty = facultyId;

    let allAssignments = await Assignment.find(query)
      .populate('student', 'name department class')
      .populate('faculty', 'name email')
      .populate('form', 'title status');

    if (department) allAssignments = allAssignments.filter(a => a.student?.department === department);

    const total = allAssignments.length;
    const statusCounts = { 'Not Started': 0, Submitted: 0, 'Correction Required': 0, Resubmitted: 0, Verified: 0, Draft: 0 };
    const facultyMap = {};
    const formMap = {};
    const deptMap = {};
    const now = new Date();
    let overdue = 0;

    for (const a of allAssignments) {
      statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
      if (a.dueDate && new Date(a.dueDate) < now && !['Submitted', 'Resubmitted', 'Verified'].includes(a.status)) overdue++;

      // Per-faculty
      const fid = a.faculty?._id?.toString();
      if (fid) {
        if (!facultyMap[fid]) facultyMap[fid] = { name: a.faculty.name, total: 0, verified: 0 };
        facultyMap[fid].total++;
        if (a.status === 'Verified') facultyMap[fid].verified++;
      }

      // Per-form
      const formId = a.form?._id?.toString();
      if (formId) {
        if (!formMap[formId]) formMap[formId] = { title: a.form.title, total: 0, verified: 0 };
        formMap[formId].total++;
        if (a.status === 'Verified') formMap[formId].verified++;
      }

      // Per-dept
      const dept = a.student?.department || 'Unknown';
      if (!deptMap[dept]) deptMap[dept] = { total: 0, verified: 0 };
      deptMap[dept].total++;
      if (a.status === 'Verified') deptMap[dept].verified++;
    }

    const completionRate = total > 0
      ? Math.round(((statusCounts.Submitted + statusCounts.Resubmitted + statusCounts['Correction Required'] + statusCounts.Verified) / total) * 100)
      : 0;

    res.status(200).json({
      success: true,
      data: {
        total,
        statusCounts,
        completionRate,
        overdue,
        byFaculty: Object.values(facultyMap),
        byForm: Object.values(formMap),
        byDepartment: Object.entries(deptMap).map(([dept, d]) => ({
          department: dept,
          total: d.total,
          verified: d.verified,
          completionRate: d.total > 0 ? Math.round((d.verified / d.total) * 100) : 0,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
