import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { SkeletonLoader, StateView } from '../common/StateView';
import { useToast } from '../common/Toast';

const DeliveryLogTable = () => {
  const { showToast, ToastComponent } = useToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [channelFilter, setChannelFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/admin/reminders/log', {
        params: { page, limit: 10, channel: channelFilter, status: statusFilter }
      });
      if (res.data.success) {
        setLogs(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, channelFilter, statusFilter]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const handleRetry = async (id) => {
    try {
      const res = await api.post(`/api/admin/reminders/log/${id}/retry`);
      if (res.data.success) {
        showToast('success', 'Retry initiated successfully.');
        loadLogs();
      }
    } catch (e) {
      showToast('error', `Retry failed: ${e.response?.data?.message || e.message}`);
    }
  };

  return (
    <div className="ds-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
      <ToastComponent />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3>Delivery Log</h3>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <select className="ds-input" style={{ width: 'auto' }} value={channelFilter} onChange={e => setChannelFilter(e.target.value)}>
            <option value="">All Channels</option>
            <option value="email">Email</option>
            <option value="in_app">In-App</option>
            <option value="sms">SMS</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="push">Push</option>
          </select>
          <select className="ds-input" style={{ width: 'auto' }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="sending">Sending</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {loading && logs.length === 0 ? <SkeletonLoader count={3} type="list" /> : (
        <div className="table-responsive">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: 'var(--sub)' }}>
                <th style={{ padding: '0.75rem 0' }}>Date</th>
                <th style={{ padding: '0.75rem 0' }}>Recipient</th>
                <th style={{ padding: '0.75rem 0' }}>Channel</th>
                <th style={{ padding: '0.75rem 0' }}>Status</th>
                <th style={{ padding: '0.75rem 0', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(log => (
                <tr key={log._id} style={{ borderBottom: '1px solid var(--surface-2)' }}>
                  <td style={{ padding: '0.75rem 0', color: 'var(--sub)' }}>{new Date(log.createdAt).toLocaleString()}</td>
                  <td style={{ padding: '0.75rem 0' }}>{log.student?.name || 'Unknown'}</td>
                  <td style={{ padding: '0.75rem 0', textTransform: 'capitalize' }}>{log.channel?.replace('_', ' ')}</td>
                  <td style={{ padding: '0.75rem 0' }}>
                    <span className={`status-tag ${log.status === 'sent' ? 'approved' : log.status === 'failed' ? 'rejected' : 'review'}`}>
                      {log.status}
                    </span>
                  </td>
                  <td style={{ padding: '0.75rem 0', textAlign: 'right' }}>
                    {log.status === 'failed' && (
                      <button className="ds-btn ds-btn-outline" style={{ padding: '2px 8px', fontSize: '0.75rem' }} onClick={() => handleRetry(log._id)}>
                        Retry
                      </button>
                    )}
                    {log.status === 'failed' && log.error && (
                      <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--danger)', marginTop: '4px' }} title={log.error}>Error details</span>
                    )}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: '1rem', textAlign: 'center', color: 'var(--sub)' }}>No logs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
        <button className="ds-btn ds-btn-outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</button>
        <span style={{ fontSize: '0.9rem', color: 'var(--sub)' }}>Page {page}</span>
        <button className="ds-btn ds-btn-outline" disabled={logs.length < 10} onClick={() => setPage(p => p + 1)}>Next</button>
      </div>
    </div>
  );
};

export default DeliveryLogTable;
