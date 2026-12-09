import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell as BellIcon, CheckCircle2 } from 'lucide-react';
import {
  getNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../../services/notificationService';

// ── Type metadata ─────────────────────────────────────────────────────────────
const TYPE_META = {
  assigned:             { icon: '📋', color: '#3b82f6',  label: 'Assignment'  },
  submitted:            { icon: '📬', color: '#6366f1',  label: 'Submission'  },
  resubmitted:          { icon: '🔄', color: '#8b5cf6',  label: 'Resubmission'},
  correction_requested: { icon: '✏️', color: '#f59e0b',  label: 'Correction'  },
  verified:             { icon: '✅', color: '#10b981',  label: 'Verified'    },
  deadline_reminder:    { icon: '⏰', color: '#ef4444',  label: 'Deadline'    },
  overdue:              { icon: '🚨', color: '#dc2626',  label: 'Overdue'     },
  pending_reviews:      { icon: '📝', color: '#0ea5e9',  label: 'Review'      },
};

function getMeta(type) {
  return TYPE_META[type] || { icon: '🔔', color: '#6366f1', label: 'Notification' };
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
  return new Date(dateStr).toLocaleDateString();
}

// ── Component ─────────────────────────────────────────────────────��───────────
const NotificationBell = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications]   = useState([]);
  const [unreadCount,   setUnreadCount]     = useState(0);
  const [showDropdown,  setShowDropdown]    = useState(false);
  const [loading,       setLoading]         = useState(false);
  const dropdownRef = useRef(null);

  // Fetch just the badge count (lightweight)
  const refreshCount = useCallback(async () => {
    try {
      const res = await getUnreadCount();
      if (res.success) setUnreadCount(res.count);
    } catch { /* silent */ }
  }, []);

  // Fetch first page of notifications for the dropdown
  const loadDropdownNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getNotifications({ page: 1, limit: 10 });
      if (res.success) {
        setNotifications(res.data);
        setUnreadCount(res.unreadCount);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  // Poll badge count every 60 s; on mount load count only
  useEffect(() => {
    refreshCount();
    const interval = setInterval(refreshCount, 60_000);
    return () => clearInterval(interval);
  }, [refreshCount]);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleToggle = () => {
    if (!showDropdown) {
      loadDropdownNotifications();
    }
    setShowDropdown((v) => !v);
  };

  const handleMarkOne = async (e, id) => {
    e.stopPropagation();
    try {
      await markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch { /* silent */ }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch { /* silent */ }
  };

  const handleNotificationClick = async (n) => {
    // Mark as read
    if (!n.read) {
      try {
        await markNotificationAsRead(n._id);
        setNotifications((prev) =>
          prev.map((x) => (x._id === n._id ? { ...x, read: true } : x))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch { /* silent */ }
    }
    // Navigate to link if present
    if (n.link) {
      setShowDropdown(false);
      if (n.link.startsWith('http')) {
        window.location.href = n.link;
      } else {
        navigate(n.link);
      }
    }
  };

  const handleViewAll = () => {
    setShowDropdown(false);
    navigate('/notifications');
  };

  const unreadInDropdown = notifications.filter((n) => !n.read).length;

  const bellVariants = {
    idle: { rotate: 0 },
    ringing: {
      rotate: [0, -10, 10, -10, 10, 0],
      transition: { repeat: Infinity, repeatDelay: 2.5, duration: 0.5, ease: 'easeInOut' }
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      {/* Bell button */}
      <button
        onClick={handleToggle}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        style={{
          background:   'rgba(255,255,255,0.05)',
          border:       '1px solid rgba(255,255,255,0.1)',
          borderRadius: '50%',
          width:        '36px',
          height:       '36px',
          display:      'flex',
          alignItems:   'center',
          justifyContent: 'center',
          cursor:       'pointer',
          position:     'relative',
          color:        '#e2e8f0',
          flexShrink:    0,
        }}
      >
        <motion.div variants={bellVariants} animate={unreadCount > 0 ? "ringing" : "idle"}>
          <BellIcon size={18} />
        </motion.div>
        
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span 
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              style={{
                position:     'absolute',
                top:          '-4px',
                right:        '-4px',
                background:   '#ef4444',
                color:        'white',
                fontSize:     '0.62rem',
                fontWeight:   'bold',
                borderRadius: '999px',
                padding:      '2px 5px',
                minWidth:     '18px',
                textAlign:    'center',
                lineHeight:   '14px',
              }}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      {/* Dropdown */}
      <AnimatePresence>
        {showDropdown && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            style={{
          position:     'absolute',
          top:          'calc(100% + 8px)',
          right:        0,
          width:        'min(340px, 90vw)',
          background:   'rgba(15,23,42,0.97)',
          backdropFilter: 'blur(16px)',
          border:       '1px solid rgba(255,255,255,0.1)',
          borderRadius: '14px',
          boxShadow:    '0 16px 40px rgba(0,0,0,0.6)',
          zIndex:       1000,
          overflow:     'hidden',
        }}>
          {/* Header */}
          <div style={{
            display:      'flex',
            alignItems:   'center',
            justifyContent: 'space-between',
            padding:      '14px 16px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}>
            <span style={{ fontWeight: 700, color: '#f1f5f9', fontSize: '0.95rem' }}>
              Notifications
              {unreadCount > 0 && (
                <span style={{
                  marginLeft:   '8px',
                  background:   'rgba(99,102,241,0.2)',
                  color:        '#818cf8',
                  fontSize:     '0.72rem',
                  fontWeight:   700,
                  borderRadius: '999px',
                  padding:      '2px 8px',
                }}>
                  {unreadCount} new
                </span>
              )}
            </span>
            {unreadInDropdown > 0 && (
              <button
                onClick={handleMarkAll}
                style={{
                  background: 'none',
                  border:     'none',
                  color:      '#6366f1',
                  fontSize:   '0.78rem',
                  cursor:     'pointer',
                  fontWeight: 600,
                  padding:    '2px 6px',
                  borderRadius: '4px',
                }}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Body */}
          <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                Loading…
              </div>
            ) : notifications.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔕</div>
                <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>No notifications yet.</p>
              </div>
            ) : (
              notifications.map((n) => {
                const meta = getMeta(n.type);
                return (
                  <div
                    key={n._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleNotificationClick(n)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleNotificationClick(n);
                      }
                    }}
                    style={{
                      display:    'flex',
                      gap:        '10px',
                      padding:    '12px 16px',
                      borderBottom: '1px solid rgba(255,255,255,0.05)',
                      background: n.read ? 'transparent' : 'rgba(99,102,241,0.06)',
                      cursor:     n.link ? 'pointer' : 'default',
                      transition: 'background 0.15s',
                      alignItems: 'flex-start',
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = n.read ? 'rgba(255,255,255,0.03)' : 'rgba(99,102,241,0.1)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = n.read ? 'transparent' : 'rgba(99,102,241,0.06)'}
                  >
                    {/* Icon */}
                    <div style={{
                      width:        '32px',
                      height:       '32px',
                      borderRadius: '50%',
                      background:   `${meta.color}22`,
                      display:      'flex',
                      alignItems:   'center',
                      justifyContent: 'center',
                      fontSize:     '0.9rem',
                      flexShrink:    0,
                      marginTop:    '2px',
                    }}>
                      {meta.icon}
                    </div>

                    {/* Content */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                        <span style={{
                          fontSize:   '0.68rem',
                          fontWeight: 600,
                          color:      meta.color,
                          background: `${meta.color}18`,
                          padding:    '1px 6px',
                          borderRadius: '999px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}>
                          {meta.label}
                        </span>
                        {!n.read && (
                          <span style={{
                            width:        '6px',
                            height:       '6px',
                            borderRadius: '50%',
                            background:   '#6366f1',
                            flexShrink:    0,
                          }} />
                        )}
                      </div>
                      <div style={{
                        fontWeight:   n.read ? 500 : 700,
                        color:        n.read ? '#94a3b8' : '#f1f5f9',
                        fontSize:     '0.85rem',
                        marginBottom: '2px',
                        whiteSpace:   'nowrap',
                        overflow:     'hidden',
                        textOverflow: 'ellipsis',
                      }}>
                        {n.title}
                      </div>
                      <div style={{
                        color:      '#64748b',
                        fontSize:   '0.8rem',
                        lineHeight: '1.4',
                        display:    '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow:   'hidden',
                      }}>
                        {n.message}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
                        <span style={{ color: '#475569', fontSize: '0.72rem' }}>{timeAgo(n.createdAt)}</span>
                        {!n.read && (
                          <button
                            onClick={(e) => handleMarkOne(e, n._id)}
                            style={{
                              background:   'none',
                              border:       'none',
                              color:        '#6366f1',
                              fontSize:     '0.72rem',
                              cursor:       'pointer',
                              padding:      '0',
                              fontWeight:   600,
                            }}
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div style={{
            padding:      '10px 16px',
            borderTop:    '1px solid rgba(255,255,255,0.08)',
            textAlign:    'center',
          }}>
            <button
              onClick={handleViewAll}
              style={{
                background:   'none',
                border:       'none',
                color:        '#6366f1',
                fontSize:     '0.82rem',
                fontWeight:   600,
                cursor:       'pointer',
                width:        '100%',
                padding:      '4px',
              }}
            >
              View all notifications →
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationBell;
