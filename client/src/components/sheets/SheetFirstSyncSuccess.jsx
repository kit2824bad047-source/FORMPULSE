import React from 'react';
import { motion } from 'framer-motion';
import { Card } from '../common/Card';
import { CheckCircle, ArrowRight } from 'lucide-react';

const SheetFirstSyncSuccess = ({
  firstSyncResult,
  onOpenDashboard,
  onManageConnection,
}) => {
  if (!firstSyncResult) return null;

  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
      <Card padding="xl" style={{ textAlign: 'center', padding: '3.5rem 2rem' }}>
        <motion.div 
          initial={{ scale: 0 }} 
          animate={{ scale: 1 }} 
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.12)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem' }}
        >
          <CheckCircle size={44} />
        </motion.div>

        <h2 style={{ fontSize: '1.6rem', fontWeight: 700, margin: '0 0 0.35rem', color: 'var(--color-text-primary)' }}>
          ✓ Tracking Ready
        </h2>

        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.95rem', marginBottom: '2rem' }}>
          "{firstSyncResult.spreadsheetName}" is connected and student tracking data is live.
        </p>

        {/* Statistics Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: '1rem',
          maxWidth: '640px',
          margin: '0 auto 2rem',
          background: 'var(--color-bg-base)',
          padding: '1.25rem',
          borderRadius: '12px',
          border: '1px solid var(--color-border-subtle)'
        }}>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Total Students</span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#3b82f6', marginTop: '0.2rem' }}>
              {firstSyncResult.studentsProcessed}
            </div>
          </div>

          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Completed</span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981', marginTop: '0.2rem' }}>
              {firstSyncResult.completed}
            </div>
          </div>

          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Partial</span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f59e0b', marginTop: '0.2rem' }}>
              {firstSyncResult.partial}
            </div>
          </div>

          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Not Started</span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-text-secondary)', marginTop: '0.2rem' }}>
              {firstSyncResult.notStarted}
            </div>
          </div>

          {firstSyncResult.invalid > 0 && (
            <div>
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Invalid</span>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ef4444', marginTop: '0.2rem' }}>
                {firstSyncResult.invalid}
              </div>
            </div>
          )}
        </div>

        {/* Navigation Options */}
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button 
            id="open-tracking-dashboard-button"
            className="ds-btn ds-btn-primary"
            onClick={onOpenDashboard}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.4rem' }}
          >
            <span>Open Tracking Dashboard</span>
            <ArrowRight size={16} />
          </button>

          <button 
            id="manage-connection-button"
            className="ds-btn ds-btn-secondary"
            onClick={onManageConnection}
            style={{ padding: '0.65rem 1.25rem' }}
          >
            Manage Sheet Connection
          </button>
        </div>
      </Card>
    </motion.div>
  );
};

export default SheetFirstSyncSuccess;
