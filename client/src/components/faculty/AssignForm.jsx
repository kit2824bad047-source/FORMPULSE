import React, { useState, useEffect, useCallback } from 'react';
import { getStudentsForAssignment, assignForm } from '../../services/assignmentService';
import { getClasses } from '../../services/rosterService';
import { motion } from 'framer-motion';
import { Clock, Calendar, Bell, Users, User as UserIcon } from 'lucide-react';
import { Card } from '../common/Card';

const AssignForm = ({ form, onBack, onComplete }) => {
  const [mode, setMode] = useState('individual'); // 'individual' or 'class'
  const [students,    setStudents]    = useState([]);
  const [classes,     setClasses]     = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [submitting,  setSubmitting]  = useState(false);
  const [feedback,    setFeedback]    = useState(null);
  
  // Individual mode state
  const [department,  setDepartment]  = useState('');
  const [studentClass,setStudentClass]= useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());
  
  // Class mode state
  const [selectedClasses, setSelectedClasses] = useState(new Set());

  // Shared state
  const [dueDate,     setDueDate]     = useState('');
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [escalationEnabled, setEscalationEnabled] = useState(true);

  const showFeedback = useCallback((type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'individual') {
        const res = await getStudentsForAssignment(department, studentClass);
        if (res.success) setStudents(res.data);
      } else {
        const res = await getClasses();
        if (res.success) setClasses(res.data);
      }
    } catch (err) {
      showFeedback('error', err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [department, studentClass, mode, showFeedback]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectAllIndividual = (e) => {
    if (e.target.checked) setSelectedIds(new Set(students.map((s) => s._id)));
    else setSelectedIds(new Set());
  };

  const handleSelectOneIndividual = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectClass = (clsId) => {
    setSelectedClasses(prev => {
      const next = new Set(prev);
      if (next.has(clsId)) next.delete(clsId);
      else next.add(clsId);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (mode === 'individual' && selectedIds.size === 0) {
      showFeedback('error', 'Please select at least one student');
      return;
    }
    if (mode === 'class' && selectedClasses.size === 0) {
      showFeedback('error', 'Please select at least one class');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        formId: form._id,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        remindersEnabled: dueDate ? remindersEnabled : false,
        escalationEnabled: dueDate ? escalationEnabled : false,
      };

      if (mode === 'individual') {
        payload.studentIds = Array.from(selectedIds);
      } else {
        payload.classes = Array.from(selectedClasses).map(id => {
          const [dept, yr, sec] = id.split('|');
          return { department: dept, year: yr, section: sec };
        });
      }

      const res = await assignForm(payload);
      if (res.success) {
        let msg = res.message;
        if (res.unregisteredCount > 0) {
          msg += `. Note: ${res.unregisteredCount} students in these classes have not registered accounts yet.`;
        }
        showFeedback('success', msg);
        setTimeout(() => onComplete(), 3000);
      }
    } catch (err) {
      showFeedback('error', err.message || 'Failed to assign form');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="form-builder">
      <div className="form-builder-header">
        <button className="back-btn" onClick={onBack}>← Back</button>
        <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#f1f5f9' }}>
          Assign &ldquo;{form.title}&rdquo;
        </h2>
      </div>

      {feedback && (
        <div className={`feedback-banner ${feedback.type}`}>{feedback.message}</div>
      )}

      <div className="form-builder-panel" style={{ padding: '0', background: 'transparent', border: 'none' }}>
        <Card style={{ padding: '1.5rem', marginBottom: '1.5rem', overflow: 'hidden' }}>
          <h3 style={{ margin: '0 0 1.5rem', fontSize: '1.1rem', color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calendar size={18} className="text-blue" /> Scheduling & Reminders
          </h3>

          <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', marginBottom: '2rem' }}>
            <div style={{ flex: 1, minWidth: '250px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Assignment Deadline
              </label>
              <input type="datetime-local" className="ds-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={{ width: '100%', padding: '0.65rem 0.9rem' }} />
            </div>
            
            <div style={{ flex: 1, minWidth: '250px', display: 'flex', flexDirection: 'column', gap: '1rem', justifyContent: 'center' }}>
              <div 
                title={!dueDate ? "Please set a deadline to enable automatic reminders." : ""}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', background: remindersEnabled && dueDate ? 'var(--color-success-bg)' : 'var(--color-bg-surface-hover)', border: `1px solid ${remindersEnabled && dueDate ? 'var(--color-success-border)' : 'var(--color-border-subtle)'}`, borderRadius: '10px', transition: 'all 0.3s', opacity: !dueDate ? 0.6 : 1 }}
              >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <Bell size={16} className={remindersEnabled ? 'text-green' : 'text-muted'} />
                      <strong style={{ fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>Automatic Reminders</strong>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                      {remindersEnabled && dueDate ? 'System will send emails before deadline & when overdue.' : !dueDate ? 'Automatic and manual reminders require a due date.' : 'Reminders disabled for this assignment.'}
                    </p>
                  </div>
                  <button disabled={!dueDate} onClick={() => setRemindersEnabled(!remindersEnabled)} style={{ width: '48px', height: '28px', borderRadius: '999px', background: remindersEnabled && dueDate ? 'var(--color-success-text)' : 'var(--color-text-muted)', border: 'none', position: 'relative', cursor: !dueDate ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', padding: '2px' }}>
                    <motion.div initial={false} animate={{ x: remindersEnabled && dueDate ? 20 : 0 }} style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#fff', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }} />
                  </button>
                </div>

                <div 
                  title={!dueDate ? "Please set a deadline to enable escalation." : ""}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', background: escalationEnabled && dueDate ? 'rgba(255,100,100,0.1)' : 'var(--color-bg-surface-hover)', border: `1px solid ${escalationEnabled && dueDate ? 'rgba(255,100,100,0.3)' : 'var(--color-border-subtle)'}`, borderRadius: '10px', transition: 'all 0.3s', opacity: !dueDate ? 0.6 : 1 }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <Users size={16} style={{ color: escalationEnabled ? '#ff6b6b' : 'var(--color-text-muted)' }} />
                      <strong style={{ fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>Escalate to Faculty/HOD</strong>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                      {escalationEnabled ? 'Escalation digests will be sent if overdue.' : 'Escalation disabled for this form.'}
                    </p>
                  </div>
                  <button disabled={!dueDate} onClick={() => setEscalationEnabled(!escalationEnabled)} style={{ width: '48px', height: '28px', borderRadius: '999px', background: escalationEnabled && dueDate ? '#ff6b6b' : 'var(--color-text-muted)', border: 'none', position: 'relative', cursor: !dueDate ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', padding: '2px' }}>
                    <motion.div initial={false} animate={{ x: escalationEnabled && dueDate ? 20 : 0 }} style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#fff', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }} />
                  </button>
                </div>
              </div>
          </div>
        </Card>

        <Card style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-text-primary)' }}>Assignment Target</h3>
            <div style={{ display: 'flex', background: 'var(--color-bg-base)', borderRadius: '6px', padding: '4px' }}>
              <button 
                onClick={() => setMode('individual')} 
                style={{ padding: '0.5rem 1rem', background: mode === 'individual' ? 'var(--color-primary-600)' : 'transparent', color: mode === 'individual' ? '#fff' : 'var(--color-text-secondary)', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <UserIcon size={16} /> Individual
              </button>
              <button 
                onClick={() => setMode('class')} 
                style={{ padding: '0.5rem 1rem', background: mode === 'class' ? 'var(--color-primary-600)' : 'transparent', color: mode === 'class' ? '#fff' : 'var(--color-text-secondary)', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Users size={16} /> By Class
              </button>
            </div>
          </div>

          {mode === 'individual' ? (
            <>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Department</label>
                  <input type="text" className="ds-input" value={department} onChange={(e) => setDepartment(e.target.value)} style={{ width: '100%', padding: '0.65rem 0.9rem' }} />
                </div>
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Class / Section</label>
                  <input type="text" className="ds-input" value={studentClass} onChange={(e) => setStudentClass(e.target.value)} style={{ width: '100%', padding: '0.65rem 0.9rem' }} />
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}>
                <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <label style={{ display: 'flex', gap: '0.5rem', cursor: 'pointer', color: '#f1f5f9' }}>
                    <input type="checkbox" checked={students.length > 0 && selectedIds.size === students.length} onChange={handleSelectAllIndividual} />
                    Select All ({students.length})
                  </label>
                </div>
                <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                  {students.map((student) => (
                    <label key={student._id} style={{ display: 'flex', gap: '0.75rem', padding: '0.75rem 1rem', borderBottom: '1px solid rgba(255,255,255,0.05)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={selectedIds.has(student._id)} onChange={() => handleSelectOneIndividual(student._id)} />
                      <div>
                        <div style={{ color: '#f1f5f9' }}>{student.name}</div>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{student.email}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}>
              <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {classes.map((cls, i) => {
                  const id = `${cls._id.department}|${cls._id.year}|${cls._id.section}`;
                  return (
                    <label key={i} style={{ display: 'flex', gap: '0.75rem', padding: '1rem', borderBottom: '1px solid rgba(255,255,255,0.05)', cursor: 'pointer', alignItems: 'center' }}>
                      <input type="checkbox" checked={selectedClasses.has(id)} onChange={() => handleSelectClass(id)} />
                      <div>
                        <div style={{ color: '#f1f5f9', fontWeight: 500 }}>{cls._id.department} {cls._id.year}-{cls._id.section}</div>
                        <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{cls.count} students</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="builder-actions">
        <button
          className="btn-publish"
          style={{ width: '100%', maxWidth: '300px', margin: '0 auto', display: 'block' }}
          onClick={handleSubmit}
          disabled={submitting || (mode === 'individual' ? selectedIds.size === 0 : selectedClasses.size === 0)}
        >
          {submitting ? 'Assigning…' : `Assign Form`}
        </button>
      </div>
    </div>
  );
};

export default AssignForm;
