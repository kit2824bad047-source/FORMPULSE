import React from 'react';
import FormPreview from '../faculty/FormPreview';

// For Step 07, the actual form submission is out of scope.
// So we just render the FormPreview in a read-only state.
const StudentFormView = ({ assignment, onBack }) => {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
        <button 
          onClick={onBack}
          style={{ 
            background: 'none', border: '1px solid rgba(255,255,255,0.1)', 
            color: '#94a3b8', padding: '0.4rem 0.9rem', borderRadius: '8px', 
            cursor: 'pointer', fontSize: '0.85rem' 
          }}
        >
          ← Back to Tasks
        </button>
        <h2 style={{ margin: 0, color: '#f1f5f9' }}>{assignment.form?.title || 'Form'}</h2>
      </div>

      <div style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.2)', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', color: '#93c5fd', fontSize: '0.9rem' }}>
        <strong>Note:</strong> Form submission functionality will be implemented in a future step. This is a read-only view.
      </div>

      <div style={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', padding: '2rem' }}>
        {/* We reuse FormPreview but without the modal overlay wrapper */}
        {assignment.form ? (
          <FormPreview 
            form={assignment.form} 
            onClose={() => {}} // No-op since we don't have a close button in inline mode
            inline={true} // You could modify FormPreview to accept an 'inline' prop if you want to remove its modal background
          />
        ) : (
          <p>Form details are unavailable.</p>
        )}
      </div>
    </div>
  );
};

export default StudentFormView;
