import React from 'react';
import './ui.css';

export const Button = ({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  fullWidth = false, 
  className = '', 
  isLoading = false,
  ...props 
}) => {
  const baseClass = 'ds-btn';
  const variantClass = `ds-btn-${variant}`;
  const sizeClass = `ds-btn-${size}`;
  const widthClass = fullWidth ? 'ds-btn-full' : '';
  const loadingClass = isLoading ? 'ds-btn-loading' : '';

  return (
    <button 
      className={`${baseClass} ${variantClass} ${sizeClass} ${widthClass} ${loadingClass} ${className}`.trim()}
      disabled={isLoading || props.disabled}
      {...props}
    >
      {isLoading && <span className="ds-spinner ds-spinner-sm" style={{ marginRight: '8px' }}></span>}
      {children}
    </button>
  );
};
