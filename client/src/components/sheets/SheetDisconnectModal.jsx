import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';

const SheetDisconnectModal = ({
  show,
  onClose,
  sheetName,
  onConfirm,
  disconnecting,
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
            maxWidth: '520px',
            width: '100%',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)',
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle size={20} />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Disconnect Google Sheet?
            </h3>
          </div>

          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.92rem', lineHeight: 1.5, margin: '0 0 1.25rem' }}>
            Are you sure you want to disconnect <strong>{sheetName || 'your Google Sheet'}</strong>? 
            Automatic synchronization will stop and historical tracking records will be archived safely.
          </p>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              className="ds-btn ds-btn-secondary"
              onClick={onClose}
              disabled={disconnecting}
            >
              Cancel
            </button>

            <button
              id="confirm-disconnect-button"
              className="ds-btn ds-btn-secondary"
              onClick={onConfirm}
              disabled={disconnecting}
              style={{ borderColor: 'rgba(239, 68, 68, 0.4)', background: '#ef4444', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
            >
              {disconnecting ? 'Disconnecting...' : 'Yes, Disconnect'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default SheetDisconnectModal;
