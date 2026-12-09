import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export const Toast = ({ 
  isVisible, 
  message, 
  type = 'info', 
  onClose,
  autoClose = true,
  duration = 4000
}) => {
  React.useEffect(() => {
    if (isVisible && autoClose && onClose) {
      const timer = setTimeout(onClose, duration);
      return () => clearTimeout(timer);
    }
  }, [isVisible, autoClose, duration, onClose]);

  const icons = {
    success: <CheckCircle2 size={18} />,
    error: <AlertCircle size={18} />,
    warning: <AlertTriangle size={18} />,
    info: <Info size={18} />
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          style={{
            position: 'fixed',
            top: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 9999,
            pointerEvents: 'auto'
          }}
        >
          <div className={`ds-alert ds-alert-${type}`} style={{ margin: 0, boxShadow: 'var(--shadow-lg)', display: 'flex', alignItems: 'center', gap: '0.75rem', paddingRight: onClose ? '2.5rem' : '1rem', position: 'relative', minWidth: '300px' }}>
            {icons[type]}
            <span style={{ fontWeight: 500 }}>{message}</span>
            {onClose && (
              <button 
                onClick={onClose}
                style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: 'inherit', opacity: 0.7, cursor: 'pointer', padding: '0.2rem' }}
              >
                <X size={16} />
              </button>
            )}
            
            {autoClose && (
              <motion.div 
                initial={{ width: '100%' }}
                animate={{ width: 0 }}
                transition={{ duration: duration / 1000, ease: "linear" }}
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  height: '3px',
                  background: 'currentColor',
                  opacity: 0.3,
                  borderBottomLeftRadius: 'var(--radius-md)'
                }}
              />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const useToast = () => {
  const [toastConfig, setToastConfig] = React.useState(null);

  const showToast = React.useCallback((type, message) => {
    setToastConfig({ type, message, id: Date.now() });
  }, []);

  const hideToast = React.useCallback(() => {
    setToastConfig(null);
  }, []);

  const ToastComponent = React.useCallback(() => {
    if (!toastConfig) return null;
    return (
      <Toast 
        key={toastConfig.id}
        isVisible={!!toastConfig} 
        message={toastConfig.message} 
        type={toastConfig.type} 
        onClose={hideToast} 
      />
    );
  }, [toastConfig, hideToast]);

  return { showToast, hideToast, ToastComponent };
};
