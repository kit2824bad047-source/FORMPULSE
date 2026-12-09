import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { useToast } from '../common/Toast';

const NotificationSettings = () => {
  const { showToast, ToastComponent } = useToast();
  const { user, login } = useAuth(); // login function from context acts as a state updater if we pass user
  const [phone, setPhone] = useState(user?.phone || '');
  const [prefs, setPrefs] = useState({
    email: user?.notificationPrefs?.email ?? true,
    inApp: user?.notificationPrefs?.inApp ?? true,
    sms: user?.notificationPrefs?.sms ?? false,
    whatsapp: user?.notificationPrefs?.whatsapp ?? false,
    push: user?.notificationPrefs?.push ?? false,
  });
  const [consent, setConsent] = useState({
    sms: user?.consent?.sms?.given ?? false,
    whatsapp: user?.consent?.whatsapp?.given ?? false,
  });
  
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [testLoading, setTestLoading] = useState(false);

  const handleSave = async () => {
    setLoading(true);
    setMessage('');
    try {
      const res = await api.put('/api/auth/me', { phone, notificationPrefs: prefs, consent });
      if (res.data.success) {
        setMessage('Settings saved successfully.');
        // Update user context (assuming useAuth provides a way, or requires reload. 
        // For now, we rely on the context updating if we fetch /me again, or just show success message.)
      }
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to save settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleTest = () => {
    showToast('info', 'Email testing is not configured');
  };

  return (
    <div className="ds-card" style={{ maxWidth: '600px', margin: '0 auto', marginTop: '1rem', padding: '1.5rem' }}>
      <ToastComponent />
      <h3 style={{ marginBottom: '1.5rem' }}>Notification Settings</h3>
      
      <div style={{ marginBottom: '1.5rem' }}>
        <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--sub)' }}>Phone Number (for SMS/WhatsApp)</label>
        <input 
          type="tel" 
          value={phone} 
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+919999999999"
          className="ds-input"
          style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--line)', background: 'var(--surface-2)' }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={prefs.email} onChange={(e) => setPrefs({...prefs, email: e.target.checked})} />
          <span>Email Notifications</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={prefs.inApp} onChange={(e) => setPrefs({...prefs, inApp: e.target.checked})} />
          <span>In-App Notifications</span>
        </label>
        
        <div style={{ padding: '1rem', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--line)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', marginBottom: '0.5rem' }}>
            <input type="checkbox" checked={prefs.sms} onChange={(e) => {
              setPrefs({...prefs, sms: e.target.checked});
              if(e.target.checked) setConsent({...consent, sms: true});
            }} />
            <span style={{ fontWeight: 600 }}>SMS Notifications</span>
          </label>
          <p style={{ fontSize: '0.875rem', color: 'var(--sub)', marginLeft: '1.75rem' }}>
            I consent to receive important assignment reminders via SMS.
          </p>
        </div>

        <div style={{ padding: '1rem', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--line)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', marginBottom: '0.5rem' }}>
            <input type="checkbox" checked={prefs.whatsapp} onChange={(e) => {
              setPrefs({...prefs, whatsapp: e.target.checked});
              if(e.target.checked) setConsent({...consent, whatsapp: true});
            }} />
            <span style={{ fontWeight: 600 }}>WhatsApp Notifications</span>
          </label>
          <p style={{ fontSize: '0.875rem', color: 'var(--sub)', marginLeft: '1.75rem' }}>
            I consent to receive important assignment reminders via WhatsApp.
          </p>
        </div>
      </div>

      {message && <p style={{ marginBottom: '1rem', color: message.includes('success') ? 'var(--primary)' : 'var(--danger)' }}>{message}</p>}

      <div style={{ display: 'flex', gap: '1rem' }}>
        <button className="ds-btn ds-btn-primary" onClick={handleSave} disabled={loading}>
          {loading ? 'Saving...' : 'Save Settings'}
        </button>
        <button className="ds-btn ds-btn-outline" onClick={handleTest}>
          Email testing is not configured
        </button>
      </div>
    </div>
  );
};

export default NotificationSettings;
