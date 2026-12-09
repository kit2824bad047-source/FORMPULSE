import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle } from 'lucide-react';

const ReminderConfirmModals = ({
  showConfirmModal,
  onCloseConfirmModal,
  onSendSingleReminder,
  showAllConfirmModal,
  onCloseAllConfirmModal,
  onSendAllReminders,
  sendingReminder,
  modalError,
  incompleteStudentsCount,
  studentsWithEmailCount,
  studentsWithoutEmailCount,
}) => {
  return (
    <>
      {/* ─── MANUAL REMINDER CONFIRMATION MODAL (Single Student) ─── */}
      <AnimatePresence>
        {showConfirmModal && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              style={{ background: 'var(--color-bg-surface)', padding: '1.75rem', borderRadius: '14px', border: '1px solid var(--color-border-subtle)', width: '460px', maxWidth: '92vw' }}
            >
              <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.2rem', color: 'var(--color-text-primary)' }}>
                Send reminder to {showConfirmModal.studentName || showConfirmModal.studentIdentifier}?
              </h3>

              {showConfirmModal.studentEmail ? (
                <p style={{ fontSize: '0.88rem', color: 'var(--color-text-secondary)', marginBottom: '1rem' }}>
                  Recipient: <strong style={{ color: 'var(--color-text-primary)' }}>{showConfirmModal.studentEmail}</strong> (from Google Sheet)
                </p>
              ) : (
                <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', color: '#f59e0b', fontSize: '0.85rem', marginBottom: '1rem', lineHeight: 1.5 }}>
                  <strong>⚠️ Email missing from Google Sheet:</strong> SUBMIVANTA will attempt to resolve this student's email from their registered SUBMIVANTA student profile matching Student ID <strong>{showConfirmModal.studentIdentifier || showConfirmModal.id}</strong>. If no profile exists or has no email, this reminder will be skipped.
                </div>
              )}

              {modalError && (
                <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#f87171', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{modalError}</span>
                </div>
              )}

              <div style={{ margin: '1rem 0', padding: '0.85rem', background: 'var(--color-bg-base)', borderRadius: '8px', border: '1px solid var(--color-border-subtle)' }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>
                  Missing Fields to complete:
                </span>
                <ul style={{ margin: 0, paddingLeft: '1.2rem', color: '#ef4444', fontSize: '0.88rem' }}>
                  {(showConfirmModal.missingFields || []).map(f => (
                    <li key={f}>{f.startsWith('Unnamed_Column_') ? '[blank]' : f.split('__')[0]}</li>
                  ))}
                </ul>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button className="ds-btn ds-btn-secondary" onClick={onCloseConfirmModal} disabled={sendingReminder}>
                  Cancel
                </button>
                <button className="ds-btn ds-btn-primary" onClick={onSendSingleReminder} disabled={sendingReminder} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {sendingReminder ? 'Sending...' : 'Send Reminder'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ─── MANUAL REMINDER CONFIRMATION MODAL (All Incomplete Students) ─── */}
      <AnimatePresence>
        {showAllConfirmModal && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              style={{ background: 'var(--color-bg-surface)', padding: '1.75rem', borderRadius: '14px', border: '1px solid var(--color-border-subtle)', width: '480px', maxWidth: '92vw' }}
            >
              <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.2rem', color: 'var(--color-text-primary)' }}>
                Send reminders to all incomplete students?
              </h3>

              <div style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                <p style={{ margin: '0 0 0.6rem' }}>
                  SUBMIVANTA will process reminders for <strong>{incompleteStudentsCount} incomplete students</strong>:
                </p>
                <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--color-text-primary)' }}>
                  <li>
                    <strong>{studentsWithEmailCount} students</strong> have email addresses in the Google Sheet and will receive reminder emails.
                  </li>
                  {studentsWithoutEmailCount > 0 && (
                    <li style={{ color: '#f59e0b', marginTop: '0.25rem' }}>
                      <strong>{studentsWithoutEmailCount} students</strong> have no email in the sheet (SUBMIVANTA will attempt matching registered student profiles, skipping if unavailable).
                    </li>
                  )}
                </ul>
              </div>

              {modalError && (
                <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#f87171', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{modalError}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button className="ds-btn ds-btn-secondary" onClick={onCloseAllConfirmModal} disabled={sendingReminder}>
                  Cancel
                </button>
                <button className="ds-btn ds-btn-primary" onClick={onSendAllReminders} disabled={sendingReminder} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {sendingReminder ? 'Sending...' : `Send to ${incompleteStudentsCount} Incomplete Students`}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ReminderConfirmModals;
