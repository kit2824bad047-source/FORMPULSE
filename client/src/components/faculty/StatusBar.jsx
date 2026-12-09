import React from 'react';

const StatusBar = ({ totals }) => {
  const { assigned, verified, submitted, resubmitted, correctionRequired, notStarted } = totals;
  const awaitingReview = submitted + resubmitted;
  
  const getPct = (val) => assigned > 0 ? (val / assigned) * 100 : 0;
  
  const items = [
    { label: 'Verified', val: verified, pct: getPct(verified), color: 'var(--teal)' },
    { label: 'Awaiting review', val: awaitingReview, pct: getPct(awaitingReview), color: 'var(--violet)' },
    { label: 'Correction req.', val: correctionRequired, pct: getPct(correctionRequired), color: 'var(--amber)' },
    { label: 'Not started', val: notStarted, pct: getPct(notStarted), color: 'var(--line)' }
  ];

  return (
    <div style={{ flex: 1, minWidth: '200px' }}>
      <div style={{ display: 'flex', height: '12px', borderRadius: '6px', overflow: 'hidden', marginBottom: '1rem', background: 'var(--line)' }}>
        {items.map((it, i) => (
          it.val > 0 && <div key={i} style={{ width: `${it.pct}%`, background: it.color, transition: 'width 0.5s ease' }} title={`${it.label}: ${it.val}`} />
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', fontSize: '0.85rem' }}>
        {items.map((it, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: it.color }} />
            <span style={{ color: 'var(--sub)' }}>{it.label}</span>
            <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{it.val}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default StatusBar;
