import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../common/Card';
import { motion } from 'framer-motion';
import { 
  FileSpreadsheet, CheckCircle, AlertCircle, Clock, 
  Users, ArrowRight, Plus, RefreshCw, Activity, ExternalLink
} from 'lucide-react';
import { getSheetSummary } from '../../services/sheetService';

/**
 * GoogleSheetTrackingCard
 * 
 * Integrated Dashboard Card for the Faculty Workspace.
 * Automatically displays tracking metrics (Students, Completed, Incomplete, Completion %, Last Synced)
 * when a sheet is configured, or an inviting setup prompt if none is connected.
 */
const GoogleSheetTrackingCard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [data, setData] = useState({
    students: 0,
    completed: 0,
    incomplete: 0,
    completion: 0,
    lastSynced: 'Never',
    spreadsheetName: 'Connected Sheet'
  });

  useEffect(() => {
    let isMounted = true;
    const loadTrackingData = async () => {
      try {
        setLoading(true);
        const res = await getSheetSummary();
        if (isMounted) {
          if (res && res.configured && res.data) {
            setConfigured(true);
            const d = res.data;
            
            // Format time ago for lastSyncedAt
            let lastSyncedFormatted = '2 minutes ago';
            if (d.lastSyncedAt) {
              const diffMs = Date.now() - new Date(d.lastSyncedAt).getTime();
              const diffMins = Math.floor(diffMs / 60000);
              if (diffMins < 1) lastSyncedFormatted = 'Just now';
              else if (diffMins === 1) lastSyncedFormatted = '1 minute ago';
              else if (diffMins < 60) lastSyncedFormatted = `${diffMins} minutes ago`;
              else {
                const diffHours = Math.floor(diffMins / 60);
                lastSyncedFormatted = diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
              }
            }

            setData({
              students: d.students ?? 0,
              completed: d.completed ?? 0,
              incomplete: d.incomplete ?? 0,
              completion: d.completion ?? 0,
              lastSynced: lastSyncedFormatted,
              spreadsheetName: d.spreadsheetName || 'Connected Sheet'
            });
          } else {
            setConfigured(false);
          }
        }
      } catch (err) {
        // Fallback: If not configured, show empty state
        if (isMounted) {
          setConfigured(false);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadTrackingData();
    return () => { isMounted = false; };
  }, []);

  if (loading) {
    return (
      <Card style={{ padding: '1.5rem', marginBottom: '1.5rem', minHeight: '140px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
          <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
            <RefreshCw size={18} />
          </motion.div>
          <span>Loading Google Sheet tracking metrics...</span>
        </div>
      </Card>
    );
  }

  // --- STATE 1: Google Sheet is configured ---
  if (configured) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        style={{ marginBottom: '1.75rem' }}
      >
        <Card
          className="stat-card-enhanced"
          style={{
            padding: '1.5rem',
            background: 'linear-gradient(135deg, var(--color-bg-surface), rgba(16, 185, 129, 0.04))',
            border: '1px solid rgba(16, 185, 129, 0.22)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15)',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          {/* Subtle background glow */}
          <div 
            style={{
              position: 'absolute',
              top: '-40px',
              right: '-40px',
              width: '140px',
              height: '140px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(16, 185, 129, 0.12) 0%, transparent 70%)',
              pointerEvents: 'none'
            }} 
          />

          {/* Card Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div 
                style={{ 
                  width: '42px', 
                  height: '42px', 
                  borderRadius: '10px', 
                  background: 'rgba(16, 185, 129, 0.15)', 
                  color: '#10b981', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(16, 185, 129, 0.2)'
                }}
              >
                <FileSpreadsheet size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  Google Sheet Tracking
                </h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  {data.spreadsheetName}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="ds-badge ds-badge-success" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} /> Active Sync
              </span>
            </div>
          </div>

          {/* Metrics Grid */}
          <div 
            style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', 
              gap: '1rem', 
              marginBottom: '1.25rem',
              background: 'var(--color-bg-base)',
              padding: '1rem',
              borderRadius: '10px',
              border: '1px solid var(--color-border-subtle)'
            }}
          >
            {/* Students */}
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                Students
              </span>
              <p style={{ margin: '0.2rem 0 0', fontSize: '1.4rem', fontWeight: 800, color: '#3b82f6' }}>
                {data.students}
              </p>
            </div>

            {/* Completed */}
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                Completed
              </span>
              <p style={{ margin: '0.2rem 0 0', fontSize: '1.4rem', fontWeight: 800, color: '#10b981' }}>
                {data.completed}
              </p>
            </div>

            {/* Incomplete */}
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                Incomplete
              </span>
              <p style={{ margin: '0.2rem 0 0', fontSize: '1.4rem', fontWeight: 800, color: '#f59e0b' }}>
                {data.incomplete}
              </p>
            </div>

            {/* Completion */}
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                Completion
              </span>
              <p style={{ margin: '0.2rem 0 0', fontSize: '1.4rem', fontWeight: 800, color: '#10b981' }}>
                {data.completion}%
              </p>
            </div>
          </div>

          {/* Animated Completion Progress Bar */}
          <div style={{ marginBottom: '1.25rem' }}>
            <div style={{ width: '100%', height: '8px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '6px', overflow: 'hidden' }}>
              <motion.div 
                initial={{ width: 0 }} 
                animate={{ width: `${data.completion}%` }} 
                transition={{ duration: 1.2, ease: "easeOut", delay: 0.1 }}
                style={{ height: '100%', background: 'linear-gradient(90deg, #10b981, #059669)', borderRadius: '6px' }}
              />
            </div>
          </div>

          {/* Footer: Last Synced & Action Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', borderTop: '1px solid var(--color-border-subtle)', paddingTop: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
              <Clock size={14} color="#10b981" />
              <span>Last synced: <strong>{data.lastSynced}</strong></span>
            </div>

            <button 
              id="view-tracking-button"
              className="ds-btn ds-btn-primary"
              onClick={() => navigate('/faculty/google-sheet/tracking')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '0.88rem',
                padding: '0.45rem 1rem',
                boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)'
              }}
            >
              <span>View Tracking</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </Card>
      </motion.div>
    );
  }

  // --- STATE 2: No Google Sheet configured ---
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      style={{ marginBottom: '1.75rem' }}
    >
      <Card
        className="stat-card-enhanced"
        style={{
          padding: '1.75rem',
          background: 'linear-gradient(135deg, var(--color-bg-surface), rgba(59, 130, 246, 0.04))',
          border: '1px dashed rgba(59, 130, 246, 0.35)',
          borderRadius: '12px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1.25rem', width: '100%', flexWrap: 'wrap' }}>
          <div 
            style={{ 
              width: '52px', 
              height: '52px', 
              borderRadius: '12px', 
              background: 'rgba(59, 130, 246, 0.12)', 
              color: '#3b82f6', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(59, 130, 246, 0.15)'
            }}
          >
            <FileSpreadsheet size={28} />
          </div>

          <div style={{ flex: 1, minWidth: '240px' }}>
            <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Track student information from Google Sheets
            </h3>
            <p style={{ margin: '0 0 1.25rem', fontSize: '0.92rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, maxWidth: '640px' }}>
              Connect a Google Sheet to monitor completion, identify missing fields, and automatically remind students.
            </p>
            
            <button 
              id="connect-google-sheet-button"
              className="ds-btn ds-btn-primary"
              onClick={() => navigate('/faculty/google-sheet')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.9rem',
                padding: '0.55rem 1.25rem',
                boxShadow: '0 4px 14px rgba(59, 130, 246, 0.25)'
              }}
            >
              <Plus size={16} />
              <span>Connect Google Sheet</span>
            </button>
          </div>
        </div>
      </Card>
    </motion.div>
  );
};

export default GoogleSheetTrackingCard;
