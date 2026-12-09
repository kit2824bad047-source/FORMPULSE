import React from 'react';
import { Card } from '../common/Card';
import { motion } from 'framer-motion';

const SheetTrackingKpis = ({
  summary,
  overallCompletion,
  reminderStats,
}) => {
  return (
    <>
      {/* ─── SUMMARY CARDS ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
        {/* Total Students */}
        <Card padding="md" style={{ background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-subtle)' }}>
          <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
            Total Students
          </span>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-text-primary)', marginTop: '0.35rem' }}>
            {summary.total}
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Tracked records in sheet</span>
        </Card>

        {/* Completed */}
        <Card padding="md" style={{ background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-subtle)' }}>
          <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#10b981', fontWeight: 600 }}>
            Completed
          </span>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981', marginTop: '0.35rem' }}>
            {summary.completed}
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>All trackable fields filled</span>
        </Card>

        {/* Partial */}
        <Card padding="md" style={{ background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-subtle)' }}>
          <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#f59e0b', fontWeight: 600 }}>
            Partial
          </span>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f59e0b', marginTop: '0.35rem' }}>
            {summary.partial}
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Missing 1 or more fields</span>
        </Card>

        {/* Not Started */}
        <Card padding="md" style={{ background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-subtle)' }}>
          <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
            Not Started
          </span>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-text-secondary)', marginTop: '0.35rem' }}>
            {summary.notStarted}
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>0% information filled</span>
        </Card>

        {/* Invalid */}
        {summary.invalid > 0 && (
          <Card padding="md" style={{ background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-subtle)' }}>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#ef4444', fontWeight: 600 }}>
              Invalid
            </span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#ef4444', marginTop: '0.35rem' }}>
              {summary.invalid}
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Missing student identifier</span>
          </Card>
        )}

        {/* Automatic Reminders */}
        {reminderStats && (
          <Card padding="md" style={{ background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-subtle)' }}>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#8b5cf6', fontWeight: 600 }}>
              Auto Reminders
            </span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#8b5cf6', marginTop: '0.35rem' }}>
              {reminderStats.sent || 0}
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
              {reminderStats.initialSent || 0} initial sent · {reminderStats.skipped || 0} skipped
            </span>
          </Card>
        )}
      </div>

      {/* ─── OVERALL COMPLETION PROGRESS BAR ─── */}
      <Card padding="lg" style={{ marginBottom: '1.75rem', background: 'var(--color-bg-surface)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-text-primary)' }}>
            Overall Completion
          </span>
          <span style={{ fontWeight: 800, fontSize: '1.15rem', color: overallCompletion >= 80 ? '#10b981' : (overallCompletion >= 50 ? '#3b82f6' : '#f59e0b') }}>
            {overallCompletion}%
          </span>
        </div>
        <div style={{ width: '100%', height: '10px', background: 'rgba(255,255,255,0.08)', borderRadius: '5px', overflow: 'hidden' }}>
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${overallCompletion}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            style={{
              height: '100%',
              background: overallCompletion >= 80 ? 'linear-gradient(90deg, #10b981, #34d399)' : 'linear-gradient(90deg, #3b82f6, #60a5fa)',
              borderRadius: '5px'
            }}
          />
        </div>
      </Card>
    </>
  );
};

export default SheetTrackingKpis;
