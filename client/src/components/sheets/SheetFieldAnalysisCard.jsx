import React from 'react';
import { Card } from '../common/Card';
import { Sparkles, AlertCircle, CheckCircle } from 'lucide-react';

const SheetFieldAnalysisCard = ({
  fieldAnalysisData,
  missingFieldFilter,
  onSelectFieldFilter,
}) => {
  if (!fieldAnalysisData || !fieldAnalysisData.fields || fieldAnalysisData.fields.length === 0) {
    return null;
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', marginBottom: '1.75rem' }}>
      
      {/* Field Completion Breakdown */}
      <Card padding="lg">
        <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Sparkles size={16} color="#3b82f6" />
          <span>Field Completion</span>
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {fieldAnalysisData.fields.slice(0, 6).map(f => (
            <div 
              key={f.field} 
              onClick={() => {
                if (f.missing > 0) {
                  onSelectFieldFilter(f.field);
                }
              }}
              style={{ cursor: f.missing > 0 ? 'pointer' : 'default', padding: '0.25rem 0' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                <span style={{ fontWeight: 600, color: missingFieldFilter === f.field ? '#3b82f6' : 'var(--color-text-primary)' }}>
                  {f.field.startsWith('Unnamed_Column_') ? '[blank]' : f.field.split('__')[0]} {missingFieldFilter === f.field && '(Selected Filter)'}
                </span>
                <span style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>{f.completionPercentage}%</span>
              </div>
              <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                <div 
                  style={{ 
                    height: '100%', 
                    width: `${f.completionPercentage}%`, 
                    background: f.completionPercentage === 100 ? '#10b981' : (f.completionPercentage >= 70 ? '#3b82f6' : '#f59e0b'),
                    borderRadius: '3px' 
                  }} 
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Most Missing Fields (Clickable to Filter) */}
      <Card padding="lg">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <AlertCircle size={16} color="#ef4444" />
            <span>Most Missing Fields</span>
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Click field to filter table</span>
        </div>

        {fieldAnalysisData.mostMissing.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem 0', color: '#10b981', fontSize: '0.9rem' }}>
            <CheckCircle size={24} style={{ margin: '0 auto 0.5rem', display: 'block' }} />
            <span>All fields 100% completed across all students!</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {fieldAnalysisData.mostMissing.slice(0, 5).map((m, idx) => (
              <div 
                key={m.field}
                onClick={() => onSelectFieldFilter(m.field)}
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  background: missingFieldFilter === m.field ? 'rgba(59, 130, 246, 0.15)' : 'var(--color-bg-base)',
                  border: `1px solid ${missingFieldFilter === m.field ? '#3b82f6' : 'var(--color-border-subtle)'}`,
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  transition: 'all 0.2s'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {idx + 1}
                  </span>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>
                    {m.field.startsWith('Unnamed_Column_') ? '[blank]' : m.field.split('__')[0]}
                  </span>
                </div>
                <span style={{ fontSize: '0.82rem', color: '#ef4444', fontWeight: 600 }}>
                  {m.missing} {m.missing === 1 ? 'student' : 'students'} missing
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

    </div>
  );
};

export default SheetFieldAnalysisCard;
