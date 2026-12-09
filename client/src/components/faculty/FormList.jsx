import React, { useState, useEffect, useCallback } from 'react';
import { getForms, publishForm, closeForm, deleteForm } from '../../services/formService';
import { getFacultyAssignments } from '../../services/assignmentService';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { ConfirmModal } from '../common/ConfirmModal';
import { StateView, SkeletonLoader } from '../common/StateView';
import { Settings, CheckCircle2, Clock, AlertTriangle, FileText, Send, Bell, BellOff, ArrowRight } from 'lucide-react';
import '../../pages/dashboards/Faculty.css';

const statusLabel = { draft: 'Draft', published: 'Published', closed: 'Closed' };

const FormList = ({ onNewForm, onEditForm, onAssignForm, onResponses, onAnalytics, onCompletion }) => {
  const [forms, setForms] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [modalConfig, setModalConfig] = useState({ isOpen: false, type: null, formId: null, title: '', message: '', isDanger: false });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [formsRes, assignmentsRes] = await Promise.all([
        getForms(search, statusFilter),
        getFacultyAssignments()
      ]);
      if (formsRes.success) setForms(formsRes.data);
      if (assignmentsRes.success) setAssignments(assignmentsRes.data);
    } catch (err) {
      setError(err.message || 'Failed to load forms data');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 3500);
  };

  const handlePublish = async (id) => {
    setModalConfig({
      isOpen: true,
      type: 'publish',
      formId: id,
      title: 'Publish Form',
      message: 'Publish this form? Students will be able to see it.',
      isDanger: false
    });
  };

  const handleClose = async (id) => {
    setModalConfig({
      isOpen: true,
      type: 'close',
      formId: id,
      title: 'Close Form',
      message: 'Close this form? Students will no longer be able to see or respond to it.',
      isDanger: false
    });
  };

  const handleDelete = async (id) => {
    setModalConfig({
      isOpen: true,
      type: 'delete',
      formId: id,
      title: 'Delete Draft',
      message: 'Are you sure you want to delete this draft? This action cannot be undone.',
      isDanger: true
    });
  };

  const executeModalAction = async () => {
    const { type, formId } = modalConfig;
    setModalConfig(prev => ({ ...prev, isOpen: false }));
    
    try {
      let res;
      if (type === 'publish') res = await publishForm(formId);
      if (type === 'close') res = await closeForm(formId);
      if (type === 'delete') res = await deleteForm(formId);

      if (res && res.success) {
        showFeedback('success', `Form successfully ${type}ed.`);
        loadData();
      }
    } catch (err) {
      showFeedback('error', err.message);
    }
  };

  // Group assignments by form
  const assignmentDataByForm = {};
  assignments.forEach(a => {
    if (!a.form?._id) return;
    const fid = a.form._id;
    if (!assignmentDataByForm[fid]) {
      assignmentDataByForm[fid] = {
        total: 0, verified: 0, pendingReview: 0, correction: 0,
        dueDates: [], reminders: false
      };
    }
    const d = assignmentDataByForm[fid];
    d.total++;
    if (a.status === 'Verified') d.verified++;
    if (a.status === 'Submitted' || a.status === 'Resubmitted') d.pendingReview++;
    if (a.status === 'Correction Required') d.correction++;
    if (a.dueDate) d.dueDates.push(new Date(a.dueDate));
    if (a.remindersEnabled) d.reminders = true;
  });

  const getFormProgress = (fid) => {
    const data = assignmentDataByForm[fid];
    if (!data || data.total === 0) return null;
    const progress = Math.round((data.verified / data.total) * 100);
    let earliestDeadline = null;
    if (data.dueDates.length > 0) {
      earliestDeadline = new Date(Math.min(...data.dueDates));
    }
    return { ...data, progress, earliestDeadline };
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.05 } }
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.25rem', margin: 0 }}>My Workspace</h2>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            className="ds-input"
            style={{ width: '250px' }}
            placeholder="Search forms..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="ds-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
          </select>
          <Button variant="primary" onClick={onNewForm}>+ New Form</Button>
        </div>
      </div>

      <AnimatePresence>
        {feedback && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className={`ds-alert ds-alert-${feedback.type}`}>
            {feedback.message}
          </motion.div>
        )}
      </AnimatePresence>

      {loading && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
          {[1, 2, 3].map(i => (
            <SkeletonLoader key={i} count={1} type="card" />
          ))}
        </div>
      )}
      
      {error && <StateView type="error" message={error} actionText="Retry" onAction={loadData} />}

      {!loading && !error && forms.length === 0 && (
        <StateView 
          title="No Forms Found" 
          message="Create your first form to start collecting responses from students."
          actionText="+ Create New Form"
          onAction={onNewForm}
          icon={FileText}
        />
      )}

      {!loading && forms.length > 0 && (
        <motion.div variants={containerVariants} initial="hidden" animate="show" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.5rem' }}>
          {forms.map((form) => {
            const stat = getFormProgress(form._id);
            const statusColor = form.status === 'published' ? 'ds-badge-success' : form.status === 'closed' ? 'ds-badge-secondary' : 'ds-badge-warning';

            return (
              <motion.div key={form._id} variants={itemVariants}>
                <Card hoverable className="faculty-form-card" style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
                  
                  {/* Header */}
                  <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--color-border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-text-primary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {form.title}
                      </h3>
                      <span className={`ds-badge ${statusColor}`} style={{ flexShrink: 0, marginLeft: '0.5rem' }}>
                        {statusLabel[form.status]}
                      </span>
                    </div>
                    {form.description && (
                      <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {form.description}
                      </p>
                    )}
                  </div>

                  {/* Body / Stats */}
                  <div style={{ padding: '1.25rem 1.5rem', flex: 1 }}>
                    {stat ? (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginBottom: '0.4rem' }}>
                          <span>Response Progress</span>
                          <span style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{stat.verified} / {stat.total}</span>
                        </div>
                        <div style={{ width: '100%', height: '6px', background: 'var(--color-bg-surface-hover)', borderRadius: '99px', overflow: 'hidden', marginBottom: '1.25rem' }}>
                          <motion.div 
                            initial={{ width: 0 }} 
                            animate={{ width: `${stat.progress}%` }} 
                            transition={{ duration: 1, delay: 0.2 }}
                            style={{ height: '100%', background: stat.progress === 100 ? 'var(--color-success-text)' : 'var(--color-primary-500)', borderRadius: '99px' }}
                          />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--color-warning-bg)', color: 'var(--color-warning-text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><AlertTriangle size={14} /></div>
                            <div>
                              <div style={{ fontSize: '1rem', fontWeight: 700, lineHeight: 1 }}>{stat.pendingReview}</div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>Pending Review</div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--color-error-bg)', color: 'var(--color-error-text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CheckCircle2 size={14} /></div>
                            <div>
                              <div style={{ fontSize: '1rem', fontWeight: 700, lineHeight: 1 }}>{stat.correction}</div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)' }}>Correction Req.</div>
                            </div>
                          </div>
                        </div>

                        <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border-subtle)', display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Clock size={12} /> {stat.earliestDeadline ? new Date(stat.earliestDeadline).toLocaleDateString() : 'No Deadline'}
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: stat.reminders ? 'var(--color-success-text)' : 'inherit' }}>
                            {stat.reminders ? <Bell size={12} /> : <BellOff size={12} />} Reminders
                          </span>
                        </div>
                      </>
                    ) : (
                      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: 'var(--color-text-muted)', fontSize: '0.85rem', gap: '0.5rem' }}>
                        <Send size={24} style={{ opacity: 0.5 }} />
                        {form.status === 'published' ? 'Not assigned to anyone yet.' : 'Publish and assign to collect responses.'}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div style={{ padding: '1rem 1.5rem', background: 'rgba(255,255,255,0.01)', borderTop: '1px solid var(--color-border-subtle)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Button variant="outline" size="sm" onClick={() => onEditForm(form)}>
                      {form.status === 'draft' ? 'Edit' : 'View'}
                    </Button>
                    
                    {form.status === 'draft' && (
                      <>
                        <Button variant="primary" size="sm" onClick={() => handlePublish(form._id)}>Publish</Button>
                        <Button variant="danger" size="sm" onClick={() => handleDelete(form._id)}>Delete</Button>
                      </>
                    )}
                    
                    {form.status === 'published' && (
                      <>
                        <Button variant="secondary" size="sm" onClick={() => onAssignForm(form)}>Assign</Button>
                        <Button variant="outline" size="sm" onClick={() => onResponses?.(form)}>Review</Button>
                        <Button variant="outline" size="sm" onClick={() => onCompletion?.(form)}>Track Completion</Button>
                        <Button variant="outline" size="sm" onClick={() => handleClose(form._id)}>Close</Button>
                      </>
                    )}

                    {form.status === 'closed' && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => onResponses?.(form)}>Responses</Button>
                        <Button variant="outline" size="sm" onClick={() => onAnalytics?.(form)}>Analytics</Button>
                      </>
                    )}
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <ConfirmModal 
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        confirmText="Confirm"
        isDanger={modalConfig.isDanger}
        onConfirm={executeModalAction}
        onCancel={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

export default FormList;
