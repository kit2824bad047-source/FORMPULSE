import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { saveSubmission, getStudentSubmission, getFormPrefill } from '../../services/submissionService';
import { validateAnswer, validateSubmission } from '../../utils/fieldValidation';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { ConfirmModal } from '../common/ConfirmModal';
import { ChevronLeft, Save, Send, AlertCircle, CheckCircle2, Info, Clock, Calendar, AlertTriangle, Lock, CloudOff, RefreshCw } from 'lucide-react';
import '../../pages/dashboards/Student.css';

const StudentFormFiller = ({ assignment, onBack, onComplete }) => {
  const form      = assignment.form;
  const isPastDue = assignment.dueDate && new Date(assignment.dueDate) < new Date();
  const isLocked  = ['Submitted', 'Resubmitted', 'Verified'].includes(assignment.status)
                 || form.status !== 'published'
                 || isPastDue;

  const [answers,        setAnswers]        = useState({});
  const [prefillInfo,    setPrefillInfo]    = useState({}); // { [fieldId]: { source, locked } }
  const [submissionData, setSubmissionData] = useState(null);
  const [loading,        setLoading]        = useState(true);
  const [submitting,     setSubmitting]     = useState(false);
  const [feedback,       setFeedback]       = useState(null);
  
  // Validation and focus states
  const [errors, setErrors] = useState({});
  const [focusedField, setFocusedField] = useState(null);
  const [showSuccessAnim, setShowSuccessAnim] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Autosave and sync states
  const [baseUpdatedAt, setBaseUpdatedAt] = useState(null);
  const [saveStatus, setSaveStatus] = useState(''); // 'Saving...', 'Saved at hh:mm', 'Offline', 'Conflict'
  const [conflictData, setConflictData] = useState(null); // The server draft that conflicted

  const typingTimeoutRef = useRef(null);
  const prevAnswersRef = useRef({});

  // Local storage key for this specific form and user
  const localDraftKey = `draft_${assignment.student}_${form._id}`;

  const showFeedback = useCallback((type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  }, []);

  const getLocalDraft = useCallback(() => {
    try {
      const data = localStorage.getItem(localDraftKey);
      if (data) return JSON.parse(data);
    } catch { /* ignore */ }
    return null;
  }, [localDraftKey]);

  const saveLocalDraft = useCallback((ans) => {
    if (isLocked) return;
    try {
      // Don't save sensitive fields locally
      const safeAns = { ...ans };
      form.fields.forEach(f => {
        if (f.sensitive) delete safeAns[f._id];
      });
      localStorage.setItem(localDraftKey, JSON.stringify({
        timestamp: Date.now(),
        answers: safeAns
      }));
    } catch { /* ignore */ }
  }, [form.fields, localDraftKey, isLocked]);

  const clearLocalDraft = useCallback(() => {
    localStorage.removeItem(localDraftKey);
  }, [localDraftKey]);

  const loadData = useCallback(async () => {
    try {
      // 1. Fetch prefill data
      let prefill = {};
      try {
        const pRes = await getFormPrefill(form._id);
        if (pRes.success && pRes.data?.values) prefill = pRes.data.values;
      } catch (err) { console.error('Prefill failed', err); }

      // 2. Fetch submission data
      const res = await getStudentSubmission(assignment._id);
      
      let loadedAns = {};
      let pInfo = {};

      // Apply prefill first
      Object.keys(prefill).forEach(fId => {
        loadedAns[fId] = prefill[fId].value;
        pInfo[fId] = { source: prefill[fId].source, locked: prefill[fId].locked };
      });

      let serverTime = null;

      // Apply server draft on top
      if (res.success && res.data) {
        setSubmissionData(res.data);
        serverTime = res.data.updatedAt;
        setBaseUpdatedAt(serverTime);
        
        if (res.data.answers && res.data.answers.length > 0) {
          res.data.answers.forEach((a) => {
            // Only override if it's not a strictly locked prefill (server enforces this anyway, but UI needs to match)
            if (!pInfo[a.fieldId]?.locked) {
              loadedAns[a.fieldId] = a.value;
            }
          });
        }
      }

      // 3. Local draft fallback logic
      const local = getLocalDraft();
      if (!isLocked && local && local.answers) {
        const localTime = local.timestamp;
        const serverMs = serverTime ? new Date(serverTime).getTime() : 0;
        
        // If local is newer than server by at least 2 seconds, ask user
        if (localTime > serverMs + 2000) {
          if (window.confirm("You have unsaved changes from a previous session on this device. Restore them?")) {
            Object.keys(local.answers).forEach(fId => {
              if (!pInfo[fId]?.locked) {
                loadedAns[fId] = local.answers[fId];
              }
            });
          } else {
            clearLocalDraft();
          }
        }
      }

      setAnswers(loadedAns);
      setPrefillInfo(pInfo);
      prevAnswersRef.current = loadedAns;

    } catch {
      showFeedback('error', 'Failed to load form data.');
    } finally {
      setLoading(false);
    }
  }, [assignment._id, form._id, isLocked, getLocalDraft, clearLocalDraft, showFeedback]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Execute Save (Handles both Draft and Submit)
  const executeSubmit = useCallback(async (action, answersToSave) => {
    if (isLocked) return;
    if (action === 'submit') {
      setShowConfirmModal(false);
      setSubmitting(true);
    } else {
      setSaveStatus('Saving...');
    }

    try {
      const formattedAnswers = Object.entries(answersToSave).map(([fieldId, value]) => ({ fieldId, value }));
      
      const res = await saveSubmission(assignment._id, formattedAnswers, action, baseUpdatedAt);
      
      if (res.success) {
        if (action === 'submit') {
          clearLocalDraft();
          setShowSuccessAnim(true);
          setTimeout(() => onComplete(), 2500);
        } else {
          const t = new Date();
          setSaveStatus(`Saved at ${t.getHours()}:${t.getMinutes().toString().padStart(2, '0')}`);
          if (res.data?.updatedAt) {
            setBaseUpdatedAt(res.data.updatedAt);
          }
          prevAnswersRef.current = answersToSave;
        }
      }
    } catch (err) {
      if (err.message?.includes('Conflict')) {
        setSaveStatus('Conflict');
        // err.response.data contains the server submission
      } else {
        setSaveStatus('Offline'); // or failed
      }
      if (action === 'submit') {
        showFeedback('error', err.message || 'An error occurred.');
      }
    } finally {
      if (action === 'submit') setSubmitting(false);
    }
  }, [assignment._id, baseUpdatedAt, isLocked, clearLocalDraft, onComplete, showFeedback]);

  // Autosave logic
  useEffect(() => {
    if (loading || isLocked || action === 'submit') return;
    
    // Check if anything actually changed
    const isDifferent = JSON.stringify(answers) !== JSON.stringify(prevAnswersRef.current);
    if (!isDifferent) return;

    saveLocalDraft(answers);

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    
    typingTimeoutRef.current = setTimeout(() => {
      executeSubmit('save_draft', answers);
    }, 2500);

    return () => clearTimeout(typingTimeoutRef.current);
  }, [answers, loading, isLocked, executeSubmit, saveLocalDraft]);

  // Save on tab close/unload
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      const isDifferent = JSON.stringify(answers) !== JSON.stringify(prevAnswersRef.current);
      if (isDifferent && !isLocked) {
        e.preventDefault();
        e.returnValue = '';
        saveLocalDraft(answers);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [answers, isLocked, saveLocalDraft]);

  // Calculate Progress
  const progress = useMemo(() => {
    if (!form.fields || form.fields.length === 0) return 0;
    const requiredFields = form.fields.filter(f => f.required);
    if (requiredFields.length === 0) {
      const filled = form.fields.filter(f => answers[f._id] !== undefined && answers[f._id] !== '').length;
      return Math.round((filled / form.fields.length) * 100);
    }
    let filledReq = 0;
    requiredFields.forEach(f => {
      const val = answers[f._id];
      if (val !== undefined && val !== '' && !(Array.isArray(val) && val.length === 0)) {
        filledReq++;
      }
    });
    return Math.round((filledReq / requiredFields.length) * 100);
  }, [form.fields, answers]);

  const handleInputChange = (field, value) => {
    if (isLocked || prefillInfo[field._id]?.locked) return;
    setAnswers((prev) => ({ ...prev, [field._id]: value }));
    if (errors[field._id]) {
      setErrors(prev => { const n = {...prev}; delete n[field._id]; return n; });
    }
  };

  const handleCheckboxChange = (field, option, checked) => {
    if (isLocked || prefillInfo[field._id]?.locked) return;
    setAnswers((prev) => {
      const current = Array.isArray(prev[field._id]) ? prev[field._id] : [];
      const updated = checked ? [...current, option] : current.filter(item => item !== option);
      if (errors[field._id] && updated.length > 0) {
        setErrors(errs => { const n = {...errs}; delete n[field._id]; return n; });
      }
      return { ...prev, [field._id]: updated };
    });
  };

  const handleBlur = (field) => {
    setFocusedField(null);
    if (isLocked) return;
    
    // Inline validation on blur
    const val = answers[field._id];
    if (val !== undefined && val !== '') {
      const { valid, error, isWarning } = validateAnswer(field, val, { isSubmit: false });
      if (!valid || isWarning) {
        setErrors(prev => ({ ...prev, [field._id]: error }));
      } else {
        setErrors(prev => { const n = {...prev}; delete n[field._id]; return n; });
      }
    }
    
    // immediate autosave on blur if changed
    if (JSON.stringify(answers) !== JSON.stringify(prevAnswersRef.current)) {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      executeSubmit('save_draft', answers);
    }
  };

  const handleSubmit = async () => {
    if (isLocked) return;
    
    // Full validation
    const { valid, errors: submitErrors } = validateSubmission(form, Object.entries(answers).map(([fieldId, value]) => ({fieldId, value})), { isSubmit: true });
    
    if (!valid) {
      const newErrMap = {};
      submitErrors.forEach(e => newErrMap[e.fieldId] = e.message);
      setErrors(newErrMap);
      showFeedback('error', 'Please fix the errors before submitting.');
      const firstErrorId = submitErrors[0].fieldId;
      const el = document.getElementById(`field-container-${firstErrorId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setShowConfirmModal(true);
  };

  const renderField = (field) => {
    const value = answers[field._id] !== undefined ? answers[field._id] : '';
    const hasError = !!errors[field._id];
    const baseInputClass = `ds-input form-filler-input ${hasError ? 'has-error' : ''}`;
    const pInfo = prefillInfo[field._id];
    const fieldLocked = isLocked || pInfo?.locked;

    const commonProps = {
      id: `field-${field._id}`,
      onFocus: () => setFocusedField(field._id),
      onBlur: () => handleBlur(field),
      disabled: fieldLocked,
      className: baseInputClass,
      'aria-invalid': hasError,
      'aria-describedby': hasError ? `err-${field._id}` : (field.helpText ? `help-${field._id}` : undefined),
      placeholder: field.placeholder || 'Type your answer here...',
    };

    // Add input modes for mobile friendly keyboards
    if (field.type === 'phone' || field.validation?.preset === 'indian_mobile' || field.validation?.preset === 'pin_code') {
      commonProps.inputMode = 'numeric';
    }

    switch (field.type) {
      case 'short_text':
      case 'email':
      case 'number':
      case 'phone':
      case 'url':
        return (
          <input
            {...commonProps}
            type={field.type === 'short_text' ? 'text' : (field.type === 'phone' ? 'tel' : field.type)}
            value={value}
            maxLength={field.validation?.maxLength}
            onChange={(e) => handleInputChange(field, e.target.value)}
          />
        );
      case 'long_text':
        return (
          <textarea
            {...commonProps}
            value={value}
            maxLength={field.validation?.maxLength}
            onChange={(e) => handleInputChange(field, e.target.value)}
            style={{ minHeight: '120px', resize: 'vertical' }}
          />
        );
      case 'date':
        return (
          <input
            {...commonProps}
            type="date"
            value={value ? new Date(value).toISOString().split('T')[0] : ''}
            min={field.validation?.minDate}
            max={field.validation?.maxDate}
            onChange={(e) => handleInputChange(field, e.target.value)}
          />
        );
      case 'dropdown':
        return (
          <select
            {...commonProps}
            value={value}
            onChange={(e) => handleInputChange(field, e.target.value)}
          >
            <option value="" disabled>Select an option</option>
            {field.options?.map((opt, i) => (
              <option key={i} value={opt}>{opt}</option>
            ))}
          </select>
        );
      case 'radio':
      case 'checkbox': {
        const isRadio = field.type === 'radio';
        const checkedArr = Array.isArray(value) ? value : [];
        return (
          <div className="options-grid" role="group" aria-labelledby={`label-${field._id}`}>
            {field.options?.map((opt, i) => {
              const isChecked = isRadio ? value === opt : checkedArr.includes(opt);
              return (
                <label 
                  key={i} 
                  className={`filler-option-label ${isChecked ? 'selected' : ''} ${fieldLocked ? 'locked' : ''} ${hasError ? 'error-border' : ''}`}
                >
                  <input
                    type={isRadio ? "radio" : "checkbox"}
                    name={`field_${field._id}`}
                    value={opt}
                    checked={isChecked}
                    onChange={(e) => isRadio 
                      ? handleInputChange(field, e.target.value)
                      : handleCheckboxChange(field, opt, e.target.checked)
                    }
                    disabled={fieldLocked}
                    onFocus={() => setFocusedField(field._id)}
                    onBlur={() => handleBlur(field)}
                    className="sr-only-input"
                  />
                  <div className={`custom-${isRadio ? 'radio' : 'checkbox'} ${isChecked ? 'checked' : ''}`} />
                  <span className="option-text">{opt}</span>
                </label>
              );
            })}
          </div>
        );
      }
      default:
        return <p className="text-red">Unsupported field type: {field.type}</p>;
    }
  };

  if (loading) return (
    <div className="filler-loading-container">
      <div className="skeleton-loader" style={{ height: '200px', marginBottom: '2rem' }}></div>
      <div className="skeleton-loader" style={{ height: '120px', marginBottom: '1.5rem' }}></div>
      <div className="skeleton-loader" style={{ height: '120px', marginBottom: '1.5rem' }}></div>
    </div>
  );

  if (showSuccessAnim) {
    return (
      <div className="success-anim-container">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15, stiffness: 200 }}
          className="success-anim-content"
        >
          <motion.div 
            initial={{ scale: 0 }} 
            animate={{ scale: 1 }} 
            transition={{ delay: 0.2, type: 'spring' }}
          >
            <CheckCircle2 size={80} className="text-green success-icon" />
          </motion.div>
          <h2>Form Submitted Successfully!</h2>
          <p>Your response has been securely recorded.</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="filler-wrapper">
      <div className="filler-sticky-header">
        <div className="filler-header-content">
          <button className="filler-back-btn" onClick={onBack} aria-label="Go back">
            <ChevronLeft size={20} /> <span className="hide-mobile">Back</span>
          </button>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {!isLocked && saveStatus && (
              <span className={`save-status-chip ${saveStatus.includes('Conflict') ? 'conflict' : saveStatus.includes('Offline') ? 'offline' : ''}`}>
                {saveStatus === 'Saving...' ? <RefreshCw size={14} className="spin" /> : 
                 saveStatus === 'Conflict' ? <AlertTriangle size={14} /> : 
                 saveStatus === 'Offline' ? <CloudOff size={14} /> : 
                 <CheckCircle2 size={14} />}
                {saveStatus}
              </span>
            )}
            <div className="progress-container" style={{ margin: 0, width: '150px' }}>
              <div className="progress-text">
                <span>Progress</span>
                <span className="progress-percent">{progress}%</span>
              </div>
              <div className="progress-track" aria-hidden="true">
                <motion.div 
                  className="progress-fill"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="filler-main-content">
        <AnimatePresence>
          {feedback && (
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className={`ds-alert ds-alert-${feedback.type} filler-alert`}>
              {feedback.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
              {feedback.message}
            </motion.div>
          )}
        </AnimatePresence>

        {isLocked && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="locked-banner">
            <Info size={20} />
            <div>
              <strong>Read-Only Mode: </strong>
              {assignment.status === 'Resubmitted' ? 'Your resubmission is awaiting faculty review.'
                : assignment.status === 'Verified' ? 'This submission has been verified.'
                : assignment.status === 'Submitted' ? 'Your submission is awaiting faculty review.'
                : isPastDue ? 'This assignment is past its due date.'
                : `This form is locked (${assignment.status}).`}
            </div>
          </motion.div>
        )}
        
        {saveStatus === 'Conflict' && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="locked-banner" style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--red)' }}>
            <AlertTriangle size={20} />
            <div>
              <strong>Sync Conflict: </strong>
              This draft was edited on another device. Please refresh the page to load the latest version.
            </div>
          </motion.div>
        )}

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="filler-header-card">
            <h1 className="filler-title">{form.title}</h1>
            {form.description && <p className="filler-desc">{form.description}</p>}
            
            <div className="filler-meta-info">
              <span>Assigned by {assignment.faculty?.name}</span>
              {assignment.dueDate && (
                <span className={`due-date ${isPastDue ? 'past-due' : ''}`}>
                  <Calendar size={14} /> Due: {new Date(assignment.dueDate).toLocaleString()}
                </span>
              )}
            </div>
          </Card>
        </motion.div>

        {submissionData?.reviewHistory?.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <Card className="filler-feedback-card">
              <h3><AlertTriangle size={18} /> Faculty Feedback</h3>
              <div className="feedback-list">
                {submissionData.reviewHistory.map((rev, i) => (
                  <div key={i} className={`feedback-item ${rev.action === 'Verified' ? 'verified' : 'correction'}`}>
                    <div className="feedback-item-header">
                      <strong>{rev.action}</strong>
                      <span>{new Date(rev.timestamp).toLocaleString()}</span>
                    </div>
                    {rev.comments && <div className="feedback-comments">&ldquo;{rev.comments}&rdquo;</div>}
                  </div>
                ))}
              </div>
            </Card>
          </motion.div>
        )}

        <div className="filler-fields-container">
          {form.fields?.map((field, index) => {
            const isFocused = focusedField === field._id;
            const hasError = !!errors[field._id];
            const pInfo = prefillInfo[field._id];
            
            return (
              <motion.div 
                id={`field-container-${field._id}`}
                key={field._id} 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }} 
                transition={{ delay: 0.2 + (index * 0.05) }}
                className={`filler-field-wrapper ${isFocused ? 'focused' : ''} ${hasError ? 'error' : ''}`}
              >
                <div className="field-card-indicator" />
                <div className="filler-field-content">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                    <label id={`label-${field._id}`} htmlFor={`field-${field._id}`} className="filler-field-label">
                      {field.label}
                      {field.required && <span className="req-asterisk" aria-hidden="true">*</span>}
                      {field.required && <span className="sr-only">(Required)</span>}
                    </label>
                    
                    {pInfo?.source && (
                      <div className="prefill-badge" title={pInfo.locked ? 'This value is locked and cannot be changed' : ''}>
                        {pInfo.locked && <Lock size={12} />}
                        Auto-filled from {pInfo.source === 'profile' ? 'profile' : 'previous form'}
                      </div>
                    )}
                  </div>

                  {field.helpText && <div id={`help-${field._id}`} className="field-help-text">{field.helpText}</div>}
                  
                  <div className="filler-input-area">
                    {renderField(field)}
                    
                    {field.validation?.maxLength && (
                       <div className="char-counter">
                         {String(answers[field._id] || '').length} / {field.validation.maxLength}
                       </div>
                    )}
                  </div>
                  
                  <AnimatePresence>
                    {hasError && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0, marginTop: 0 }}
                        animate={{ opacity: 1, height: 'auto', marginTop: '0.5rem' }}
                        exit={{ opacity: 0, height: 0, marginTop: 0 }}
                        id={`err-${field._id}`}
                        className="filler-error-msg"
                        role="alert"
                      >
                        <AlertCircle size={14} /> {errors[field._id]}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </div>

        {!isLocked && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            transition={{ delay: 0.5 }}
            className="filler-actions"
          >
            <Button 
              variant="outline" 
              size="lg" 
              onClick={() => {
                if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                executeSubmit('save_draft', answers);
              }} 
              disabled={submitting || saveStatus === 'Conflict'}
              className="action-btn draft-btn"
            >
              <Save size={18} /> Save Draft
            </Button>
            <Button 
              variant="primary" 
              size="lg" 
              onClick={handleSubmit} 
              isLoading={submitting}
              disabled={submitting || saveStatus === 'Conflict'}
              className="action-btn submit-btn"
            >
              {assignment.status === 'Correction Required' ? 'Submit Corrections' : 'Submit Form'} <Send size={18} style={{ marginLeft: '0.5rem' }} />
            </Button>
          </motion.div>
        )}
      </div>

      <ConfirmModal 
        isOpen={showConfirmModal}
        title="Submit Form"
        message="Are you sure you want to submit? Once submitted, you may not be able to edit your answers unless the faculty requests corrections."
        confirmText="Submit"
        isDanger={false}
        onConfirm={() => executeSubmit('submit', answers)}
        onCancel={() => setShowConfirmModal(false)}
      />
    </div>
  );
};

export default StudentFormFiller;
