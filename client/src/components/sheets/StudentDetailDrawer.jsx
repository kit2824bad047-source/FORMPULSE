import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertCircle, CheckCircle, AlertTriangle, Mail, Table, Send, ExternalLink } from 'lucide-react';

const StudentDetailDrawer = ({
  drawerOpen,
  onClose,
  selectedStudent,
  connection,
  onOpenReminderModal,
}) => {
  if (!drawerOpen || !selectedStudent) return null;

  const getStatusBadge = (status) => {
    switch (status) {
      case 'COMPLETE':
        return <span className="ds-badge ds-badge-success">Complete</span>;
      case 'PARTIAL':
        return <span className="ds-badge ds-badge-warning">Partial</span>;
      case 'NOT_STARTED':
        return <span className="ds-badge ds-badge-neutral">Not Started</span>;
      case 'INVALID':
        return <span className="ds-badge ds-badge-danger">Invalid Identifier</span>;
      default:
        return <span className="ds-badge ds-badge-neutral">{status}</span>;
    }
  };

  return (
    <AnimatePresence>
      <div 
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.45)',
          backdropFilter: 'blur(3px)',
          zIndex: 900,
        }}
        onClick={onClose}
      />
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '520px',
          maxWidth: '92vw',
          background: 'var(--color-bg-base)',
          borderLeft: '1px solid var(--color-border-subtle)',
          boxShadow: '-10px 0 30px rgba(0, 0, 0, 0.3)',
          zIndex: 950,
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
        }}
      >
        {/* Drawer Header */}
        <div style={{ padding: '1.25rem', borderBottom: '1px solid var(--color-border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--color-text-primary)' }}>
              {selectedStudent.studentName || 'Student Details'}
            </h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
              Student ID: <strong>{selectedStudent.studentIdentifier || selectedStudent.id}</strong>
            </span>
          </div>
          <button className="ds-btn ds-btn-secondary" onClick={onClose} style={{ padding: '0.4rem', border: 'none', background: 'transparent' }}>
            <X size={20} />
          </button>
        </div>

        {/* Drawer Body */}
        <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', flex: 1 }}>
          
          {/* Completion Card */}
          <div style={{ padding: '1rem', background: 'var(--color-bg-surface)', borderRadius: '8px', border: '1px solid var(--color-border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{ fontWeight: 600 }}>Completion Status</span>
              {getStatusBadge(selectedStudent.status)}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
              <span>Progress</span>
              <span style={{ fontWeight: 700 }}>{selectedStudent.completionPercentage}%</span>
            </div>
            <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.08)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${selectedStudent.completionPercentage}%`, background: selectedStudent.completionPercentage === 100 ? '#10b981' : '#3b82f6' }} />
            </div>
          </div>

          {/* Email & Contact */}
          <div>
            <h4 style={{ margin: '0 0 0.4rem', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--color-text-secondary)' }}>
              Email
            </h4>
            <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-text-primary)' }}>
              {selectedStudent.studentEmail ? (
                <span>{selectedStudent.studentEmail}</span>
              ) : (
                <span style={{ color: '#f59e0b', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <AlertTriangle size={14} /> Missing from Google Sheet (SUBMIVANTA profile match will be attempted)
                </span>
              )}
            </p>
          </div>

          {/* Reminder Milestone Status */}
          <div>
            <h4 style={{ margin: '0 0 0.4rem', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Mail size={14} /> Reminder Status
            </h4>
            {selectedStudent.reminderMilestoneStatus ? (
              <div style={{ padding: '0.6rem 0.85rem', background: 'var(--color-bg-surface)', borderRadius: '6px', border: '1px solid var(--color-border-subtle)', fontSize: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                  <span style={{ color: 'var(--color-text-secondary)' }}>Milestone:</span>
                  <span style={{ fontWeight: 600 }}>{selectedStudent.reminderMilestoneStatus.milestoneType || 'INITIAL'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                  <span style={{ color: 'var(--color-text-secondary)' }}>Status:</span>
                  <span style={{ fontWeight: 600, color: selectedStudent.reminderMilestoneStatus.status === 'sent' ? '#10b981' : '#f87171' }}>
                    {selectedStudent.reminderMilestoneStatus.status}
                  </span>
                </div>
                {selectedStudent.reminderMilestoneStatus.sentAt && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-secondary)' }}>Sent At:</span>
                    <span>{new Date(selectedStudent.reminderMilestoneStatus.sentAt).toLocaleString()}</span>
                  </div>
                )}
              </div>
            ) : (
              <span style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                No automatic reminder sent yet
              </span>
            )}
          </div>

          {/* Completed Information */}
          <div>
            <h4 style={{ margin: '0 0 0.65rem', fontSize: '0.88rem', fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <CheckCircle size={15} /> Completed Information
            </h4>
            {selectedStudent.completedFields && selectedStudent.completedFields.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {selectedStudent.completedFields.map((cf, i) => {
                  const fieldName = typeof cf === 'object' ? cf.field : cf;
                  const fieldValue = typeof cf === 'object' ? cf.value : (selectedStudent.fieldValues ? selectedStudent.fieldValues[fieldName] : '✓ Filled');
                  return (
                    <div key={i} style={{ padding: '0.5rem 0.75rem', background: 'var(--color-bg-surface)', borderRadius: '6px', border: '1px solid var(--color-border-subtle)', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                      <span style={{ color: '#10b981', fontWeight: 600 }}>✓ {fieldName.startsWith('Unnamed_Column_') ? '[blank]' : fieldName.split('__')[0]}</span>
                      <span style={{ color: 'var(--color-text-primary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {fieldValue !== undefined && fieldValue !== null && fieldValue !== '' ? String(fieldValue) : '✓ Filled'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <span style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>No completed fields yet.</span>
            )}
          </div>

          {/* Missing Information */}
          <div>
            <h4 style={{ margin: '0 0 0.65rem', fontSize: '0.88rem', fontWeight: 700, color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertCircle size={15} /> Missing Information ({selectedStudent.missingFields?.length || 0})
            </h4>
            {selectedStudent.missingFields && selectedStudent.missingFields.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {selectedStudent.missingFields.map(f => (
                  <div key={f} style={{ padding: '0.5rem 0.75rem', background: 'rgba(239, 68, 68, 0.08)', borderRadius: '6px', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#f87171', fontSize: '0.85rem', fontWeight: 600 }}>
                    ✕ {f.startsWith('Unnamed_Column_') ? '[blank]' : f.split('__')[0]}
                  </div>
                ))}
              </div>
            ) : (
              <span style={{ fontSize: '0.85rem', color: '#10b981' }}>✓ All trackable fields contain valid values!</span>
            )}
          </div>

          {/* All Raw Data */}
          {selectedStudent.rawRowData && selectedStudent.rawRowData.length > 0 && (
            <div>
              <h4 style={{ margin: '0 0 0.65rem', fontSize: '0.88rem', fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Table size={15} /> All Raw Data
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {selectedStudent.rawRowData.map((col, i) => {
                  const displayHeader = col.header || `[Column ${col.columnLetter}]`;
                  const hasValue = col.value !== undefined && col.value !== null && col.value !== '';
                  return (
                    <div key={i} style={{ padding: '0.5rem 0.75rem', background: 'var(--color-bg-surface)', borderRadius: '6px', border: '1px solid var(--color-border-subtle)', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                      <span style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>{displayHeader}</span>
                      <span style={{ color: 'var(--color-text-primary)', maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {hasValue ? String(col.value) : <span style={{color: 'var(--color-text-secondary)', fontStyle: 'italic', opacity: 0.7}}>Empty</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Synchronization Timestamp */}
          <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: '1rem', fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
            <div>Last synchronized: {selectedStudent.lastSyncedAt ? new Date(selectedStudent.lastSyncedAt).toLocaleString() : 'Recently'}</div>
            {selectedStudent.lastReminderSentAt && (
              <div style={{ marginTop: '0.35rem' }}>
                Reminder sent: {new Date(selectedStudent.lastReminderSentAt).toLocaleString()} ({selectedStudent.reminderCount} total)
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div style={{ padding: '1.25rem', borderTop: '1px solid var(--color-border-subtle)', display: 'flex', gap: '0.75rem' }}>
          {selectedStudent.status !== 'COMPLETE' && selectedStudent.status !== 'INVALID' && (
            <button 
              className="ds-btn ds-btn-primary" 
              onClick={() => {
                const s = selectedStudent;
                onClose();
                onOpenReminderModal(s);
              }}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              <Send size={15} /> Send Reminder
            </button>
          )}
          {connection?.spreadsheetUrl && (
            <a 
              href={connection.spreadsheetUrl} 
              target="_blank" 
              rel="noreferrer" 
              className="ds-btn ds-btn-secondary" 
              style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            >
              <ExternalLink size={15} /> Open Sheet
            </a>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default StudentDetailDrawer;
