import React from 'react';
import './ui.css';

export const Badge = ({ children, variant = 'neutral', className = '' }) => {
  const variantClass = `ds-badge-${variant}`;
  
  return (
    <span className={`ds-badge ${variantClass} ${className}`.trim()}>
      {children}
    </span>
  );
};
