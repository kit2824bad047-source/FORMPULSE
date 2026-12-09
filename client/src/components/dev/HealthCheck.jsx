/**
 * HealthCheck — developer-only backend status page.
 *
 * Accessible at /system-status (registered in App.jsx as an unprotected route).
 * NOT imported or rendered on the public-facing homepage.
 *
 * Shows:
 *  • Live connection state (loading / success / error)
 *  • Raw health-endpoint response (message, status, db.status)
 *  • Manual retry button
 */

import React, { useState, useEffect } from 'react';
import { checkHealth } from '../../services/api';

// ── Inline styles — scoped to this dev tool, no global CSS pollution ──────────

const styles = {
  page: {
    minHeight: '100vh',
    background: '#0f172a',
    color: '#f1f5f9',
    fontFamily: "'Segoe UI', Helvetica, Arial, sans-serif",
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2rem',
  },
  card: {
    background: '#1e293b',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '16px',
    padding: '2.5rem',
    maxWidth: '540px',
    width: '100%',
  },
  title: {
    margin: '0 0 1.5rem',
    fontSize: '1.25rem',
    fontWeight: 700,
    color: '#94a3b8',
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    fontSize: '0.8rem',
  },
  heading: {
    margin: '0 0 1.5rem',
    fontSize: '1.6rem',
    fontWeight: 800,
    color: '#f1f5f9',
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.6rem 0',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
    fontSize: '0.9rem',
  },
  label: { color: '#64748b' },
  value: { color: '#e2e8f0', fontFamily: 'monospace' },
  badge: (variant) => ({
    display: 'inline-block',
    padding: '0.25rem 0.75rem',
    borderRadius: '999px',
    fontSize: '0.78rem',
    fontWeight: 700,
    background:
      variant === 'success'
        ? 'rgba(52,211,153,0.12)'
        : variant === 'error'
        ? 'rgba(239,68,68,0.12)'
        : 'rgba(251,191,36,0.12)',
    color:
      variant === 'success'
        ? '#34d399'
        : variant === 'error'
        ? '#ef4444'
        : '#fbbf24',
  }),
  retryBtn: {
    marginTop: '1.5rem',
    width: '100%',
    padding: '0.75rem',
    borderRadius: '8px',
    border: 'none',
    background: 'linear-gradient(135deg,#6366f1,#3b82f6)',
    color: '#fff',
    fontWeight: 700,
    fontSize: '0.95rem',
    cursor: 'pointer',
  },
  spinner: {
    display: 'inline-block',
    width: '14px',
    height: '14px',
    border: '2px solid rgba(255,255,255,0.2)',
    borderTopColor: '#6366f1',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
    marginRight: '0.5rem',
    verticalAlign: 'middle',
  },
  errorMsg: {
    marginTop: '1rem',
    padding: '0.75rem 1rem',
    background: 'rgba(239,68,68,0.08)',
    border: '1px solid rgba(239,68,68,0.2)',
    borderRadius: '8px',
    color: '#fca5a5',
    fontSize: '0.85rem',
    fontFamily: 'monospace',
    wordBreak: 'break-all',
  },
  devNote: {
    marginTop: '1.5rem',
    color: '#475569',
    fontSize: '0.75rem',
    textAlign: 'center',
  },
};

// Inject keyframe animation once
if (typeof document !== 'undefined' && !document.getElementById('hc-spin')) {
  const s = document.createElement('style');
  s.id = 'hc-spin';
  s.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
  document.head.appendChild(s);
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function HealthCheck() {
  const [state, setState]     = useState('loading'); // 'loading' | 'success' | 'error'
  const [data, setData]       = useState(null);
  const [error, setError]     = useState('');
  const [retryCount, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    setData(null);
    setError('');

    checkHealth()
      .then((res) => {
        if (!cancelled) { setData(res); setState('success'); }
      })
      .catch((err) => {
        if (!cancelled) { setError(err.message || 'Unknown error'); setState('error'); }
      });

    return () => { cancelled = true; };
  }, [retryCount]);

  const variant =
    state === 'success' ? 'success' : state === 'error' ? 'error' : 'warning';

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        {/* Header */}
        <p style={styles.title}>🛠 Developer Tool</p>
        <h1 style={styles.heading}>Backend Health Check</h1>

        {/* Status row */}
        <div style={styles.row}>
          <span style={styles.label}>Connection</span>
          <span style={styles.badge(variant)}>
            {state === 'loading' && (
              <span style={styles.spinner} aria-hidden="true" />
            )}
            {state === 'loading' && 'Connecting…'}
            {state === 'success' && '✓ Connected'}
            {state === 'error' && '✗ Unreachable'}
          </span>
        </div>

        {/* Success details */}
        {state === 'success' && data && (
          <>
            {data.message && (
              <div style={styles.row}>
                <span style={styles.label}>Message</span>
                <span style={styles.value}>{data.message}</span>
              </div>
            )}
            {data.status && (
              <div style={styles.row}>
                <span style={styles.label}>Status</span>
                <span style={styles.value}>{data.status}</span>
              </div>
            )}
            {data.db?.status && (
              <div style={styles.row}>
                <span style={styles.label}>Database</span>
                <span
                  style={styles.badge(
                    data.db.status === 'connected' ? 'success' : 'error',
                  )}
                >
                  {data.db.status}
                </span>
              </div>
            )}
          </>
        )}

        {/* Error details */}
        {state === 'error' && error && (
          <div style={styles.errorMsg}>{error}</div>
        )}

        {/* Retry */}
        <button
          style={styles.retryBtn}
          onClick={() => setRetry((c) => c + 1)}
          disabled={state === 'loading'}
        >
          {state === 'loading' ? 'Checking…' : '↺ Retry'}
        </button>

        <p style={styles.devNote}>
          This page is only for development. It is not linked from the public site.
        </p>
      </div>
    </div>
  );
}
