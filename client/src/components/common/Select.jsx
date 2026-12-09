import React from 'react';
import './ui.css';

export const Select = React.forwardRef(({ 
  label, 
  error, 
  helperText, 
  className = '', 
  fullWidth = true,
  options = [],
  ...props 
}, ref) => {
  const widthClass = fullWidth ? 'ds-input-full' : '';
  const errorClass = error ? 'ds-input-error' : '';

  return (
    <div className={`ds-input-wrapper ${widthClass} ${className}`.trim()}>
      {label && <label className="ds-label">{label}</label>}
      <select 
        ref={ref}
        className={`ds-input ds-select ${errorClass}`}
        {...props} 
      >
        {options.map((opt, i) => (
          <option key={i} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {error && <span className="ds-error-text">{error}</span>}
      {!error && helperText && <span className="ds-helper-text">{helperText}</span>}
    </div>
  );
});

Select.displayName = 'Select';
