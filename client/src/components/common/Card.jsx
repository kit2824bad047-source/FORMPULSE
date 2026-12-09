import React from 'react';
import './ui.css';

export const Card = ({ children, className = '', padding = 'md', hoverable = false, ...props }) => {
  const paddingClass = `ds-card-p-${padding}`;
  const hoverClass = hoverable ? 'ds-card-hoverable' : '';
  
  return (
    <div className={`ds-card ${paddingClass} ${hoverClass} ${className}`.trim()} {...props}>
      {children}
    </div>
  );
};
