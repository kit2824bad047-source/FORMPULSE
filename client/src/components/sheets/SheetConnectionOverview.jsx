import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '../common/Card';
import {
  FileSpreadsheet, ExternalLink, RefreshCw, ArrowRight, ArrowLeftRight,
  Trash2, Sliders, ChevronDown, ChevronUp, CheckCircle
} from 'lucide-react';

const SheetConnectionOverview = ({
  activeConnection,
  studentCount,
  onOpenDashboard,
  onSyncNow,
  syncingNow,
  onChangeSheet,
  onDisconnect,
  showAdvanced,
  onToggleAdvanced,
  advIdColumn,
  setAdvIdColumn,
  advNameColumn,
  setAdvNameColumn,
  advEmailColumn,
  setAdvEmailColumn,
  advDeadlineAt,
  setAdvDeadlineAt,
  onSaveAdvanced,
  savingAdvanced,
  advancedSuccessMsg,
}) => {
  if (!activeConnection) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <Card padding="xl" style={{ position: 'relative', overflow: 'hidden' }}>
        {/* Subtle ambient accent glow */}
        <div 
          style={{
            position: 'absolute',
            top: '-60px',
            right: '-60px',
            width: '180px',
            height: '180px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.15) 0%, transparent 70%)',
            pointerEvents: 'none'
          }} 
        />

        {/* Header: Title and Connected Status Badge */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.75rem', borderBottom: '1px solid var(--color-border-subtle)', paddingBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{
              width: '46px', height: '46px', borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.12)', color: '#10b981',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <FileSpreadsheet size={24} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                Google Sheet Connection
              </h2>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                Automatic field analysis & tracking active
              </p>
            </div>
          </div>

          {/* ● Connected Badge */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.4rem 0.85rem',
            borderRadius: '9999px',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: '#10b981',
            fontWeight: 600,
            fontSize: '0.85rem'
          }}>
            <motion.span 
              animate={{ scale: [1, 1.25, 1], opacity: [1, 0.7, 1] }} 
              transition={{ repeat: Infinity, duration: 2 }}
              style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} 
            />
            <span>Connected</span>
          </div>
        </div>

        {/* Connection Information Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1.25rem',
          marginBottom: '2rem'
        }}>
          {/* Item 1: Spreadsheet Title & Link */}
          <div style={{ padding: '1rem', background: 'var(--color-bg-base)', borderRadius: '10px', border: '1px solid var(--color-border-subtle)' }}>
            <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600, letterSpacing: '0.04em' }}>
              Spreadsheet Name
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.35rem' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                {activeConnection.spreadsheetName || 'Student Information'}
              </span>
              {activeConnection.spreadsheetUrl && (
                <a 
                  href={activeConnection.spreadsheetUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  style={{ color: '#3b82f6', display: 'inline-flex' }}
                  title="Open in Google Sheets"
                >
                  <ExternalLink size={16} />
                </a>
              )}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>
              Tab: <strong style={{ color: 'var(--color-text-primary)' }}>{activeConnection.selectedSheetName || 'Sheet1'}</strong>
            </div>
          </div>

          {/* Item 2: Students Tracked */}
          <div style={{ padding: '1rem', background: 'var(--color-bg-base)', borderRadius: '10px', border: '1px solid var(--color-border-subtle)' }}>
            <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600, letterSpacing: '0.04em' }}>
              Tracked Students
            </span>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#3b82f6', marginTop: '0.2rem' }}>
              {studentCount}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', marginTop: '0.1rem' }}>
              Identifier: <strong style={{ color: 'var(--color-text-primary)' }}>{activeConnection.studentIdColumn}</strong>
            </div>
          </div>

          {/* Item 3: Last Synchronization */}
          <div style={{ padding: '1rem', background: 'var(--color-bg-base)', borderRadius: '10px', border: '1px solid var(--color-border-subtle)' }}>
            <span style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--color-text-secondary)', fontWeight: 600, letterSpacing: '0.04em' }}>
              Sync Status
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.35rem' }}>
              <span style={{
                fontSize: '0.82rem', fontWeight: 600, padding: '0.2rem 0.5rem', borderRadius: '4px',
                background: activeConnection.lastSyncStatus === 'SUCCESS' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                color: activeConnection.lastSyncStatus === 'SUCCESS' ? '#10b981' : '#ef4444'
              }}>
                {activeConnection.lastSyncStatus || 'ACTIVE'}
              </span>
              <span style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
                {activeConnection.lastSyncedAt 
                  ? new Date(activeConnection.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : 'Just now'}
              </span>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>
              Auto-sync: <strong style={{ color: '#10b981' }}>Active (Every 30m)</strong>
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          paddingTop: '0.5rem'
        }}>
          {/* Primary Navigation to Live Tracking Dashboard */}
          <button 
            id="open-sheet-tracking-dashboard-button"
            className="ds-btn ds-btn-primary"
            onClick={onOpenDashboard}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.4rem' }}
          >
            <span>View Live Tracking Dashboard</span>
            <ArrowRight size={17} />
          </button>

          {/* Secondary Actions */}
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button 
              id="sync-now-button"
              className="ds-btn ds-btn-secondary"
              onClick={onSyncNow}
              disabled={syncingNow}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <RefreshCw size={15} className={syncingNow ? 'animate-spin' : ''} />
              <span>{syncingNow ? 'Syncing...' : 'Sync Now'}</span>
            </button>

            <button 
              id="change-google-sheet-button"
              className="ds-btn ds-btn-secondary"
              onClick={onChangeSheet}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <ArrowLeftRight size={15} />
              <span>Change Sheet</span>
            </button>

            <button 
              id="disconnect-google-sheet-button"
              className="ds-btn ds-btn-secondary"
              onClick={onDisconnect}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444' }}
            >
              <Trash2 size={15} />
              <span>Disconnect</span>
            </button>
          </div>
        </div>

        {/* ─── OPTIONAL ADVANCED TRACKING SETTINGS ─── */}
        <div style={{ marginTop: '2rem', borderTop: '1px solid var(--color-border-subtle)', paddingTop: '1.25rem' }}>
          <button 
            onClick={onToggleAdvanced}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.9rem',
              fontWeight: 600,
              padding: 0
            }}
          >
            <Sliders size={16} />
            <span>Advanced Tracking Settings (Optional)</span>
            <span className="ds-badge ds-badge-success" style={{ fontSize: '0.75rem', fontWeight: 500 }}>
              Auto-Detection: ON
            </span>
            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          <AnimatePresence>
            {showAdvanced && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ overflow: 'hidden', marginTop: '1rem' }}
              >
                <div style={{ background: 'var(--color-bg-base)', padding: '1.25rem', borderRadius: '10px', border: '1px solid var(--color-border-subtle)' }}>
                  <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                    SUBMIVANTA automatically detects column headers and excludes system timestamps. You may optionally override detected identifiers or exclude specific columns below.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                    <div>
                      <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                        Student Identifier Column
                      </label>
                      <input 
                        type="text" 
                        value={advIdColumn} 
                        onChange={(e) => setAdvIdColumn(e.target.value)} 
                        style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', fontSize: '0.9rem' }} 
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                        Student Name Column
                      </label>
                      <input 
                        type="text" 
                        value={advNameColumn} 
                        onChange={(e) => setAdvNameColumn(e.target.value)} 
                        style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', fontSize: '0.9rem' }} 
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                        Student Email Column
                      </label>
                      <input 
                        type="text" 
                        value={advEmailColumn} 
                        onChange={(e) => setAdvEmailColumn(e.target.value)} 
                        style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', fontSize: '0.9rem' }} 
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '0.35rem' }}>
                        Overall Deadline
                      </label>
                      <input 
                        type="datetime-local" 
                        value={advDeadlineAt} 
                        onChange={(e) => setAdvDeadlineAt(e.target.value)} 
                        style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid var(--color-border-subtle)', background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)', fontSize: '0.9rem' }} 
                      />
                    </div>
                  </div>

                  {/* Currently Tracked Columns */}
                  <div style={{ marginBottom: '1.25rem' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '0.4rem' }}>
                      Tracked Student Fields ({activeConnection.trackableColumns?.length || 0}):
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                      {(activeConnection.trackableColumns || []).map(col => (
                        <span key={col} style={{ padding: '0.25rem 0.5rem', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', borderRadius: '4px', fontSize: '0.8rem', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
                          {col.startsWith('Unnamed_Column_') ? '[blank]' : col.split('__')[0]}
                        </span>
                      ))}
                    </div>
                  </div>

                  {advancedSuccessMsg && (
                    <div style={{ marginBottom: '1rem', color: '#10b981', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <CheckCircle size={15} /> {advancedSuccessMsg}
                    </div>
                  )}

                  <button 
                    className="ds-btn ds-btn-primary" 
                    onClick={onSaveAdvanced}
                    disabled={savingAdvanced}
                    style={{ padding: '0.5rem 1rem', fontSize: '0.88rem' }}
                  >
                    {savingAdvanced ? 'Saving & Re-analyzing...' : 'Save Settings'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Card>
    </motion.div>
  );
};

export default SheetConnectionOverview;
