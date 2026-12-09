import { apiCall } from './api';

// Save or submit a form response (Student)
export const saveSubmission = (assignmentId, answers, action, baseUpdatedAt = null) =>
  apiCall('/api/submissions/student', {
    method: 'POST',
    body: JSON.stringify({ assignmentId, answers, action, baseUpdatedAt }),
  });

export const getFormPrefill = (formId) =>
  apiCall(`/api/forms/${formId}/prefill`);

// Get a student's submission for an assignment (Student)
export const getStudentSubmission = (assignmentId) =>
  apiCall(`/api/submissions/student/${assignmentId}`);

// Get overview stats for a specific form (Faculty)
export const getFacultyFormOverview = (formId) =>
  apiCall(`/api/submissions/faculty/${formId}/overview`);

// Get all student submissions for a specific form (Faculty)
export const getFacultyFormResponses = (formId) =>
  apiCall(`/api/submissions/faculty/${formId}`);

// Review a submission (Faculty)
export const reviewSubmission = (submissionId, action, comments) =>
  apiCall(`/api/submissions/faculty/${submissionId}/review`, {
    method: 'POST',
    body: JSON.stringify({ action, comments }),
  });
