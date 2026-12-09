import React from 'react';

/**
 * Renders the form as students will see it.
 * All fields are read-only display; no real submission happens here.
 */
const FormPreview = ({ form, onClose }) => {
  const renderField = (field) => {
    const label = (
      <label>
        {field.label}
        {field.required && <span className="required-star">*</span>}
      </label>
    );

    switch (field.type) {
      case 'short_text':
      case 'email':
        return (
          <div className="preview-field" key={field._id || field.label}>
            {label}
            <input type={field.type === 'email' ? 'email' : 'text'} placeholder="Your answer" readOnly />
          </div>
        );
      case 'long_text':
        return (
          <div className="preview-field" key={field._id || field.label}>
            {label}
            <textarea placeholder="Your answer" readOnly />
          </div>
        );
      case 'number':
        return (
          <div className="preview-field" key={field._id || field.label}>
            {label}
            <input type="number" placeholder="0" readOnly />
          </div>
        );
      case 'date':
        return (
          <div className="preview-field" key={field._id || field.label}>
            {label}
            <input type="date" readOnly />
          </div>
        );
      case 'dropdown':
        return (
          <div className="preview-field" key={field._id || field.label}>
            {label}
            <select defaultValue="">
              <option value="" disabled>Select an option</option>
              {field.options.map((opt, i) => (
                <option key={i} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
        );
      case 'radio':
        return (
          <div className="preview-field" key={field._id || field.label}>
            {label}
            <div className="preview-radio-group">
              {field.options.map((opt, i) => (
                <label key={i}>
                  <input type="radio" name={field.label} value={opt} readOnly /> {opt}
                </label>
              ))}
            </div>
          </div>
        );
      case 'checkbox':
        return (
          <div className="preview-field" key={field._id || field.label}>
            {label}
            <div className="preview-checkbox-group">
              {field.options.map((opt, i) => (
                <label key={i}>
                  <input type="checkbox" value={opt} readOnly /> {opt}
                </label>
              ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="form-preview-overlay">
      <div className="form-preview-modal">
        <h2>{form.title || 'Untitled Form'}</h2>
        {form.description && <p className="preview-desc">{form.description}</p>}

        {form.fields.length === 0 ? (
          <p style={{ color: '#64748b', textAlign: 'center', padding: '2rem 0' }}>
            No fields added yet. Add fields in the builder to see a preview.
          </p>
        ) : (
          form.fields.map(renderField)
        )}

        <div className="preview-actions">
          <button className="btn-sm" onClick={onClose}>Close Preview</button>
        </div>
      </div>
    </div>
  );
};

export default FormPreview;
