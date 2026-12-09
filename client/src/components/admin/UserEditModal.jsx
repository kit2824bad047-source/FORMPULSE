import React, { useState, useEffect } from 'react';
import '../../pages/dashboards/Admin.css';
import { getClasses } from '../../services/rosterService';

const COMMON_DEPARTMENTS = [
  'Computer Science and Engineering',
  'Information Technology',
  'Electronics and Communication Engineering',
  'Electrical and Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence and Data Science'
];

const UserEditModal = ({ user, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    name: user.name,
    role: user.role,
    department: user.department || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [departments, setDepartments] = useState(COMMON_DEPARTMENTS);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await getClasses();
        if (res && res.success && Array.isArray(res.data)) {
          const uniqueDepts = [...new Set(res.data.map(cls => cls.department))].filter(Boolean);
          setDepartments(Array.from(new Set([...COMMON_DEPARTMENTS, ...uniqueDepts])).sort());
        }
      } catch (err) {
        console.error('Failed to fetch departments', err);
      }
    };
    fetchDepartments();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (formData.role === 'faculty' && !formData.department.trim()) {
      setError('Department is required for faculty accounts.');
      setLoading(false);
      return;
    }
    try {
      await onSave(user._id, formData);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to update user');
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel">
        <h2>Edit User</h2>
        {error && <div className="auth-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="ds-input-wrapper">
            <label className="ds-label">Name</label>
            <input
              type="text"
              name="name"
              className="ds-input ds-input-full"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>
          <div className="ds-input-wrapper">
            <label className="ds-label">Role</label>
            <select name="role" className="ds-input ds-input-full ds-select" value={formData.role} onChange={handleChange} required>
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="ds-input-wrapper">
            <label className="ds-label">Department</label>
            <input
              type="text"
              name="department"
              className="ds-input ds-input-full"
              value={formData.department}
              onChange={handleChange}
              placeholder="e.g. Computer Science and Engineering"
              list="dept-options-edit"
            />
            <datalist id="dept-options-edit">
              {departments.map((dept, idx) => (
                <option key={idx} value={dept} />
              ))}
            </datalist>
            <small style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem' }}>
              Required for Faculty users who import rosters.
            </small>
          </div>
          <div className="modal-actions" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
            <button type="button" className="ds-btn ds-btn-outline ds-btn-md" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="ds-btn ds-btn-primary ds-btn-md" disabled={loading}>
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserEditModal;
