import React, { useState, useEffect } from 'react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { DataTable } from '../common/DataTable';
import { getFormCompletion, remindPending, inviteToRegister, getExportPendingUrl } from '../../services/completionService';
import CompletionRing from './CompletionRing';
import StatusBar from './StatusBar';
import RemindModal from './RemindModal';
import { useToast } from '../common/Toast';

const CompletionDashboard = ({ form, onBack }) => {
  const { showToast, ToastComponent } = useToast();
  const id = form._id;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [filters, setFilters] = useState({ search: '', classStr: '', status: '' });
  
  const loadData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      let params = { ...filters };
      if (params.classStr) {
        const [dept, year, sec] = params.classStr.split('|');
        params = { ...params, department: dept, year, section: sec };
      }
      delete params.classStr;
      
      const res = await getFormCompletion(id, params);
      setData(res.data);
      setLastUpdated(new Date());
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load completion data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, filters]);

  useEffect(() => {
    // 30s polling when visible
    let interval;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadData(false);
        interval = setInterval(() => loadData(false), 30000);
      } else {
        clearInterval(interval);
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    interval = setInterval(() => loadData(false), 30000);
    
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [filters]); // eslint-disable-line

  const handleRemind = async ({ message, channels }) => {
    setIsSending(true);
    try {
      const payload = { message, channels };
      if (selectedIds.size > 0 && selectedIds.size < data.pendingStudents.length) {
        payload.assignmentIds = Array.from(selectedIds);
      }
      
      const res = await remindPending(id, payload);
      showToast('success', `Reminders sent: ${res.data.sent}. Skipped (Cooldown): ${res.data.skippedCooldown}. Skipped (Disabled): ${res.data.skippedDisabled}. Failed: ${res.data.failed}.`);
      setIsModalOpen(false);
      setSelectedIds(new Set());
      loadData(false);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to send reminders');
    } finally {
      setIsSending(false);
    }
  };

  const handleInvite = async () => {
    if (!data.notRegistered.length) return;
    const rosterIds = data.notRegistered.map(s => s._id);
    try {
      const res = await inviteToRegister(rosterIds);
      showToast('success', res.message);
    } catch (err) {
      showToast('error', 'Failed to send invites');
    }
  };

  if (loading && !data) return <div style={{ padding: '2rem' }}>Loading completion data...</div>;
  if (error) return <div style={{ padding: '2rem', color: 'red' }}>{error}</div>;
  if (!data) return null;

  const { totals, byClass, pendingStudents, notRegistered } = data;

  // Toggle selection
  const toggleSelect = (assignmentId) => {
    const next = new Set(selectedIds);
    if (next.has(assignmentId)) next.delete(assignmentId);
    else next.add(assignmentId);
    setSelectedIds(next);
  };
  
  const selectAll = () => {
    if (selectedIds.size === pendingStudents.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(pendingStudents.map(s => s.assignmentId)));
  };

  const classOptions = Array.from(new Set(byClass.map(c => `${c.department}|${c.year}|${c.section}`)));

  const columns = [
    { 
      key: 'select', 
      header: <input type="checkbox" checked={pendingStudents.length > 0 && selectedIds.size === pendingStudents.length} onChange={selectAll} />, 
      render: (s) => <input type="checkbox" checked={selectedIds.has(s.assignmentId)} onChange={() => toggleSelect(s.assignmentId)} /> 
    },
    { key: 'name', header: 'Name', render: (s) => <div><div style={{fontWeight: 600}}>{s.name}</div><div style={{fontSize: '0.8rem', color: 'var(--sub)'}}>{s.registerNumber}</div></div> },
    { key: 'className', header: 'Class' },
    { key: 'status', header: 'Status', render: (s) => <Badge variant={s.status === 'Correction Required' ? 'warning' : 'default'}>{s.status}</Badge> },
    { 
      key: 'reminderStatus', 
      header: 'Auto Reminder', 
      render: (s) => {
        if (!s.reminderMilestoneStatus) {
          return <span style={{ color: 'var(--sub)', fontSize: '0.8rem' }}>—</span>;
        }
        const { milestoneType, status } = s.reminderMilestoneStatus;
        const variant = status === 'sent' ? 'success' : (status === 'failed' ? 'danger' : 'default');
        return (
          <Badge variant={variant}>
            {milestoneType || 'INITIAL'}: {status}
          </Badge>
        );
      } 
    },
    { key: 'daysPending', header: 'Days Pending', render: (s) => <span style={{ color: s.isOverdue ? 'var(--red)' : 'inherit' }}>{s.daysPending}</span> },
    { key: 'reminded', header: 'Last Reminded', render: (s) => <span style={{ color: 'var(--sub)' }}>{s.lastReminderAt ? new Date(s.lastReminderAt).toLocaleString() : 'Never'}</span> }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', padding: '1rem' }}>
      <ToastComponent />
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <button className="back-btn" onClick={onBack} style={{ marginBottom: '1rem' }}>← Back</button>
          <h2 style={{ margin: '0 0 0.5rem 0', fontFamily: 'Sora, sans-serif' }}>Completion: {data.form.title}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.85rem', color: 'var(--sub)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)', animation: 'pulse 2s infinite' }} />
              Live
            </span>
            <span>Last updated: {lastUpdated?.toLocaleTimeString()}</span>
            <button onClick={() => loadData(true)} style={{ background: 'none', border: 'none', color: 'var(--violet)', cursor: 'pointer', textDecoration: 'underline' }}>Refresh</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <Button variant="secondary" onClick={() => window.open(getExportPendingUrl(id), '_blank')}>Export Pending (Excel)</Button>
          <Button variant="primary" onClick={() => setIsModalOpen(true)}>
            Remind All Pending ({pendingStudents.length})
          </Button>
        </div>
      </div>

      {/* Hero row */}
      <Card style={{ display: 'flex', gap: '3rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <CompletionRing percent={totals.completionPercent} label={`${totals.submitted + totals.resubmitted + totals.verified} / ${totals.assigned} submitted`} />
        <div style={{ flex: 1, minWidth: '300px' }}>
          <h3 style={{ margin: '0 0 1rem 0', fontFamily: 'Sora' }}>Status Breakdown</h3>
          <StatusBar totals={totals} />
        </div>
      </Card>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem' }}>
        <Card><div style={{ fontSize: '0.85rem', color: 'var(--sub)' }}>Assigned</div><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{totals.assigned}</div></Card>
        <Card><div style={{ fontSize: '0.85rem', color: 'var(--sub)' }}>Verified</div><div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--teal)' }}>{totals.verified}</div></Card>
        <Card><div style={{ fontSize: '0.85rem', color: 'var(--sub)' }}>Submitted</div><div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--violet)' }}>{totals.submitted + totals.resubmitted}</div></Card>
        <Card><div style={{ fontSize: '0.85rem', color: 'var(--sub)' }}>Needs correction</div><div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--amber)' }}>{totals.correctionRequired}</div></Card>
        <Card><div style={{ fontSize: '0.85rem', color: 'var(--sub)' }}>Not started</div><div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{totals.notStarted}</div></Card>
        <Card><div style={{ fontSize: '0.85rem', color: 'var(--sub)' }}>Overdue</div><div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--red)' }}>{totals.overdue}</div></Card>
        {data?.reminderStats && (
          <Card>
            <div style={{ fontSize: '0.85rem', color: 'var(--sub)' }}>Auto Reminders</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--violet)' }}>{data.reminderStats.sent || 0}</div>
          </Card>
        )}
      </div>

      {/* Pending List */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0, fontFamily: 'Sora' }}>Pending Students</h3>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <input 
              type="text" 
              placeholder="Search..." 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
              style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)' }}
            />
            <select value={filters.classStr} onChange={e => setFilters({...filters, classStr: e.target.value})} style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)' }}>
              <option value="">All Classes</option>
              {classOptions.map(o => <option key={o} value={o}>{o.replace(/\|/g, ' ')}</option>)}
            </select>
            <select value={filters.status} onChange={e => setFilters({...filters, status: e.target.value})} style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)' }}>
              <option value="">All Pending Statuses</option>
              <option value="Not Started">Not Started</option>
              <option value="Correction Required">Correction Required</option>
            </select>
          </div>
        </div>
        
        {pendingStudents.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--sub)' }}>
            🎉 Everyone has submitted! Nice work!
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <DataTable columns={columns} data={pendingStudents} />
            </div>
            {selectedIds.size > 0 && (
              <div style={{ position: 'fixed', bottom: '2rem', left: '50%', transform: 'translateX(-50%)', background: 'var(--surface-light)', padding: '1rem 2rem', borderRadius: '50px', display: 'flex', alignItems: 'center', gap: '2rem', boxShadow: '0 10px 30px rgba(0,0,0,0.3)', zIndex: 40, border: '1px solid var(--line)' }}>
                <span style={{ fontWeight: 600 }}>{selectedIds.size} selected</span>
                <Button variant="primary" onClick={() => setIsModalOpen(true)}>Remind Selected</Button>
                <Button variant="secondary" onClick={() => setSelectedIds(new Set())}>Clear</Button>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Unregistered */}
      {notRegistered.length > 0 && (
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontFamily: 'Sora', color: 'var(--amber)' }}>Unregistered Students in these classes ({notRegistered.length})</h3>
            <Button variant="secondary" onClick={handleInvite}>Invite via Email</Button>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--sub)' }}>These students are in the roster but haven't created accounts yet. They cannot be assigned forms.</p>
        </Card>
      )}

      <RemindModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        selectedCount={selectedIds.size > 0 ? selectedIds.size : pendingStudents.length} 
        onConfirm={handleRemind}
        isSending={isSending}
      />
    </div>
  );
};

export default CompletionDashboard;
