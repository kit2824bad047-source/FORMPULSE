import React, { useState, useEffect, useCallback } from 'react';
import { getReminderSettings, updateReminderSettings } from '../../services/notificationService';
import api from '../../services/api';
import { SkeletonLoader, StateView } from '../common/StateView';
import { Button } from '../common/Button';
import { Clock, Send, Plus, Trash2, Mail, Smartphone, MessageSquare, Bell } from 'lucide-react';
import { motion } from 'framer-motion';
import DeliveryLogTable from './DeliveryLogTable';
import { useToast } from '../common/Toast';

const AdminReminderSettings = () => {
  const { showToast, ToastComponent } = useToast();
  const [settings, setSettings] = useState(null);
  const [channelStatus, setChannelStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getReminderSettings();
      if (res.success) {
        setSettings(res.data);
      }
      
      const statusRes = await api.get('/api/admin/reminders/channels/status');
      if (statusRes.data.success) {
        setChannelStatus(statusRes.data.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await updateReminderSettings(settings);
      if (res.success) {
        setSettings(res.data);
        setSuccess('Settings saved successfully.');
        setTimeout(() => setSuccess(''), 4000);
      } else {
        setError(res.message || 'Failed to save settings.');
      }
    } catch (err) {
      setError(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestSend = async (channel) => {
    try {
      await api.post('/api/admin/reminders/test-send', { channel });
      showToast('success', `Test message sent via ${channel}`);
    } catch (e) {
      showToast('error', `Test send failed: ${e.response?.data?.message || e.message}`);
    }
  };

  if (loading) return <SkeletonLoader count={1} type="card" />;
  if (error && !settings) return <StateView type="error" message={error} actionText="Retry" onAction={load} />;

  return (
    <motion.div style={{ maxWidth: '900px' }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <ToastComponent />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
        <div>
          <h2>Reminder Settings & Escalation</h2>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--sub)' }}>Configure multi-channel automatic reminders and escalation rules.</p>
        </div>
        <button onClick={handleSave} disabled={saving} className={success ? 'btn-ghost' : 'btn-primary'}>
          {saving ? 'Saving…' : success ? 'Saved!' : 'Save Settings'}
        </button>
      </div>

      {error && <div className="auth-message error" style={{ marginBottom: '1.5rem' }}>{error}</div>}
      {success && <div className="status-tag approved" style={{ marginBottom: '1.5rem', padding: '12px 16px' }}>{success}</div>}

      {/* Global Settings */}
      <div className="ds-card" style={{ marginBottom: '2rem', padding: '1.5rem' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}><Clock size={18} /> Global Automatic Reminders</h3>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', marginBottom: '1.5rem' }}>
          <input type="checkbox" checked={settings.enabled} onChange={(e) => setSettings({...settings, enabled: e.target.checked})} />
          <span>Enable Automatic Reminders</span>
        </label>

        <div style={{ display: 'flex', gap: '2rem' }}>
          <div style={{ flex: 1 }}>
            <label className="ds-label">Hours Before Deadline (comma-separated)</label>
            <input type="text" className="ds-input" value={settings.hoursBeforeReminders?.join(',') || ''} onChange={(e) => setSettings({...settings, hoursBeforeReminders: e.target.value.split(',').map(n => parseInt(n)).filter(n => !isNaN(n))})} />
          </div>
          <div style={{ flex: 1 }}>
            <label className="ds-label">Days Overdue (comma-separated)</label>
            <input type="text" className="ds-input" value={settings.overdueReminderDays?.join(',') || ''} onChange={(e) => setSettings({...settings, overdueReminderDays: e.target.value.split(',').map(n => parseInt(n)).filter(n => !isNaN(n))})} />
          </div>
        </div>
      </div>

      {/* Channel Configuration */}
      <div className="ds-card" style={{ marginBottom: '2rem', padding: '1.5rem' }}>
        <h3 style={{ marginBottom: '1.5rem' }}>Channel Configuration</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '1rem' }}>
          
          {['email', 'in_app', 'sms', 'whatsapp'].map(ch => {
            const isConf = channelStatus[ch]?.configured;
            // email/in_app always enabled by default if configured
            const isEnabled = ch === 'email' || ch === 'in_app' ? true : settings.channelConfig?.[ch]?.enabled;
            
            return (
              <div key={ch} style={{ padding: '1rem', border: '1px solid var(--line)', borderRadius: '8px', background: 'var(--surface)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{ch.replace('_', ' ')}</span>
                  {isConf ? <span className="status-tag approved">Configured</span> : <span className="status-tag review">Not Configured</span>}
                </div>
                {['sms', 'whatsapp'].includes(ch) && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                    <input type="checkbox" checked={isEnabled} disabled={!isConf} onChange={(e) => setSettings({
                      ...settings, 
                      channelConfig: { ...settings.channelConfig, [ch]: { ...settings.channelConfig?.[ch], enabled: e.target.checked } }
                    })} />
                    Enable Channel
                  </label>
                )}
                <button className="ds-btn ds-btn-outline" style={{ padding: '4px 12px', fontSize: '0.8rem' }} onClick={() => handleTestSend(ch)} disabled={!isConf}>
                  Send Test
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quiet Hours */}
      <div className="ds-card" style={{ marginBottom: '2rem', padding: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>Quiet Hours</h3>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', marginBottom: '1rem' }}>
          <input type="checkbox" checked={settings.quietHours?.enabled} onChange={(e) => setSettings({...settings, quietHours: {...settings.quietHours, enabled: e.target.checked}})} />
          <span>Defer SMS & WhatsApp messages during quiet hours</span>
        </label>
        {settings.quietHours?.enabled && (
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div><label className="ds-label">Start</label><input type="time" className="ds-input" value={settings.quietHours.start} onChange={e => setSettings({...settings, quietHours: {...settings.quietHours, start: e.target.value}})} /></div>
            <div><label className="ds-label">End</label><input type="time" className="ds-input" value={settings.quietHours.end} onChange={e => setSettings({...settings, quietHours: {...settings.quietHours, end: e.target.value}})} /></div>
            <div><label className="ds-label">Timezone</label><input type="text" className="ds-input" value={settings.quietHours.timezone} onChange={e => setSettings({...settings, quietHours: {...settings.quietHours, timezone: e.target.value}})} /></div>
          </div>
        )}
      </div>

      {/* Escalation Ladder */}
      <div className="ds-card" style={{ marginBottom: '2rem', padding: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>Escalation Ladder</h3>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', marginBottom: '1.5rem' }}>
          <input type="checkbox" checked={settings.escalation?.enabled} onChange={(e) => setSettings({...settings, escalation: {...settings.escalation, enabled: e.target.checked}})} />
          <span>Enable Escalation</span>
        </label>

        {settings.escalation?.enabled && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {(settings.escalation.stages || []).map((stage, idx) => (
              <div key={idx} style={{ padding: '1rem', border: '1px solid var(--line)', borderRadius: '8px', background: 'var(--surface-2)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 600 }}>Stage {idx + 1}</span>
                  <button onClick={() => {
                    const newStages = [...settings.escalation.stages];
                    newStages.splice(idx, 1);
                    setSettings({...settings, escalation: {...settings.escalation, stages: newStages}});
                  }} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}><Trash2 size={16} /></button>
                </div>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  <div>
                    <label className="ds-label">Days Overdue</label>
                    <input type="number" className="ds-input" style={{ width: '80px' }} value={stage.afterOverdueDays} onChange={(e) => {
                      const newStages = [...settings.escalation.stages];
                      newStages[idx].afterOverdueDays = parseInt(e.target.value);
                      setSettings({...settings, escalation: {...settings.escalation, stages: newStages}});
                    }} />
                  </div>
                  <div>
                    <label className="ds-label">Recipient</label>
                    <select className="ds-input" value={stage.recipientType} onChange={(e) => {
                      const newStages = [...settings.escalation.stages];
                      newStages[idx].recipientType = e.target.value;
                      setSettings({...settings, escalation: {...settings.escalation, stages: newStages}});
                    }}>
                      <option value="student">Student (Individual)</option>
                      <option value="faculty">Faculty (Digest)</option>
                      <option value="hod">HOD (Digest)</option>
                    </select>
                  </div>
                  <div>
                    <label className="ds-label">Template</label>
                    <select className="ds-input" value={stage.templateKey} onChange={(e) => {
                      const newStages = [...settings.escalation.stages];
                      newStages[idx].templateKey = e.target.value;
                      setSettings({...settings, escalation: {...settings.escalation, stages: newStages}});
                    }}>
                      <option value="overdue">Student Overdue Notice</option>
                      <option value="escalation_student">Student Final Notice</option>
                      <option value="faculty_digest">Faculty Digest</option>
                      <option value="hod_digest">HOD Digest</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
            <button className="ds-btn ds-btn-outline" onClick={() => {
              const newStages = [...(settings.escalation.stages || []), { key: `stage_${Date.now()}`, afterOverdueDays: 1, recipientType: 'student', templateKey: 'overdue', channels: ['sms'] }];
              setSettings({...settings, escalation: {...settings.escalation, stages: newStages}});
            }}>
              <Plus size={16} /> Add Stage
            </button>
          </div>
        )}
      </div>
      
      {/* Delivery Logs */}
      <DeliveryLogTable />
      
    </motion.div>
  );
};

export default AdminReminderSettings;
