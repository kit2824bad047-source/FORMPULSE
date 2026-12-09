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

const UserCreateModal = ({ onClose, onSave }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'faculty',
    department: '',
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
    
    // basic validation
    if (formData.role === 'faculty' && !formData.department.trim()) {
      setError('Department is required for faculty accounts.');
      setLoading(false);
      return;
    }

    try {
      await onSave(formData);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create user');
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-panel">
        <h2>Create User</h2>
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
            <label className="ds-label">Email</label>
            <input
              type="email"
              name="email"
              className="ds-input ds-input-full"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>
          <div className="ds-input-wrapper">
            <label className="ds-label">Password</label>
            <input
              type="password"
              name="password"
              className="ds-input ds-input-full"
              value={formData.password}
              onChange={handleChange}
              required
              minLength={6}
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
              list="dept-options-create"
            />
            <datalist id="dept-options-create">
              {departments.map((dept, idx) => (
                <option key={idx} value={dept} />
              ))}
            </datalist>
            <small style={{ color: 'var(--color-text-muted)', fontSize: '0.78rem' }}>
              Required for Faculty users. Select an existing one or type a new one.
            </small>
          </div>
          
          <div className="modal-actions" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
            <button type="button" className="ds-btn ds-btn-outline ds-btn-md" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="ds-btn ds-btn-primary ds-btn-md" disabled={loading}>
              {loading ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserCreateModal;
