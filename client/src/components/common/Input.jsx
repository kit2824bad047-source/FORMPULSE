import React from 'react';
import './ui.css';

export const Input = React.forwardRef(({ 
  label, 
  error, 
  helperText, 
  className = '', 
  fullWidth = true,
  ...props 
}, ref) => {
  const widthClass = fullWidth ? 'ds-input-full' : '';
  const errorClass = error ? 'ds-input-error' : '';

  return (
    <div className={`ds-input-wrapper ${widthClass} ${className}`.trim()}>
      {label && <label className="ds-label">{label}</label>}
      <input 
        ref={ref}
        className={`ds-input ${errorClass}`}
        {...props} 
      />
      {error && <span className="ds-error-text">{error}</span>}
      {!error && helperText && <span className="ds-helper-text">{helperText}</span>}
    </div>
  );
});

Input.displayName = 'Input';
