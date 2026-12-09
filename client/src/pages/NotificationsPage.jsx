import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from '../services/notificationService';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, CheckCircle2, AlertTriangle, AlertCircle, Inbox, List } from 'lucide-react';
import { StateView, SkeletonLoader } from '../components/common/StateView';

// ── Type metadata (mirrors NotificationBell) ─────────────────────────────────
const TYPE_META = {
  assigned:             { icon: '📋', color: '#3b82f6', label: 'Assignment'   },
  submitted:            { icon: '📬', color: '#6366f1', label: 'Submission'   },
  resubmitted:          { icon: '🔄', color: '#8b5cf6', label: 'Resubmission' },
  correction_requested: { icon: '✏️', color: '#f59e0b', label: 'Correction'   },
  verified:             { icon: '✅', color: '#10b981', label: 'Verified'     },
  deadline_reminder:    { icon: '⏰', color: '#ef4444', label: 'Deadline'     },
  overdue:              { icon: '🚨', color: '#dc2626', label: 'Overdue'      },
  pending_reviews:      { icon: '📝', color: '#0ea5e9', label: 'Review'       },
};

const ALL_TYPES = Object.keys(TYPE_META);

function getMeta(type) {
  return TYPE_META[type] || { icon: '🔔', color: '#6366f1', label: 'Notification' };
}

function formatTimestamp(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs  < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7)  return `${days}d ago`;
  return formatTimestamp(dateStr);
}

// ── Component ─────────────────────────────────────────────────────────────────
const LIMIT = 20;

const NotificationsPage = () => {
  const navigate  = useNavigate();
  const { user }  = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [pagination,    setPagination]    = useState(null);
  const [unreadCount,   setUnreadCount]   = useState(0);
  const [page,          setPage]          = useState(1);
  const [unreadOnly,    setUnreadOnly]    = useState(false);
  const [typeFilter,    setTypeFilter]    = useState('');
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState('');
  const [markingAll,    setMarkingAll]    = useState(false);

  const dashboardPath = user?.role === 'admin'
    ? '/admin'
    : user?.role === 'faculty'
      ? '/faculty'
      : '/student';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getNotifications({ page, limit: LIMIT, unreadOnly });
      if (res.success) {
        // Apply client-side type filter (API does not expose type filter yet)
        const filtered = typeFilter
          ? res.data.filter((n) => n.type === typeFilter)
          : res.data;
        setNotifications(filtered);
        setPagination(res.pagination);
        setUnreadCount(res.unreadCount);
      }
    } catch (err) {
      setError(err.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly, typeFilter]);

  useEffect(() => { load(); }, [load]);

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [unreadOnly, typeFilter]);

  const handleMarkOne = async (id) => {
    try {
      await markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch { /* silent */ }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch { /* silent */ }
    finally { setMarkingAll(false); }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch { /* silent */ }
  };

  const handleNotifClick = async (n) => {
    if (!n.read) await handleMarkOne(n._id);
    // Strip the milestone hash fragment — navigate to the dashboard root
    if (n.link) {
      const path = n.link.split('#')[0];
      if (path.startsWith('http')) {
        window.location.href = path;
      } else {
        navigate(path);
      }
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div style={{
      minHeight:  '100vh',
      background: '#0f172a',
      color:      '#f1f5f9',
      fontFamily: "'Inter', sans-serif",
    }}>
      {/* Top bar */}
      <header style={{
        height:       '65px',
        background:   'rgba(15,23,42,0.9)',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        display:      'flex',
        alignItems:   'center',
        padding:      '0 2rem',
        gap:          '1rem',
        backdropFilter: 'blur(8px)',
        position:     'sticky',
        top:          0,
        zIndex:       100,
      }}>
        <button
          onClick={() => navigate(dashboardPath)}
          style={{
            background:   'none',
            border:       '1px solid rgba(255,255,255,0.1)',
            color:        '#94a3b8',
            padding:      '0.4rem 0.9rem',
            borderRadius: '8px',
            cursor:       'pointer',
            fontSize:     '0.85rem',
          }}
        >
          ← Dashboard
        </button>
        <span style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f1f5f9' }}>
          Notifications
        </span>
        {unreadCount > 0 && (
          <span style={{
            background:   'rgba(239,68,68,0.2)',
            color:        '#f87171',
            borderRadius: '999px',
            padding:      '2px 10px',
            fontSize:     '0.78rem',
            fontWeight:   700,
          }}>
            {unreadCount} unread
          </span>
        )}
      </header>

      {/* Content */}
      <main style={{ maxWidth: '760px', margin: '0 auto', padding: '2rem 1rem' }}>

        {/* Toolbar */}
        <div style={{
          display:        'flex',
          gap:            '0.75rem',
          alignItems:     'center',
          flexWrap:       'wrap',
          marginBottom:   '1.5rem',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Unread toggle */}
            <button
              onClick={() => setUnreadOnly((v) => !v)}
              style={{
                background:   unreadOnly ? 'rgba(99,102,241,0.2)' : 'rgba(255,255,255,0.04)',
                border:       `1px solid ${unreadOnly ? 'rgba(99,102,241,0.4)' : 'rgba(255,255,255,0.1)'}`,
                color:        unreadOnly ? '#818cf8' : '#94a3b8',
                padding:      '0.45rem 1rem',
                borderRadius: '8px',
                cursor:       'pointer',
                fontSize:     '0.85rem',
                fontWeight:   600,
                transition:   'all 0.2s',
              }}
            >
              {unreadOnly ? '● Unread only' : '○ All notifications'}
            </button>

            {/* Type filter */}
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{
                padding:      '0.45rem 0.75rem',
                borderRadius: '8px',
                border:       '1px solid rgba(255,255,255,0.1)',
                background:   'rgba(255,255,255,0.05)',
                color:        '#f1f5f9',
                fontSize:     '0.85rem',
                outline:      'none',
                cursor:       'pointer',
              }}
            >
              <option value="">All types</option>
              {ALL_TYPES.map((t) => (
                <option key={t} value={t} style={{ background: '#1e293b' }}>
                  {getMeta(t).label}
                </option>
              ))}
            </select>
          </div>

          {/* Mark all read */}
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAll}
              disabled={markingAll}
              style={{
                background:   'none',
                border:       '1px solid rgba(99,102,241,0.3)',
                color:        '#818cf8',
                padding:      '0.45rem 1rem',
                borderRadius: '8px',
                cursor:       'pointer',
                fontSize:     '0.82rem',
                fontWeight:   600,
                opacity:      markingAll ? 0.6 : 1,
              }}
            >
              {markingAll ? 'Marking…' : 'Mark all read'}
            </button>
          )}
        </div>

        {/* Notification list */}
        {loading ? (
          <div style={{ marginTop: '2rem' }}>
            <SkeletonLoader count={5} type="card" />
          </div>
        ) : error ? (
          <StateView 
            type="error"
            title="Failed to Load"
            message={error}
            actionText="Try Again"
            onAction={load}
          />
        ) : notifications.length === 0 ? (
          <StateView 
            type="empty"
            title={unreadOnly ? 'No unread notifications' : typeFilter ? 'No notifications of this type' : 'No notifications yet'}
            message="You're all caught up!"
            icon={Bell}
            actionText={(unreadOnly || typeFilter) ? "Clear Filters" : null}
            onAction={(unreadOnly || typeFilter) ? () => { setUnreadOnly(false); setTypeFilter(''); } : null}
          />
        ) : (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
          >
            <AnimatePresence>
            {notifications.map((n) => {
              const meta = getMeta(n.type);
              return (
                <motion.div
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  key={n._id}
                  style={{
                    display:      'flex',
                    gap:          '12px',
                    padding:      '1rem 1.25rem',
                    background:   n.read ? 'rgba(255,255,255,0.02)' : 'rgba(99,102,241,0.06)',
                    border:       `1px solid ${n.read ? 'rgba(255,255,255,0.06)' : 'rgba(99,102,241,0.15)'}`,
                    borderRadius: '12px',
                    cursor:       n.link ? 'pointer' : 'default',
                    transition:   'background 0.15s, border-color 0.15s',
                    alignItems:   'flex-start',
                  }}
                  onClick={() => n.link && handleNotifClick(n)}
                  onMouseEnter={(e) => {
                    if (n.link) e.currentTarget.style.background = 'rgba(99,102,241,0.1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = n.read
                      ? 'rgba(255,255,255,0.02)'
                      : 'rgba(99,102,241,0.06)';
                  }}
                >
                  {/* Icon bubble */}
                  <div style={{
                    width:        '40px',
                    height:       '40px',
                    minWidth:     '40px',
                    borderRadius: '50%',
                    background:   `${meta.color}1a`,
                    display:      'flex',
                    alignItems:   'center',
                    justifyContent: 'center',
                    fontSize:     '1.1rem',
                    marginTop:    '2px',
                  }}>
                    {meta.icon}
                  </div>

                  {/* Body */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <span style={{
                        fontSize:      '0.68rem',
                        fontWeight:    700,
                        color:         meta.color,
                        background:    `${meta.color}1a`,
                        padding:       '1px 7px',
                        borderRadius:  '999px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}>
                        {meta.label}
                      </span>
                      {!n.read && (
                        <span style={{
                          width:        '7px',
                          height:       '7px',
                          borderRadius: '50%',
                          background:   '#6366f1',
                          display:      'inline-block',
                          flexShrink:   0,
                        }} />
                      )}
                    </div>
                    <p style={{
                      margin:      '0 0 3px',
                      fontSize:    '0.92rem',
                      fontWeight:  n.read ? 500 : 700,
                      color:       n.read ? '#94a3b8' : '#f1f5f9',
                      lineHeight:  1.4,
                    }}>
                      {n.title}
                    </p>
                    <p style={{
                      margin:     '0 0 6px',
                      fontSize:   '0.83rem',
                      color:      '#64748b',
                      lineHeight: 1.5,
                    }}>
                      {n.message}
                    </p>
                    <span style={{ fontSize: '0.75rem', color: '#475569' }}
                          title={formatTimestamp(n.createdAt)}>
                      {timeAgo(n.createdAt)}
                    </span>
                  </div>

                  {/* Actions */}
                  <div
                    style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end', flexShrink: 0 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!n.read && (
                      <button
                        onClick={() => handleMarkOne(n._id)}
                        title="Mark as read"
                        style={{
                          background:   'none',
                          border:       '1px solid rgba(99,102,241,0.25)',
                          color:        '#818cf8',
                          padding:      '3px 8px',
                          borderRadius: '6px',
                          cursor:       'pointer',
                          fontSize:     '0.72rem',
                          fontWeight:   600,
                          whiteSpace:   'nowrap',
                        }}
                      >
                        Mark read
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(n._id)}
                      title="Delete notification"
                      style={{
                        background:   'none',
                        border:       '1px solid rgba(239,68,68,0.2)',
                        color:        '#f87171',
                        padding:      '3px 8px',
                        borderRadius: '6px',
                        cursor:       'pointer',
                        fontSize:     '0.72rem',
                        opacity:      0.7,
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </motion.div>
              );
            })}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Pagination */}
        {pagination && pagination.pages > 1 && (
          <div style={{
            display:        'flex',
            justifyContent: 'center',
            alignItems:     'center',
            gap:            '0.75rem',
            marginTop:      '2rem',
          }}>
            <button
              disabled={!pagination.hasPrevPage}
              onClick={() => setPage((p) => p - 1)}
              style={{
                background:   'rgba(255,255,255,0.04)',
                border:       '1px solid rgba(255,255,255,0.1)',
                color:        '#f1f5f9',
                padding:      '0.5rem 1.1rem',
                borderRadius: '8px',
                cursor:       pagination.hasPrevPage ? 'pointer' : 'not-allowed',
                opacity:      pagination.hasPrevPage ? 1 : 0.4,
                fontSize:     '0.85rem',
              }}
            >
              ← Previous
            </button>
            <span style={{ color: '#64748b', fontSize: '0.85rem' }}>
              Page {pagination.page} of {pagination.pages}
            </span>
            <button
              disabled={!pagination.hasNextPage}
              onClick={() => setPage((p) => p + 1)}
              style={{
                background:   'rgba(255,255,255,0.04)',
                border:       '1px solid rgba(255,255,255,0.1)',
                color:        '#f1f5f9',
                padding:      '0.5rem 1.1rem',
                borderRadius: '8px',
                cursor:       pagination.hasNextPage ? 'pointer' : 'not-allowed',
                opacity:      pagination.hasNextPage ? 1 : 0.4,
                fontSize:     '0.85rem',
              }}
            >
              Next →
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

export default NotificationsPage;
