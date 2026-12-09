import React from 'react';
import { motion } from 'framer-motion';
import { Card } from '../common/Card';
import { FileSpreadsheet, Link as LinkIcon, AlertCircle, CheckCircle, AlertTriangle } from 'lucide-react';

const SheetConnectCard = ({
  pageState,
  newUrl,
  onChangeUrl,
  onConnect,
  connectingMessage,
  connectingStep,
  validationError,
  manualMapping,
  onSelectManualColumn,
  onSubmitManualMapping,
  onCancelManualMapping,
}) => {
  // ─── CONNECTING ANIMATION ───
  if (pageState === 'connecting') {
    return (
      <Card padding="xl" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
        <div style={{ maxWidth: '440px', margin: '0 auto' }}>
          <motion.div 
            animate={{ scale: [1, 1.1, 1], rotate: [0, 180, 360] }} 
            transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
            style={{
              width: '64px', height: '64px', borderRadius: '16px',
              background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 1.5rem'
            }}
          >
            <FileSpreadsheet size={32} />
          </motion.div>

          <h2 style={{ fontSize: '1.4rem', fontWeight: 700, margin: '0 0 0.5rem', color: 'var(--color-text-primary)' }}>
            {connectingMessage}
          </h2>

          <p style={{ fontSize: '0.88rem', color: 'var(--color-text-secondary)', marginBottom: '1.75rem' }}>
            SUBMIVANTA is automatically detecting columns, identifying student IDs, and analyzing missing data.
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', alignItems: 'center' }}>
            {[1, 2, 3, 4].map(s => (
              <div 
                key={s} 
                style={{ 
                  width: s <= connectingStep ? '32px' : '10px', 
                  height: '8px', 
                  borderRadius: '4px', 
                  background: s <= connectingStep ? '#10b981' : 'var(--color-border-subtle)',
                  transition: 'all 0.3s ease'
                }} 
              />
            ))}
          </div>
        </div>
      </Card>
    );
  }

  // ─── MANUAL MAPPING FALLBACK ───
  if (pageState === 'manual_mapping' && manualMapping) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
        <Card padding="xl" style={{ padding: '3.5rem 2rem' }}>
          <div style={{
            width: '72px', height: '72px', borderRadius: '20px',
            background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 1.5rem'
          }}>
            <AlertTriangle size={36} />
          </div>

          <h2 style={{ fontSize: '1.6rem', fontWeight: 700, margin: '0 0 0.5rem', color: 'var(--color-text-primary)', textAlign: 'center' }}>
            Select Student Identifier Column
          </h2>

          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 2rem', lineHeight: 1.6, textAlign: 'center' }}>
            We couldn't automatically identify a student identifier column (e.g. Roll Number, Register Number, Student ID) from the sheet headers. Please select the correct column from the dropdown below.
          </p>

          <div style={{ maxWidth: '400px', margin: '0 auto 2rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
              Student Identifier Column
            </label>
            <select 
              value={manualMapping.selected} 
              onChange={(e) => onSelectManualColumn(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                border: '1px solid var(--color-border-subtle)',
                background: 'var(--color-bg-base)',
                color: 'var(--color-text-primary)',
                fontSize: '0.95rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="" disabled>-- Select a column --</option>
              {manualMapping.headers.map((h, i) => (
                <option key={i} value={h}>{h || `Unnamed Column ${i + 1}`}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
            <button
              className="ds-btn ds-btn-secondary"
              onClick={onCancelManualMapping}
              style={{ minWidth: '120px' }}
            >
              Cancel
            </button>
            <button
              className="ds-btn ds-btn-primary"
              onClick={onSubmitManualMapping}
              disabled={!manualMapping.selected}
              style={{ minWidth: '150px' }}
            >
              Continue
            </button>
          </div>
        </Card>
      </motion.div>
    );
  }

  // ─── DEFAULT NOT CONNECTED ───
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
      <Card padding="xl" style={{ textAlign: 'center', padding: '3.5rem 2rem' }}>
        <div style={{
          width: '72px', height: '72px', borderRadius: '20px',
          background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 1.5rem'
        }}>
          <FileSpreadsheet size={36} />
        </div>

        <h2 style={{ fontSize: '1.6rem', fontWeight: 700, margin: '0 0 0.5rem', color: 'var(--color-text-primary)' }}>
          Connect Google Sheet
        </h2>

        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 2rem', lineHeight: 1.6 }}>
          Paste your Google Sheet URL. SUBMIVANTA automatically detects student headers, identifies incomplete records, and tracks completion.
        </p>

        {/* URL Input Box */}
        <div style={{ maxWidth: '560px', margin: '0 auto 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', gap: '0.75rem', position: 'relative' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <div style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-secondary)' }}>
                <LinkIcon size={18} />
              </div>
              <input
                id="google-sheet-url-input"
                type="url"
                placeholder="https://docs.google.com/spreadsheets/d/..."
                value={newUrl}
                onChange={(e) => onChangeUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') onConnect(); }}
                style={{
                  width: '100%',
                  padding: '0.8rem 1rem 0.8rem 2.5rem',
                  borderRadius: '10px',
                  border: '1px solid var(--color-border-subtle)',
                  background: 'var(--color-bg-base)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.95rem',
                  outline: 'none',
                  transition: 'border-color 0.2s ease',
                }}
              />
            </div>

            <button
              id="connect-sheet-button"
              className="ds-btn ds-btn-primary"
              onClick={onConnect}
              disabled={!newUrl.trim()}
              style={{
                padding: '0.8rem 1.6rem',
                borderRadius: '10px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                whiteSpace: 'nowrap',
              }}
            >
              <span>Connect Sheet</span>
            </button>
          </div>

          {validationError && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: '#ef4444',
                fontSize: '0.88rem',
                textAlign: 'left',
                padding: '0.5rem 0.75rem',
                background: 'rgba(239, 68, 68, 0.08)',
                borderRadius: '8px',
                border: '1px solid rgba(239, 68, 68, 0.2)',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{validationError}</span>
            </motion.div>
          )}
        </div>

        {/* Feature Pills */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '1.5rem',
          flexWrap: 'wrap',
          color: 'var(--color-text-secondary)',
          fontSize: '0.85rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <CheckCircle size={15} color="#10b981" />
            <span>Auto-detects identifiers</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <CheckCircle size={15} color="#10b981" />
            <span>Tracks missing data</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <CheckCircle size={15} color="#10b981" />
            <span>Syncs automatically</span>
          </div>
        </div>
      </Card>
    </motion.div>
  );
};

export default SheetConnectCard;
