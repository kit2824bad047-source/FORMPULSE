import React, { useState, useEffect, useCallback } from 'react';
import { getFacultyStats } from '../../services/formService';
import { getReminderSettings } from '../../services/notificationService';
import { getFacultyAssignments } from '../../services/assignmentService';
import FormList from '../../components/faculty/FormList';
import FormBuilder from '../../components/faculty/FormBuilder';
import AssignForm from '../../components/faculty/AssignForm';
import FormResponses from '../../components/faculty/FormResponses';
import FormAnalytics from '../../components/faculty/FormAnalytics';
import CompletionDashboard from '../../components/faculty/CompletionDashboard';
import DashboardLayout from '../../components/common/DashboardLayout';
import RosterManagement from '../../components/admin/RosterManagement';
import { StateView, SkeletonLoader } from '../../components/common/StateView';
import GoogleSheetTrackingCard from '../../components/faculty/GoogleSheetTrackingCard';
import { FileText, Inbox, Settings, Activity, ClipboardList, Clock, AlertTriangle, Send, Table } from 'lucide-react';
import { motion } from 'framer-motion';

const ReminderSettingsPanel = () => {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getReminderSettings();
      if (res.success) setSettings(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load reminder settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <SkeletonLoader count={1} type="card" />;
  if (error) return <StateView type="error" message={error} actionText="Retry" onAction={load} />;

  return (
    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} style={{ maxWidth: '640px' }}>
      <h3 style={{ margin: '0 0 0.4rem' }}>Global Reminder Settings</h3>
      <p style={{ margin: '0 0 1.5rem', fontSize: '0.88rem', color: 'var(--sub)' }}>Institution-wide reminder configuration. Contact your administrator to change these values.</p>

      <div className="ds-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 0', borderBottom: '1px solid var(--line)' }}>
          <span style={{ fontSize: '0.9rem', color: 'var(--sub)' }}>Global reminders</span>
          <span className={`status-tag ${settings?.enabled ? 'approved' : 'rejected'}`}>
            {settings?.enabled ? 'Enabled' : 'Disabled'}
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 0', borderBottom: '1px solid var(--line)' }}>
          <span style={{ fontSize: '0.9rem', color: 'var(--sub)' }}>Deadline reminders (hours before due)</span>
          <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>{settings?.hoursBeforeReminders?.length ? settings.hoursBeforeReminders.sort((a, b) => b - a).map((h) => `${h}h`).join(', ') : '—'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 0' }}>
          <span style={{ fontSize: '0.9rem', color: 'var(--sub)' }}>Overdue reminders (days after due)</span>
          <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>{settings?.overdueReminderDays?.length ? settings.overdueReminderDays.sort((a, b) => a - b).map((d) => `${d}d`).join(', ') : '—'}</span>
        </div>
      </div>
    </motion.div>
  );
};

const FacultyDashboard = () => {
  const [stats, setStats] = useState(null);
  const [activeTab, setActiveTab] = useState('forms');
  const [editingForm, setEditingForm] = useState(null);
  const [view, setView] = useState('list');
  const [assigningForm, setAssigningForm] = useState(null);
  const [responsesForm, setResponsesForm] = useState(null);
  const [analyticsForm, setAnalyticsForm] = useState(null);
  const [completionForm, setCompletionForm] = useState(null);
  
  const [insights, setInsights] = useState(null);

  const loadStats = async () => {
    try {
      const [statsRes, assignmentsRes] = await Promise.all([
        getFacultyStats(),
        getFacultyAssignments()
      ]);
      if (statsRes.success) setStats(statsRes.data);
      if (assignmentsRes.success) {
        const assignments = assignmentsRes.data;
        let pending = 0;
        let corrections = 0;
        let verified = 0;
        const formMap = {};
        assignments.forEach(a => {
          if (a.status === 'Submitted' || a.status === 'Resubmitted') pending++;
          if (a.status === 'Correction Required') corrections++;
          if (a.status === 'Verified') verified++;
          
          if (a.form && a.form._id) {
            const fid = a.form._id;
            if (!formMap[fid]) formMap[fid] = { form: a.form, total: 0, completed: 0, dueDates: [] };
            formMap[fid].total++;
            if (a.status === 'Verified' || a.status === 'Submitted' || a.status === 'Resubmitted') {
              formMap[fid].completed++;
            }
            if (a.dueDate) formMap[fid].dueDates.push(new Date(a.dueDate));
          }
        });
        
        const needsAttention = Object.values(formMap).map(f => {
          f.percent = Math.round((f.completed / f.total) * 100);
          f.earliestDue = f.dueDates.length > 0 ? new Date(Math.min(...f.dueDates)) : new Date(8640000000000000);
          return f;
        }).filter(f => f.percent < 100).sort((a, b) => a.earliestDue - b.earliestDue || a.percent - b.percent).slice(0, 5);

        setInsights({ pending, corrections, verified, total: assignments.length, recent: assignments.slice(0,5), needsAttention });
      }
    } catch (error) {
      console.error('Failed to load stats', error);
    }
  };

  useEffect(() => {
    if (view === 'list') {
      loadStats();
    }
  }, [view]);

  const handleNewForm = () => { setEditingForm(null); setView('builder'); };
  const handleEditForm = (form) => { setEditingForm(form); setView('builder'); };
  const handleAssignForm = (form) => { setAssigningForm(form); setView('assign'); };
  const handleViewResponses = (form) => { setResponsesForm(form); setView('responses'); };
  const handleViewAnalytics = (form) => { setAnalyticsForm(form); setView('analytics'); };
  const handleViewCompletion = (form) => { setCompletionForm(form); setView('completion'); };
  
  const handleBackToList = () => {
    setEditingForm(null); setAssigningForm(null); setResponsesForm(null); setAnalyticsForm(null); setCompletionForm(null);
    setView('list');
  };

  const navItems = [
    { id: 'forms', label: 'My Workspace', icon: Activity },
    { id: 'responses', label: 'Quick Reviews', icon: Inbox },
    { id: 'roster', label: 'Student Roster', icon: ClipboardList },
    { id: 'sheets', label: 'Google Sheets', icon: Table },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const getTitle = () => {
    if (activeTab === 'forms') {
      if (view === 'builder') return 'Form Builder';
      if (view === 'assign') return 'Assign Form';
      if (view === 'responses') return 'Form Responses';
      if (view === 'analytics') return 'Form Analytics';
      return 'Faculty Dashboard';
    }
    return navItems.find(i => i.id === activeTab)?.label || 'Dashboard';
  };

  const handleTabChange = (tabId) => {
    if (tabId === 'sheets') {
      window.location.href = '/faculty/google-sheet/tracking';
      return;
    }
    setActiveTab(tabId);
    if (tabId === 'forms') setView('list');
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
  };

  return (
    <DashboardLayout 
      role="faculty"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      title={getTitle()}
      subtitle="Manage forms and track student progress."
    >
      {activeTab === 'forms' && view === 'list' && (
        <motion.div variants={containerVariants} initial="hidden" animate="show">
          <div className="kpi-row">
            <motion.div variants={itemVariants} className="ds-card ds-feature-card kpi-card">
              <div className="icon-chip violet" style={{ width: 32, height: 32 }}><ClipboardList size={16} /></div>
              <div className="kpi-label">Forms Assigned</div>
              <div className="kpi-value">{stats ? stats.publishedForms : '—'}</div>
              <div className="kpi-delta up">Active</div>
            </motion.div>
            
            <motion.div variants={itemVariants} className="ds-card ds-feature-card kpi-card">
              <div className="icon-chip amber" style={{ width: 32, height: 32 }}><AlertTriangle size={16} /></div>
              <div className="kpi-label">Pending Reviews</div>
              <div className="kpi-value">{insights ? insights.pending : '—'}</div>
              <div className="kpi-delta down">Requires Attention</div>
            </motion.div>

            <motion.div variants={itemVariants} className="ds-card ds-feature-card kpi-card">
              <div className="icon-chip red" style={{ width: 32, height: 32 }}><Send size={16} /></div>
              <div className="kpi-label">Correction Reqs</div>
              <div className="kpi-value">{insights ? insights.corrections : '—'}</div>
              <div className="kpi-delta">Sent</div>
            </motion.div>
          </div>

          {/* Integrated Google Sheet Tracking Card */}
          <div style={{ marginBottom: '24px' }}>
            <GoogleSheetTrackingCard />
          </div>

          {insights?.needsAttention?.length > 0 && (
            <motion.div variants={itemVariants} className="ds-card" style={{ marginBottom: '24px' }}>
              <h3 style={{ margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--amber)' }}>
                <AlertTriangle size={18} /> Needs Attention
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
                {insights.needsAttention.map((item, i) => (
                  <div key={i} style={{ padding: '1rem', border: '1px solid var(--line)', borderRadius: '8px', background: 'var(--bg)' }}>
                    <div style={{ fontWeight: 600, marginBottom: '0.5rem', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{item.form.title}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--sub)', marginBottom: '0.4rem' }}>
                      <span>{item.percent}% complete</span>
                      <span>{item.completed} / {item.total}</span>
                    </div>
                    <div style={{ width: '100%', height: '4px', background: 'var(--line)', borderRadius: '99px', marginBottom: '1rem' }}>
                      <div style={{ height: '100%', width: `${item.percent}%`, background: 'var(--amber)', borderRadius: '99px' }} />
                    </div>
                    <button 
                      onClick={() => handleViewCompletion(item.form)}
                      style={{ padding: '0.4rem 0.8rem', background: 'transparent', border: '1px solid var(--line)', color: 'var(--ink)', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                    >
                      <Send size={14} /> Remind Pending
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem' }}>
             <FormList onNewForm={handleNewForm} onEditForm={handleEditForm} onAssignForm={handleAssignForm} onResponses={handleViewResponses} onAnalytics={handleViewAnalytics} onCompletion={handleViewCompletion} />
          </div>
        </motion.div>
      )}

      {activeTab === 'forms' && view === 'builder' && <FormBuilder existingForm={editingForm} onBack={handleBackToList} onSaved={() => {}} />}
      {activeTab === 'forms' && view === 'assign' && assigningForm && <AssignForm form={assigningForm} onBack={handleBackToList} onComplete={handleBackToList} />}
      {activeTab === 'forms' && view === 'responses' && responsesForm && <FormResponses form={responsesForm} onBack={handleBackToList} />}
      {activeTab === 'forms' && view === 'analytics' && analyticsForm && <FormAnalytics form={analyticsForm} onBack={handleBackToList} />}
      {activeTab === 'forms' && view === 'completion' && completionForm && <CompletionDashboard form={completionForm} onBack={handleBackToList} />}

      {activeTab === 'responses' && (
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
          <div className="ds-card">
            <h3 style={{ marginBottom: '16px' }}>Quick Reviews</h3>
            <p style={{ color: 'var(--sub)' }}>
              To view detailed responses, navigate to your forms in <strong>My Workspace</strong> and click <strong>Review</strong> on the form card.
            </p>
            {insights && insights.recent && insights.recent.length > 0 && (
              <div style={{ marginTop: '2rem' }}>
                <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', color: 'var(--ink)' }}>
                  <Clock size={16}/> Recent Activity
                </h4>
                <div className="recent-activity-list">
                  {insights.recent.map(a => (
                     <div key={a._id} className="activity-item">
                       <div className="activity-content" style={{ flex: 1 }}>
                         <span className="activity-title">{a.form?.title || 'Unknown Form'}</span>
                         <span className="activity-meta">Assigned to: {a.student?.name} • Updated {new Date(a.updatedAt).toLocaleDateString()}</span>
                       </div>
                       <span className={`status-tag ${a.status === 'Verified' ? 'approved' : a.status === 'Correction Required' ? 'rejected' : a.status === 'Submitted' || a.status === 'Resubmitted' ? 'pending' : 'review'}`}>
                         {a.status}
                       </span>
                     </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {activeTab === 'roster' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <RosterManagement />
        </motion.div>
      )}

      {activeTab === 'settings' && <ReminderSettingsPanel />}
    </DashboardLayout>
  );
};

export default FacultyDashboard;
