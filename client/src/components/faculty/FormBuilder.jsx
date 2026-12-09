import React, { useState, useEffect } from 'react';
import { createForm, updateForm, publishForm } from '../../services/formService';
import FormPreview from './FormPreview';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { ConfirmModal } from '../common/ConfirmModal';
import { 
  Type, AlignLeft, Hash, Mail, Calendar, List, CircleDot, CheckSquare, 
  Trash2, Settings, Eye, Save, Send, ChevronLeft, ArrowUp, ArrowDown, GripVertical, Phone, Link2, Zap, Shield, Wand2
} from 'lucide-react';

const FIELD_TYPES = [
  { value: 'short_text', label: 'Short Text', icon: Type, desc: 'Single line text input' },
  { value: 'long_text', label: 'Long Text', icon: AlignLeft, desc: 'Multi-line textarea' },
  { value: 'number', label: 'Number', icon: Hash, desc: 'Numeric input only' },
  { value: 'email', label: 'Email', icon: Mail, desc: 'Email address format' },
  { value: 'phone', label: 'Phone', icon: Phone, desc: 'Phone number format' },
  { value: 'url', label: 'Website/URL', icon: Link2, desc: 'Valid web address' },
  { value: 'date', label: 'Date', icon: Calendar, desc: 'Date picker' },
  { value: 'dropdown', label: 'Dropdown', icon: List, desc: 'Select from list' },
  { value: 'radio', label: 'Radio Choice', icon: CircleDot, desc: 'Single choice list' },
  { value: 'checkbox', label: 'Checkbox', icon: CheckSquare, desc: 'Multiple choice list' },
];

const PRESETS = [
  { value: '', label: 'None' },
  { value: 'indian_mobile', label: 'Indian Mobile (10 digits)' },
  { value: 'register_number', label: 'Register Number (Alphanumeric)' },
  { value: 'cgpa', label: 'CGPA (0-10)' },
  { value: 'percentage', label: 'Percentage (0-100)' },
  { value: 'pin_code', label: 'PIN Code (6 digits)' },
  { value: 'year_of_study', label: 'Year of Study (1-4)' },
  { value: 'name', label: 'Name Format' },
  { value: 'url', label: 'URL Format' },
  { value: 'aadhaar_like', label: '12 Digit ID' },
  { value: 'email_domain', label: 'Specific Email Domains' }
];

const PREFILL_KEYS = [
  { value: '', label: 'None' },
  { value: 'name', label: 'Student Name' },
  { value: 'email', label: 'Email Address' },
  { value: 'registerNumber', label: 'Register Number' },
  { value: 'phone', label: 'Phone Number' },
  { value: 'department', label: 'Department' },
  { value: 'year', label: 'Year' },
  { value: 'section', label: 'Section' },
  { value: 'batch', label: 'Batch' }
];

const OPTION_TYPES = ['dropdown', 'radio', 'checkbox'];

let _fieldCounter = 0;
const nextTempId = () => `field_${++_fieldCounter}_${Date.now()}`;

const emptyField = (type = 'short_text') => ({
  _tempId: nextTempId(),
  label: 'New Field',
  type,
  required: false,
  options: OPTION_TYPES.includes(type) ? ['Option 1'] : [],
  placeholder: '',
  helpText: '',
  prefillKey: null,
  lockPrefilled: false,
  reuseKey: '',
  reusable: false,
  sensitive: false,
  unique: false,
  validation: {}
});

const FormBuilder = ({ existingForm, onBack, onSaved }) => {
  const [title, setTitle] = useState(existingForm?.title || '');
  const [description, setDescription] = useState(existingForm?.description || '');
  const [showPublishModal, setShowPublishModal] = useState(false);
  
  const [fields, setFields] = useState(() =>
    existingForm?.fields?.map((f) => ({ 
      ...f, 
      _tempId: f._id || nextTempId(),
      validation: f.validation || {} 
    })) ?? []
  );
  
  const [selectedFieldId, setSelectedFieldId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [newOptionText, setNewOptionText] = useState('');

  // Sidebar collapsible sections
  const [openSections, setOpenSections] = useState({ basics: true, autofill: false, validation: false, data: false });

  const toggleSection = (sec) => setOpenSections(prev => ({...prev, [sec]: !prev[sec]}));

  const isEditable = !existingForm || existingForm.status === 'draft';

  useEffect(() => {
    if (fields.length > 0 && !selectedFieldId) {
      setSelectedFieldId(fields[0]._tempId);
    }
  }, [fields, selectedFieldId]);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const addField = (type, overrides = {}) => {
    if (!isEditable) return;
    const newF = { ...emptyField(type), ...overrides };
    setFields((prev) => [...prev, newF]);
    setSelectedFieldId(newF._tempId);
  };

  const addCommonField = (preset) => {
    switch (preset) {
      case 'name': addField('short_text', { label: 'Full Name', required: true, prefillKey: 'name', lockPrefilled: true, validation: { preset: 'name' } }); break;
      case 'reg_no': addField('short_text', { label: 'Register Number', required: true, prefillKey: 'registerNumber', lockPrefilled: true, unique: true, validation: { preset: 'register_number' } }); break;
      case 'email': addField('email', { label: 'Email Address', required: true, prefillKey: 'email' }); break;
      case 'mobile': addField('phone', { label: 'Mobile Number', required: true, prefillKey: 'phone', validation: { preset: 'indian_mobile' } }); break;
      case 'dept': addField('short_text', { label: 'Department', required: true, prefillKey: 'department', lockPrefilled: true }); break;
      case 'cgpa': addField('number', { label: 'CGPA', required: true, reuseKey: 'cgpa', reusable: true, validation: { preset: 'cgpa' } }); break;
    }
  };

  const updateField = (tempId, changes) => {
    if (!isEditable) return;
    setFields((prev) => prev.map((f) => {
      if (f._tempId === tempId) {
        if (changes.validation) {
          return { ...f, validation: { ...f.validation, ...changes.validation } };
        }
        return { ...f, ...changes };
      }
      return f;
    }));
  };

  const removeField = (tempId) => {
    if (!isEditable) return;
    setFields((prev) => prev.filter((f) => f._tempId !== tempId));
    if (selectedFieldId === tempId) setSelectedFieldId(null);
  };

  const moveField = (index, direction) => {
    if (!isEditable) return;
    const newFields = [...fields];
    if (direction === 'up' && index > 0) {
      [newFields[index - 1], newFields[index]] = [newFields[index], newFields[index - 1]];
    } else if (direction === 'down' && index < fields.length - 1) {
      [newFields[index + 1], newFields[index]] = [newFields[index], newFields[index + 1]];
    }
    setFields(newFields);
  };

  const addOption = (tempId) => {
    if (!isEditable || !newOptionText.trim()) return;
    const field = fields.find((f) => f._tempId === tempId);
    if (!field) return;
    updateField(tempId, { options: [...field.options, newOptionText.trim()] });
    setNewOptionText('');
  };

  const removeOption = (tempId, optionIndex) => {
    if (!isEditable) return;
    const field = fields.find((f) => f._tempId === tempId);
    if (!field) return;
    updateField(tempId, { options: field.options.filter((_, i) => i !== optionIndex) });
  };

  const buildPayload = () => ({
    title: title.trim(),
    description: description.trim(),
    fields: fields.map(({ _tempId, ...rest }) => rest),
  });

  const handleSaveDraft = async () => {
    if (!title.trim()) return showFeedback('error', 'Form title is required');
    setSaving(true);
    try {
      let res;
      if (existingForm?._id) res = await updateForm(existingForm._id, buildPayload());
      else res = await createForm(buildPayload());
      
      if (res.success) {
        showFeedback('success', 'Draft saved successfully!');
        onSaved(res.data);
      }
    } catch (err) {
      showFeedback('error', err.message || 'Failed to save draft');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!title.trim()) return showFeedback('error', 'Form title is required');
    if (fields.length === 0) return showFeedback('error', 'Please add at least one field');
    
    const invalidOptionField = fields.find(f => OPTION_TYPES.includes(f.type) && f.options.length < 2);
    if (invalidOptionField) {
      setSelectedFieldId(invalidOptionField._tempId);
      return showFeedback('error', `Field "${invalidOptionField.label}" requires at least 2 options`);
    }

    setShowPublishModal(true);
  };

  const confirmPublish = async () => {
    setShowPublishModal(false);
    setPublishing(true);
    try {
      let formId = existingForm?._id;
      if (!formId) {
        const draftRes = await createForm(buildPayload());
        if (!draftRes.success) throw new Error(draftRes.message);
        formId = draftRes.data._id;
        onSaved(draftRes.data);
      } else {
        await updateForm(formId, buildPayload());
      }
      
      const pubRes = await publishForm(formId);
      if (pubRes.success) {
        showFeedback('success', 'Form published successfully!');
        onSaved(pubRes.data);
        setTimeout(onBack, 1500);
      }
    } catch (err) {
      showFeedback('error', err.message || 'Failed to publish');
    } finally {
      setPublishing(false);
    }
  };

  const selectedField = fields.find(f => f._tempId === selectedFieldId);

  const renderDummyInput = (field) => {
    switch (field.type) {
      case 'long_text': return <div className="dummy-input textarea">{field.placeholder || 'Long text answer...'}</div>;
      case 'dropdown': return <div className="dummy-input select">{field.placeholder || 'Select an option...'}</div>;
      case 'radio':
      case 'checkbox':
        return (
          <div className="dummy-options-list">
            {field.options.length === 0 ? <span style={{color: 'var(--color-text-muted)'}}>No options added</span> : null}
            {field.options.map((opt, i) => (
              <div key={i} className="dummy-option">
                <div className={`dummy-${field.type}-icon`} />
                <span>{opt}</span>
              </div>
            ))}
          </div>
        );
      default: return <div className="dummy-input">{field.placeholder || 'Short answer...'}</div>;
    }
  };

  return (
    <div className="builder-layout">
      {/* Top Header */}
      <header className="builder-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="builder-back-btn" onClick={onBack}><ChevronLeft size={20} /> Back</button>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{existingForm?._id ? (isEditable ? 'Edit Form' : 'View Form') : 'Create New Form'}</h2>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{isEditable ? 'Changes are unsaved' : 'Read-only mode'}</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Button variant="outline" size="sm" onClick={() => setShowPreview(true)}>
            <Eye size={16} style={{ marginRight: '0.5rem' }} /> Preview
          </Button>
          {isEditable && (
            <>
              <Button variant="secondary" size="sm" onClick={handleSaveDraft} isLoading={saving} disabled={saving || publishing}>
                <Save size={16} style={{ marginRight: '0.5rem' }} /> Save Draft
              </Button>
              {(!existingForm || existingForm.status === 'draft') && (
                <Button variant="primary" size="sm" onClick={handlePublish} isLoading={publishing} disabled={saving || publishing}>
                  <Send size={16} style={{ marginRight: '0.5rem' }} /> Publish
                </Button>
              )}
            </>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <div className="builder-workspace">
        <AnimatePresence>
          {feedback && (
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className={`builder-alert builder-alert-${feedback.type}`}>
              {feedback.message}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Left Panel: Elements */}
        <aside className="builder-sidebar-left">
          <div className="sidebar-section">
            <h3 className="sidebar-title"><Wand2 size={16}/> Common Fields</h3>
            <div className="elements-grid" style={{ gridTemplateColumns: '1fr', gap: '0.5rem', marginBottom: '1.5rem' }}>
              <button className="element-btn quick-btn" onClick={() => addCommonField('name')} disabled={!isEditable}>Full Name</button>
              <button className="element-btn quick-btn" onClick={() => addCommonField('reg_no')} disabled={!isEditable}>Register Number</button>
              <button className="element-btn quick-btn" onClick={() => addCommonField('email')} disabled={!isEditable}>Email</button>
              <button className="element-btn quick-btn" onClick={() => addCommonField('mobile')} disabled={!isEditable}>Mobile</button>
              <button className="element-btn quick-btn" onClick={() => addCommonField('dept')} disabled={!isEditable}>Department</button>
              <button className="element-btn quick-btn" onClick={() => addCommonField('cgpa')} disabled={!isEditable}>CGPA</button>
            </div>
            
            <h3 className="sidebar-title">Form Elements</h3>
            <div className="elements-grid">
              {FIELD_TYPES.map((t) => (
                <button key={t.value} className="element-btn" onClick={() => addField(t.value)} disabled={!isEditable}>
                  <t.icon size={20} className="element-icon" />
                  <span className="element-label">{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Center Canvas */}
        <main className="builder-canvas-area">
          <div className="canvas-content">
            
            <Card className={`canvas-block canvas-header-block ${!selectedFieldId ? 'selected' : ''}`} onClick={() => setSelectedFieldId(null)}>
              <input 
                className="canvas-title-input" 
                placeholder="Form Title *" 
                value={title} 
                onChange={e => setTitle(e.target.value)} 
                disabled={!isEditable}
                maxLength={200}
              />
              <textarea 
                className="canvas-desc-input" 
                placeholder="Form Description (optional)" 
                value={description} 
                onChange={e => setDescription(e.target.value)} 
                disabled={!isEditable}
                maxLength={1000}
              />
            </Card>

            <AnimatePresence>
              {fields.map((field, index) => {
                const isSelected = selectedFieldId === field._tempId;
                const FieldIcon = FIELD_TYPES.find(t => t.value === field.type)?.icon || Type;

                return (
                  <motion.div 
                    key={field._tempId}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Card 
                      className={`canvas-block canvas-field-block ${isSelected ? 'selected' : ''}`} 
                      onClick={() => setSelectedFieldId(field._tempId)}
                    >
                      {isSelected && (
                         <div className="field-active-indicator" />
                      )}
                      
                      <div className="field-block-content">
                        <div className="field-block-header">
                          <label className="field-block-label">
                            {field.label || 'Untitled Field'}
                            {field.required && <span className="req-star">*</span>}
                            
                            {/* Badges */}
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                              {field.prefillKey && <span className="canvas-badge autofill">Auto-fill: {field.prefillKey} {field.lockPrefilled && '(Locked)'}</span>}
                              {field.validation?.preset && <span className="canvas-badge valid">Check: {field.validation.preset}</span>}
                              {field.unique && <span className="canvas-badge unique">Unique</span>}
                              {field.reusable && <span className="canvas-badge reuse">Reusable</span>}
                            </div>
                          </label>
                          <div className="field-block-type">
                             <FieldIcon size={14} /> <span>{FIELD_TYPES.find(t => t.value === field.type)?.label}</span>
                          </div>
                        </div>
                        
                        {field.helpText && <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '0.5rem' }}>{field.helpText}</div>}
                        
                        <div className="field-block-preview">
                          {renderDummyInput(field)}
                        </div>
                      </div>

                      {isEditable && (
                        <div className="field-controls">
                          <button onClick={(e) => { e.stopPropagation(); moveField(index, 'up'); }} disabled={index === 0} title="Move Up"><ArrowUp size={16} /></button>
                          <button onClick={(e) => { e.stopPropagation(); moveField(index, 'down'); }} disabled={index === fields.length - 1} title="Move Down"><ArrowDown size={16} /></button>
                          <div className="control-divider" />
                          <button className="danger" onClick={(e) => { e.stopPropagation(); removeField(field._tempId); }} title="Delete Field"><Trash2 size={16} /></button>
                        </div>
                      )}
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            
            {fields.length === 0 && (
              <div className="empty-canvas">
                <GripVertical size={48} className="empty-canvas-icon" />
                <p>Your form is empty.</p>
                <span>Add fields from the left panel.</span>
              </div>
            )}
          </div>
        </main>

        {/* Right Panel: Properties */}
        <aside className="builder-sidebar-right">
          <div className="sidebar-section">
            <h3 className="sidebar-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Settings size={18} /> Properties
            </h3>
            
            {!selectedField ? (
              <div className="properties-empty">
                <p>Select a field on the canvas to edit its properties.</p>
              </div>
            ) : (
              <motion.div key={selectedField._tempId} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="properties-form">
                
                {/* section: BASICS */}
                <div className="prop-section-header" onClick={() => toggleSection('basics')}>
                  <span className="prop-section-title">Basics</span>
                  <ChevronLeft size={16} style={{ transform: openSections.basics ? 'rotate(-90deg)' : 'rotate(0deg)', transition: '0.2s' }} />
                </div>
                {openSections.basics && (
                  <div className="prop-section-content">
                    <div className="prop-group">
                      <label className="prop-label">Field Label</label>
                      <input className="prop-input" type="text" value={selectedField.label} onChange={e => updateField(selectedField._tempId, { label: e.target.value })} disabled={!isEditable} />
                    </div>
                    <div className="prop-group">
                      <label className="prop-label">Field Type</label>
                      <select className="prop-input select" value={selectedField.type} onChange={e => updateField(selectedField._tempId, { type: e.target.value, options: OPTION_TYPES.includes(e.target.value) ? ['Option 1'] : [] })} disabled={!isEditable}>
                        {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                    <div className="prop-group">
                      <label className="prop-label">Placeholder text</label>
                      <input className="prop-input" type="text" value={selectedField.placeholder || ''} onChange={e => updateField(selectedField._tempId, { placeholder: e.target.value })} disabled={!isEditable} />
                    </div>
                    <div className="prop-group">
                      <label className="prop-label">Help text (instructions)</label>
                      <input className="prop-input" type="text" value={selectedField.helpText || ''} onChange={e => updateField(selectedField._tempId, { helpText: e.target.value })} disabled={!isEditable} />
                    </div>
                    <div className="prop-group toggle-group">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div><label className="prop-label" style={{ margin: 0 }}>Required</label><span className="prop-hint">User must fill this out</span></div>
                        <label className="ds-switch">
                          <input type="checkbox" checked={selectedField.required} onChange={e => updateField(selectedField._tempId, { required: e.target.checked })} disabled={!isEditable} />
                          <span className="ds-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {OPTION_TYPES.includes(selectedField.type) && (
                  <div className="prop-group" style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid var(--color-border-subtle)' }}>
                    <label className="prop-label">Options</label>
                    <span className="prop-hint" style={{ marginBottom: '0.75rem', display: 'block' }}>Requires at least 2 options</span>
                    
                    <div className="options-editor-list">
                      <AnimatePresence>
                        {selectedField.options.map((opt, i) => (
                          <motion.div key={i} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="option-edit-item">
                            <span className="option-text">{opt}</span>
                            {isEditable && (
                              <button className="option-del-btn" onClick={() => removeOption(selectedField._tempId, i)}><Trash2 size={14} /></button>
                            )}
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>

                    {isEditable && (
                      <div className="option-add-row" style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem' }}>
                        <input 
                          className="prop-input" placeholder="New option name" value={newOptionText} 
                          onChange={e => setNewOptionText(e.target.value)} 
                          onKeyDown={e => e.key === 'Enter' && addOption(selectedField._tempId)} 
                        />
                        <Button variant="secondary" onClick={() => addOption(selectedField._tempId)} disabled={!newOptionText.trim()}>Add</Button>
                      </div>
                    )}
                  </div>
                )}

                {/* section: AUTO-FILL */}
                <div className="prop-section-header" onClick={() => toggleSection('autofill')} style={{ marginTop: '1rem' }}>
                  <span className="prop-section-title"><Zap size={14} style={{ marginRight: 6 }}/> Auto-fill</span>
                  <ChevronLeft size={16} style={{ transform: openSections.autofill ? 'rotate(-90deg)' : 'rotate(0deg)', transition: '0.2s' }} />
                </div>
                {openSections.autofill && (
                  <div className="prop-section-content">
                    <div className="prop-group">
                      <label className="prop-label">Fill from student profile</label>
                      <select className="prop-input select" value={selectedField.prefillKey || ''} onChange={e => updateField(selectedField._tempId, { prefillKey: e.target.value || null })} disabled={!isEditable}>
                        {PREFILL_KEYS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                    {selectedField.prefillKey && (
                      <div className="prop-group toggle-group">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div><label className="prop-label" style={{ margin: 0 }}>Lock prefilled value</label><span className="prop-hint">Students cannot edit this</span></div>
                          <label className="ds-switch">
                            <input type="checkbox" checked={selectedField.lockPrefilled} onChange={e => updateField(selectedField._tempId, { lockPrefilled: e.target.checked })} disabled={!isEditable} />
                            <span className="ds-slider"></span>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* section: VALIDATION */}
                <div className="prop-section-header" onClick={() => toggleSection('validation')} style={{ marginTop: '1rem' }}>
                  <span className="prop-section-title"><CheckSquare size={14} style={{ marginRight: 6 }}/> Validation</span>
                  <ChevronLeft size={16} style={{ transform: openSections.validation ? 'rotate(-90deg)' : 'rotate(0deg)', transition: '0.2s' }} />
                </div>
                {openSections.validation && (
                  <div className="prop-section-content">
                    <div className="prop-group">
                      <label className="prop-label">Validation Preset</label>
                      <select className="prop-input select" value={selectedField.validation?.preset || ''} onChange={e => updateField(selectedField._tempId, { validation: { preset: e.target.value || null } })} disabled={!isEditable}>
                        {PRESETS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>

                    {(selectedField.type === 'short_text' || selectedField.type === 'long_text') && (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <div className="prop-group">
                          <label className="prop-label">Min Length</label>
                          <input className="prop-input" type="number" value={selectedField.validation?.minLength || ''} onChange={e => updateField(selectedField._tempId, { validation: { minLength: e.target.value ? Number(e.target.value) : null } })} disabled={!isEditable} />
                        </div>
                        <div className="prop-group">
                          <label className="prop-label">Max Length</label>
                          <input className="prop-input" type="number" value={selectedField.validation?.maxLength || ''} onChange={e => updateField(selectedField._tempId, { validation: { maxLength: e.target.value ? Number(e.target.value) : null } })} disabled={!isEditable} />
                        </div>
                      </div>
                    )}
                    
                    {selectedField.type === 'number' && (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <div className="prop-group">
                          <label className="prop-label">Min Value</label>
                          <input className="prop-input" type="number" value={selectedField.validation?.min || ''} onChange={e => updateField(selectedField._tempId, { validation: { min: e.target.value ? Number(e.target.value) : null } })} disabled={!isEditable} />
                        </div>
                        <div className="prop-group">
                          <label className="prop-label">Max Value</label>
                          <input className="prop-input" type="number" value={selectedField.validation?.max || ''} onChange={e => updateField(selectedField._tempId, { validation: { max: e.target.value ? Number(e.target.value) : null } })} disabled={!isEditable} />
                        </div>
                      </div>
                    )}

                    <div className="prop-group">
                      <label className="prop-label">Regex Pattern</label>
                      <input className="prop-input" type="text" placeholder="^pattern$" value={selectedField.validation?.pattern || ''} onChange={e => updateField(selectedField._tempId, { validation: { pattern: e.target.value } })} disabled={!isEditable} />
                    </div>
                  </div>
                )}

                {/* section: DATA HANDLING */}
                <div className="prop-section-header" onClick={() => toggleSection('data')} style={{ marginTop: '1rem' }}>
                  <span className="prop-section-title"><Shield size={14} style={{ marginRight: 6 }}/> Data Handling</span>
                  <ChevronLeft size={16} style={{ transform: openSections.data ? 'rotate(-90deg)' : 'rotate(0deg)', transition: '0.2s' }} />
                </div>
                {openSections.data && (
                  <div className="prop-section-content">
                    <div className="prop-group toggle-group">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div><label className="prop-label" style={{ margin: 0 }}>Must be unique</label><span className="prop-hint">No duplicates across students</span></div>
                        <label className="ds-switch">
                          <input type="checkbox" checked={selectedField.unique} onChange={e => updateField(selectedField._tempId, { unique: e.target.checked })} disabled={!isEditable} />
                          <span className="ds-slider"></span>
                        </label>
                      </div>
                    </div>
                    
                    <div className="prop-group toggle-group">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div><label className="prop-label" style={{ margin: 0 }}>Remember answer</label><span className="prop-hint">Prefills future forms</span></div>
                        <label className="ds-switch">
                          <input type="checkbox" checked={selectedField.reusable} onChange={e => updateField(selectedField._tempId, { reusable: e.target.checked })} disabled={!isEditable} />
                          <span className="ds-slider"></span>
                        </label>
                      </div>
                    </div>
                    
                    {selectedField.reusable && (
                      <div className="prop-group">
                        <label className="prop-label">Reuse Key (e.g. 'cgpa')</label>
                        <input className="prop-input" type="text" value={selectedField.reuseKey || ''} onChange={e => updateField(selectedField._tempId, { reuseKey: e.target.value })} disabled={!isEditable} />
                      </div>
                    )}

                    <div className="prop-group toggle-group">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div><label className="prop-label" style={{ margin: 0, color: 'var(--amber)' }}>Sensitive data</label><span className="prop-hint">Never caches or reuses</span></div>
                        <label className="ds-switch">
                          <input type="checkbox" checked={selectedField.sensitive} onChange={e => updateField(selectedField._tempId, { sensitive: e.target.checked })} disabled={!isEditable} />
                          <span className="ds-slider"></span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
                
              </motion.div>
            )}
          </div>
        </aside>
      </div>

      {showPreview && (
        <FormPreview
          form={{ title, description, fields }}
          onClose={() => setShowPreview(false)}
        />
      )}

      <ConfirmModal 
        isOpen={showPublishModal}
        title="Publish Form"
        message="Are you sure you want to publish this form? Students will be able to see and respond to it."
        confirmText="Publish"
        isDanger={false}
        onConfirm={confirmPublish}
        onCancel={() => setShowPublishModal(false)}
      />
    </div>
  );
};

export default FormBuilder;
