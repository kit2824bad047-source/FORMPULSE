import React, { useState } from 'react';
import { Button } from '../common/Button';

const RemindModal = ({ isOpen, onClose, selectedCount, onConfirm, isSending }) => {
  const [message, setMessage] = useState('');
  const [channels, setChannels] = useState({ in_app: true, email: true });

  if (!isOpen) return null;

  const handleConfirm = () => {
    const selectedChannels = Object.keys(channels).filter(k => channels[k]);
    onConfirm({ message, channels: selectedChannels });
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.5)' }}>
      <div style={{ background: 'var(--surface-light)', borderRadius: '12px', padding: '1.5rem', width: '90%', maxWidth: '450px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
        <h3 style={{ margin: '0 0 1rem 0', fontFamily: 'Sora, sans-serif' }}>Remind Students</h3>
        <p style={{ color: 'var(--sub)', fontSize: '0.9rem', marginBottom: '1rem' }}>
          You are about to send a reminder to <strong>{selectedCount} student{selectedCount !== 1 && 's'}</strong>. Students on cooldown (reminded in the last 6 hours) or who have disabled reminders will be skipped automatically.
        </p>

        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>Custom Message (optional)</label>
          <textarea 
            value={message} 
            onChange={(e) => setMessage(e.target.value.slice(0, 300))}
            style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)', minHeight: '80px', fontFamily: 'inherit', resize: 'vertical' }}
            placeholder="Add a personal note..."
          />
          <div style={{ fontSize: '0.75rem', color: 'var(--sub)', textAlign: 'right', marginTop: '0.25rem' }}>
            {message.length} / 300
          </div>
        </div>

        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>Channels</label>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={channels.in_app} onChange={e => setChannels({...channels, in_app: e.target.checked})} />
              In-app Notification
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={channels.email} onChange={e => setChannels({...channels, email: e.target.checked})} />
              Email
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={onClose} disabled={isSending}>Cancel</Button>
          <Button variant="primary" onClick={handleConfirm} disabled={isSending || (!channels.in_app && !channels.email)}>
            {isSending ? 'Sending...' : 'Send Reminders'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default RemindModal;
