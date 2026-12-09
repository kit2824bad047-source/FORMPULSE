import React, { useState, useEffect } from 'react';
import { apiCall } from '../../services/api';
import { exportFacultyForm } from '../../services/exportService';

// Simple donut/bar chart via CSS — no chart library needed
const StatCard = ({ label, value, color = '#60a5fa', sub }) => (
  <div style={{
    background: 'rgba(255,255,255,0.03)',
    border: `1px solid rgba(255,255,255,0.07)`,
    borderTop: `3px solid ${color}`,
    borderRadius: '12px',
    padding: '1.25rem 1.5rem',
  }}>
    <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
    <p style={{ margin: '0.4rem 0 0', color: '#f1f5f9', fontSize: '2rem', fontWeight: 700 }}>{value}</p>
    {sub && <p style={{ margin: '0.2rem 0 0', color: '#64748b', fontSize: '0.8rem' }}>{sub}</p>}
  </div>
);

const ProgressBar = ({ label, value, total, color }) => {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div style={{ marginBottom: '0.85rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
        <span style={{ color: '#e2e8f0' }}>{label}</span>
        <span style={{ color: '#94a3b8' }}>{value} / {total} ({pct}%)</span>
      </div>
      <div style={{ background: 'rgba(255,255,255,0.07)', borderRadius: '999px', height: '6px' }}>
        <div style={{ background: color, borderRadius: '999px', height: '6px', width: `${pct}%`, transition: 'width 0.6s ease' }} />
      </div>
    </div>
  );
};

const FormAnalytics = ({ form, onBack }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState(null);

  // Export filters
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDept, setFilterDept]     = useState('');
  const [filterClass, setFilterClass]   = useState('');
  const [filterFrom, setFilterFrom]     = useState('');
  const [filterTo, setFilterTo]         = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiCall(`/api/analytics/faculty/${form._id}`);
        if (res.success) setData(res.data);
        else setError(res.message || 'Failed to load analytics');
      } catch (err) {
        setError(err.message || 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [form._id]);

  const handleExport = async () => {
    setExporting(true);
    setExportFeedback(null);
    try {
      const filters = {};
      if (filterStatus) filters.status = filterStatus;
      if (filterDept)   filters.department = filterDept;
      if (filterClass)  filters.class = filterClass;
      if (filterFrom)   filters.dateFrom = filterFrom;
      if (filterTo)     filters.dateTo = filterTo;
      await exportFacultyForm(form._id, filters);
      setExportFeedback({ type: 'success', message: 'Excel file downloaded successfully!' });
    } catch (err) {
      setExportFeedback({ type: 'error', message: err.message || 'Export failed' });
    } finally {
      setExporting(false);
      setTimeout(() => setExportFeedback(null), 5000);
    }
  };

  return (
    <div style={{ paddingBottom: '3rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <button onClick={onBack} style={{
          background: 'none', border: '1px solid rgba(255,255,255,0.1)',
          color: '#94a3b8', padding: '0.4rem 0.9rem', borderRadius: '8px',
          cursor: 'pointer', fontSize: '0.85rem'
        }}>
          ← Back to My Forms
        </button>
        <h2 style={{ margin: 0, color: '#f1f5f9', flex: 1 }}>Analytics: {form.title}</h2>
      </div>

      {loading && <div style={{ color: '#94a3b8', textAlign: 'center', padding: '3rem' }}>Loading analytics...</div>}
      {error   && <div style={{ color: '#f87171', textAlign: 'center', padding: '3rem' }}>{error}</div>}

      {data && (
        <>
          {/* ── Overview cards ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
            <StatCard label="Total Assigned"  value={data.total}              color="#60a5fa" />
            <StatCard label="Completion Rate" value={`${data.completionRate}%`} color="#34d399" sub={`${data.verifiedRate}% fully verified`} />
            <StatCard label="Submitted"        value={data.submitted}           color="#93c5fd" />
            <StatCard label="Verified"         value={data.verified}            color="#34d399" />
            <StatCard label="Pending"          value={data.notStarted + data.drafts} color="#94a3b8" />
            <StatCard label="Correction Req."  value={data.correctionRequired + data.resubmitted} color="#fbbf24" />
            <StatCard label="Overdue"          value={data.overdue}             color="#f87171" />
            {data.avgTurnaroundHours !== null && (
              <StatCard label="Avg Review Time" value={`${data.avgTurnaroundHours}h`} color="#c084fc" sub="from submit to review" />
            )}
          </div>

          {/* ── Progress bars ── */}
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem' }}>
            <h3 style={{ margin: '0 0 1.25rem', color: '#f1f5f9', fontSize: '1rem' }}>Submission Breakdown</h3>
            <ProgressBar label="Not Started"        value={data.notStarted}          total={data.total} color="#64748b" />
            <ProgressBar label="Draft"              value={data.drafts}              total={data.total} color="#94a3b8" />
            <ProgressBar label="Submitted"          value={data.submitted}           total={data.total} color="#60a5fa" />
            <ProgressBar label="Correction Req."    value={data.correctionRequired}  total={data.total} color="#fbbf24" />
            <ProgressBar label="Resubmitted"        value={data.resubmitted}         total={data.total} color="#c084fc" />
            <ProgressBar label="Verified"           value={data.verified}            total={data.total} color="#34d399" />
          </div>

          {/* ── Department breakdown ── */}
          {data.departmentBreakdown.length > 0 && (
            <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', padding: '1.5rem', marginBottom: '2rem' }}>
              <h3 style={{ margin: '0 0 1.25rem', color: '#f1f5f9', fontSize: '1rem' }}>Department-wise Completion</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
                {data.departmentBreakdown.map(d => (
                  <div key={d.department} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', padding: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{d.department}</span>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{d.completionRate}%</span>
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>
                      {d.submitted} submitted · {d.verified} verified · {d.total} total
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.07)', borderRadius: '999px', height: '5px', marginTop: '0.6rem' }}>
                      <div style={{ background: '#34d399', borderRadius: '999px', height: '5px', width: `${d.completionRate}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Export section ── */}
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '12px', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 1.25rem', color: '#f1f5f9', fontSize: '1rem' }}>📥 Export to Excel</h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', color: '#94a3b8', fontSize: '0.8rem' }}>Status</label>
                <select className="form-meta-input" style={{ width: '100%' }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                  <option value="">All Statuses</option>
                  {['Not Started','Submitted','Correction Required','Resubmitted','Verified'].map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', color: '#94a3b8', fontSize: '0.8rem' }}>Department</label>
                <input className="form-meta-input" style={{ width: '100%' }} placeholder="e.g. Computer Science" value={filterDept} onChange={e => setFilterDept(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', color: '#94a3b8', fontSize: '0.8rem' }}>Class</label>
                <input className="form-meta-input" style={{ width: '100%' }} placeholder="e.g. CSE-A" value={filterClass} onChange={e => setFilterClass(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', color: '#94a3b8', fontSize: '0.8rem' }}>Assigned From</label>
                <input type="date" className="form-meta-input" style={{ width: '100%' }} value={filterFrom} onChange={e => setFilterFrom(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.3rem', color: '#94a3b8', fontSize: '0.8rem' }}>Assigned To</label>
                <input type="date" className="form-meta-input" style={{ width: '100%' }} value={filterTo} onChange={e => setFilterTo(e.target.value)} />
              </div>
            </div>

            {exportFeedback && (
              <div className={`feedback-banner ${exportFeedback.type}`} style={{ marginBottom: '1rem' }}>
                {exportFeedback.message}
              </div>
            )}

            <button
              className="btn-publish"
              style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={handleExport}
              disabled={exporting}
            >
              {exporting ? '⏳ Exporting...' : '📥 Download Excel'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default FormAnalytics;
