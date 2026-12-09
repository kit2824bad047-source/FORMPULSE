import React, { useState, useEffect, useCallback } from 'react';
import { getFacultyFormOverview, getFacultyFormResponses, reviewSubmission } from '../../services/submissionService';
import { DataTable } from '../common/DataTable';
import { Button } from '../common/Button';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, CheckCircle2, AlertTriangle, Eye } from 'lucide-react';
import { Card } from '../common/Card';

const FormResponses = ({ form, onBack }) => {
  const [stats,            setStats]            = useState(null);
  const [responses,        setResponses]        = useState([]);
  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState(null);
  
  // Searching / filtering
  const [search, setSearch] = useState('');

  const [viewingResponse,  setViewingResponse]  = useState(null);
  const [reviewAction,     setReviewAction]     = useState('Verified');
  const [reviewComments,   setReviewComments]   = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [feedback,         setFeedback]         = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, responsesRes] = await Promise.all([
        getFacultyFormOverview(form._id),
        getFacultyFormResponses(form._id),
      ]);
      if (statsRes.success)     setStats(statsRes.data);
      if (responsesRes.success) setResponses(responsesRes.data);
    } catch (err) {
      setError(err.message || 'Failed to load responses');
    } finally {
      setLoading(false);
    }
  }, [form._id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const showFeedback = useCallback((type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  }, []);

  const submitReview = async () => {
    if (!reviewAction) return;
    setSubmittingReview(true);
    try {
      const res = await reviewSubmission(viewingResponse._id, reviewAction, reviewComments);
      if (res.success) {
        showFeedback('success', res.message);
        await fetchData();
        setViewingResponse(res.data);
        setReviewComments('');
      }
    } catch (err) {
      showFeedback('error', err.message || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const getStatusClass = (status) => {
    switch (status) {
      case 'Submitted': return 'ds-badge-warning'; // blue was nice but we use warning yellow for pending
      case 'Verified': return 'ds-badge-success';
      case 'Correction Required': return 'ds-badge-error';
      case 'Resubmitted': return 'ds-badge-warning';
      default: return 'ds-badge-secondary';
    }
  };

  if (viewingResponse) {
    const canReview = ['Submitted', 'Resubmitted'].includes(viewingResponse.status);

    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ paddingBottom: '3rem', maxWidth: '900px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button variant="outline" size="sm" onClick={() => { setViewingResponse(null); setFeedback(null); }}>
            <ChevronLeft size={16} style={{ marginRight: '0.25rem' }}/> Back to List
          </Button>
          <h2 style={{ margin: 0, color: '#f1f5f9' }}>Response from {viewingResponse.student?.name}</h2>
        </div>
        
        <AnimatePresence>
          {feedback && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className={`ds-alert ds-alert-${feedback.type}`}>
              {feedback.message}
            </motion.div>
          )}
        </AnimatePresence>

        <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          
          <div style={{ flex: '1 1 500px' }}>
            <Card style={{ marginBottom: '2rem' }}>
              <div style={{ display: 'grid', gap: '0.75rem', color: 'var(--color-text-secondary)', fontSize: '0.95rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Email:</strong> <span>{viewingResponse.student?.email}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Department:</strong> <span>{viewingResponse.student?.department || 'N/A'}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Submitted:</strong> <span>{viewingResponse.submittedAt ? new Date(viewingResponse.submittedAt).toLocaleString() : 'Not submitted'}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>Status:</strong> 
                  <span className={`ds-badge ${getStatusClass(viewingResponse.status)}`}>{viewingResponse.status}</span>
                </div>
              </div>
            </Card>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {form.fields.map((field, index) => {
                const answerObj = viewingResponse.answers.find(a => a.fieldId === field._id);
                const rawVal = answerObj ? answerObj.value : 'No answer provided';
                let displayVal = rawVal;
                
                if (Array.isArray(rawVal)) displayVal = rawVal.length > 0 ? rawVal.join(', ') : 'No answer provided';
                else if (field.type === 'date' && rawVal && rawVal !== 'No answer provided') displayVal = new Date(rawVal).toLocaleDateString();

                return (
                  <Card key={field._id} style={{ background: 'var(--color-bg-base)' }}>
                    <label style={{ display: 'block', fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '0.75rem' }}>
                      {index + 1}. {field.label}
                    </label>
                    <div style={{ color: 'var(--color-text-secondary)', fontSize: '0.95rem', background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--color-border-subtle)' }}>
                      {displayVal}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>

          <div style={{ flex: '1 1 300px', position: 'sticky', top: '2rem' }}>
            <Card style={{ background: 'rgba(15, 23, 42, 0.8)', borderColor: 'rgba(59, 130, 246, 0.2)' }}>
              <h3 style={{ margin: '0 0 1rem 0', color: '#f1f5f9', fontSize: '1.1rem' }}>Review Actions</h3>
              
              {canReview ? (
                <div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
                    <label className={`ds-badge ${reviewAction === 'Verified' ? 'ds-badge-success' : 'ds-badge-secondary'}`} style={{ cursor: 'pointer', padding: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                      <input type="radio" value="Verified" checked={reviewAction === 'Verified'} onChange={(e) => setReviewAction(e.target.value)} style={{ margin: 0 }} />
                      <CheckCircle2 size={16}/> Verify Submission
                    </label>
                    <label className={`ds-badge ${reviewAction === 'Correction Required' ? 'ds-badge-error' : 'ds-badge-secondary'}`} style={{ cursor: 'pointer', padding: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                      <input type="radio" value="Correction Required" checked={reviewAction === 'Correction Required'} onChange={(e) => setReviewAction(e.target.value)} style={{ margin: 0 }} />
                      <AlertTriangle size={16}/> Request Correction
                    </label>
                  </div>

                  <div style={{ marginBottom: '1.5rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                      Comments {reviewAction === 'Correction Required' && <span style={{ color: 'var(--color-error-text)' }}>*</span>}
                    </label>
                    <textarea 
                      className="ds-input" 
                      style={{ width: '100%', minHeight: '100px', resize: 'vertical' }}
                      placeholder={reviewAction === 'Correction Required' ? "Explain what needs to be fixed..." : "Optional verification note..."}
                      value={reviewComments}
                      onChange={(e) => setReviewComments(e.target.value)}
                    />
                  </div>

                  <Button 
                    variant={reviewAction === 'Correction Required' ? 'danger' : 'primary'}
                    fullWidth
                    onClick={submitReview}
                    disabled={submittingReview || !reviewAction || (reviewAction === 'Correction Required' && !reviewComments.trim())}
                    isLoading={submittingReview}
                  >
                    Submit Review
                  </Button>
                </div>
              ) : (
                <div style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', fontStyle: 'italic', padding: '1rem', background: 'rgba(0,0,0,0.2)', borderRadius: '8px' }}>
                  This submission is currently marked as <strong className={`ds-badge ${getStatusClass(viewingResponse.status)}`} style={{ margin: '0 0.25rem' }}>{viewingResponse.status}</strong> and cannot be reviewed at this time.
                </div>
              )}
            </Card>

            {viewingResponse.reviewHistory && viewingResponse.reviewHistory.length > 0 && (
              <div style={{ marginTop: '2rem' }}>
                <h3 style={{ margin: '0 0 1rem 0', color: '#f1f5f9', fontSize: '1rem' }}>Review History</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {viewingResponse.reviewHistory.map((rev, i) => (
                    <div key={i} style={{ background: 'rgba(255,255,255,0.02)', borderLeft: `3px solid ${rev.action === 'Verified' ? 'var(--color-success-text)' : 'var(--color-warning-text)'}`, padding: '1rem', borderRadius: '4px 8px 8px 4px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <strong style={{ color: rev.action === 'Verified' ? 'var(--color-success-text)' : 'var(--color-warning-text)', fontSize: '0.9rem' }}>
                          {rev.action}
                        </strong>
                        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>
                          {new Date(rev.timestamp).toLocaleString()}
                        </span>
                      </div>
                      {rev.comments && <div style={{ color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>"{rev.comments}"</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    );
  }

  // Filter responses based on search
  const filteredResponses = responses.filter(r => 
    r.student?.name?.toLowerCase().includes(search.toLowerCase()) || 
    r.student?.email?.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      header: 'Student',
      field: 'student',
      render: (row) => (
        <div className="td-profile">
          <div className="td-avatar">{row.student?.name?.charAt(0).toUpperCase()}</div>
          <div className="td-profile-text">
            <span className="td-profile-name">{row.student?.name}</span>
            <span className="td-profile-sub">{row.student?.email}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Department',
      field: 'department',
      render: (row) => row.student?.department || '—'
    },
    {
      header: 'Status',
      field: 'status',
      render: (row) => (
        <span className={`ds-badge ${getStatusClass(row.status)}`}>{row.status}</span>
      )
    },
    {
      header: 'Submitted',
      field: 'submittedAt',
      render: (row) => row.submittedAt ? new Date(row.submittedAt).toLocaleDateString() : '—'
    },
    {
      header: 'Action',
      field: 'action',
      align: 'right',
      render: (row) => (
        <Button variant="outline" size="sm" onClick={() => setViewingResponse(row)}>
           <Eye size={16} /> View
        </Button>
      )
    }
  ];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
        <Button variant="outline" size="sm" onClick={onBack}>
          <ChevronLeft size={16} style={{ marginRight: '0.25rem' }}/> Back to My Forms
        </Button>
        <h2 style={{ margin: 0, color: '#f1f5f9' }}>Responses: {form.title}</h2>
      </div>

      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
          <Card className="stat-card-enhanced" style={{ padding: '1.25rem' }}>
            <h3 style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', margin: '0 0 0.5rem' }}>Total Assigned</h3>
            <p style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>{stats.totalAssigned}</p>
          </Card>
          <Card className="stat-card-enhanced" style={{ padding: '1.25rem' }}>
            <h3 style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', margin: '0 0 0.5rem' }}>Submitted</h3>
            <p style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, color: 'var(--color-primary-400)' }}>
              {stats.submitted + stats.verified + stats.correctionRequired + stats.resubmitted}
            </p>
          </Card>
          <Card className="stat-card-enhanced" style={{ padding: '1.25rem' }}>
            <h3 style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', margin: '0 0 0.5rem' }}>Pending</h3>
            <p style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>{stats.notStarted}</p>
          </Card>
        </div>
      )}

      <DataTable 
        columns={columns}
        data={filteredResponses}
        loading={loading}
        searchPlaceholder="Search student name or email..."
        searchValue={search}
        onSearchChange={setSearch}
      />
    </motion.div>
  );
};

export default FormResponses;
