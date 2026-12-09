import { apiCall } from './api';

// Create a new assignment (Faculty)
export const assignForm = (data) =>
  apiCall('/api/assignments', {
    method: 'POST',
    body: JSON.stringify(data),
  });

// Get forms assigned by the faculty (Faculty)
export const getFacultyAssignments = () => apiCall('/api/assignments/faculty');

// Get forms assigned to the logged-in student (Student)
export const getStudentAssignments = (status = '') => {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiCall(`/api/assignments/student${query}`);
};

// Get students for assigning a form (Faculty)
export const getStudentsForAssignment = (department = '', studentClass = '') => {
  const params = new URLSearchParams();
  if (department) params.append('department', department);
  if (studentClass) params.append('studentClass', studentClass);
  const query = params.toString() ? `?${params.toString()}` : '';
  return apiCall(`/api/assignments/students${query}`);
};
