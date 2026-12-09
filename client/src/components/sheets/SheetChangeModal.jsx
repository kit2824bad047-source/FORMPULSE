import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, X, Link as LinkIcon, AlertCircle } from 'lucide-react';

const SheetChangeModal = ({
  show,
  onClose,
  currentSheetName,
  newUrl,
  onChangeUrl,
  onConfirm,
  validationError,
}) => {
  if (!show) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '1.5rem',
        }}
      >
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 15 }}
          transition={{ duration: 0.25 }}
          style={{
            background: 'var(--color-bg-surface)',
            borderRadius: '16px',
            border: '1px solid var(--color-border-subtle)',
            padding: '2rem',
            maxWidth: '560px',
            width: '100%',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)',
            position: 'relative',
          }}
        >
          {/* Close X */}
          <button
            onClick={onClose}
            style={{ position: 'absolute', top: '18px', right: '18px', background: 'transparent', border: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>

          {/* Modal Title */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ArrowLeftRight size={20} />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Change Google Sheet?
            </h3>
          </div>

          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.92rem', lineHeight: 1.5, margin: '0 0 1.25rem' }}>
            Your current Google Sheet connection will be replaced and its tracking data will be archived. SUBMIVANTA will automatically analyze the new sheet.
          </p>

          {/* Current Sheet Box */}
          <div style={{ padding: '0.75rem 1rem', background: 'var(--color-bg-base)', borderRadius: '8px', border: '1px solid var(--color-border-subtle)', marginBottom: '1.25rem' }}>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Current Sheet:</span>
            <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)', marginTop: '0.2rem' }}>
              {currentSheetName || 'Student Information'}
            </div>
          </div>

          {/* New Google Sheet URL Input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <label style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
              New Google Sheet URL:
            </label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-secondary)' }}>
                <LinkIcon size={17} />
              </div>
              <input
                id="change-sheet-new-url-input"
                type="url"
                placeholder="Paste Google Sheet URL here"
                value={newUrl}
                onChange={(e) => onChangeUrl(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem 0.75rem 2.4rem',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border-subtle)',
                  background: 'var(--color-bg-base)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.95rem',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {/* Validation Error Banner */}
          {validationError && (
            <div style={{
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.1)',
              color: '#ef4444',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              fontSize: '0.88rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              marginBottom: '1.25rem',
            }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 600 }}>Connection Failed</div>
                <div style={{ marginTop: '2px', opacity: 0.9 }}>{validationError}</div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button className="ds-btn ds-btn-secondary" onClick={onClose}>
              Cancel
            </button>

            <button
              id="confirm-change-sheet-button"
              className="ds-btn ds-btn-primary"
              onClick={onConfirm}
              disabled={!newUrl.trim()}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', minWidth: '150px', justifyContent: 'center' }}
            >
              <span>Connect New Sheet</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default SheetChangeModal;
