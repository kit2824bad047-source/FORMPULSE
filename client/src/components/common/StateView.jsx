import React from 'react';
import { motion } from 'framer-motion';
import { Button } from './Button';
import { AlertTriangle, Inbox, ServerCrash, RefreshCw } from 'lucide-react';

export const StateView = ({
  type = 'empty', // 'empty' | 'error'
  title,
  message,
  actionText,
  onAction,
  icon: CustomIcon
}) => {
  const Icon = CustomIcon || (type === 'error' ? AlertTriangle : Inbox);
  
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="ds-state-view"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '4rem 2rem',
        textAlign: 'center',
        background: 'var(--color-bg-surface)',
        borderRadius: 'var(--radius-lg)',
        border: '1px dashed var(--color-border-subtle)',
        maxWidth: '600px',
        margin: '0 auto',
        width: '100%'
      }}
    >
      <div 
        style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          background: type === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(255, 255, 255, 0.05)',
          color: type === 'error' ? 'var(--color-error-text)' : 'var(--color-text-muted)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '1.5rem'
        }}
      >
        <Icon size={32} />
      </div>
      
      <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', color: 'var(--color-text-primary)' }}>
        {title || (type === 'error' ? 'Something went wrong' : 'Nothing to see here')}
      </h3>
      
      <p style={{ margin: '0 0 1.5rem', color: 'var(--color-text-secondary)', fontSize: '0.95rem', maxWidth: '400px' }}>
        {message}
      </p>

      {onAction && actionText && (
        <Button 
          variant={type === 'error' ? 'outline' : 'primary'} 
          onClick={onAction}
        >
          {type === 'error' ? <RefreshCw size={16} style={{ marginRight: '0.5rem' }} /> : null}
          {actionText}
        </Button>
      )}
    </motion.div>
  );
};

export const SkeletonLoader = ({ count = 3, type = 'card' }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
      {Array.from({ length: count }).map((_, i) => (
        <div 
          key={i} 
          className="skeleton-loader" 
          style={{ 
            height: type === 'card' ? '120px' : '40px', 
            borderRadius: 'var(--radius-md)' 
          }} 
        />
      ))}
    </div>
  );
};
