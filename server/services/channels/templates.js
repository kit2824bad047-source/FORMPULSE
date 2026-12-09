module.exports = {
  buildTextReminder: (params) => {
    return `Reminder: "${params.formTitle}" is due. Please submit. Dashboard: ${params.dashboardUrl}`;
  },
  buildTextOverdue: (params) => {
    return `Urgent: "${params.formTitle}" is ${params.daysOverdue} days overdue! Please submit immediately: ${params.dashboardUrl}`;
  },
  buildTextEscalationStudent: (params) => {
    return `FINAL NOTICE: "${params.formTitle}" is severely overdue. Your faculty has been notified. ${params.dashboardUrl}`;
  },
  buildDigestFaculty: (params) => {
    return `SUBMIVANTA Digest: ${params.pendingCount} students are overdue for "${params.formTitle}". Review: ${params.dashboardUrl}`;
  },
  buildDigestHOD: (params) => {
    return `SUBMIVANTA Escalation: ${params.pendingCount} students severely overdue for "${params.formTitle}" under ${params.facultyName}.`;
  }
};
