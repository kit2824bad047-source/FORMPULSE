import React, { useState, useEffect, useCallback } from 'react';
import { getStudentAssignments } from '../../services/assignmentService';
import { getNotifications } from '../../services/notificationService';
import { useAuth } from '../../contexts/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Clock, CheckCircle2, AlertTriangle, ChevronRight, Bell, FileText, Calendar, ArrowRight } from 'lucide-react';
import '../../pages/dashboards/Student.css';

const statusConfig = {
  'Not Started':        { color: 'var(--color-text-secondary)', bg: 'var(--color-bg-surface-hover)', icon: FileText, progress: 0 },
  'Submitted':          { color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.15)', icon: Clock, progress: 50 },
  'Correction Required':{ color: '#f87171', bg: 'rgba(239, 68, 68, 0.15)', icon: AlertTriangle, progress: 25 },
  'Resubmitted':        { color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.15)', icon: Clock, progress: 75 },
  'Verified':           { color: '#34d399', bg: 'rgba(16, 185, 129, 0.15)', icon: CheckCircle2, progress: 100 },
};

const AssignedFormsList = ({ onViewForm }) => {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [assnRes, notifRes] = await Promise.all([
        getStudentAssignments(filter),
        getNotifications({ page: 1, limit: 3 })
      ]);
      if (assnRes.success) setAssignments(assnRes.data);
      if (notifRes.success) setNotifications(notifRes.data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = {
    total: assignments.length,
    completed: assignments.filter(a => a.status === 'Verified').length,
    attention: assignments.filter(a => a.status === 'Not Started' || a.status === 'Correction Required').length,
    overdue: assignments.filter(a => a.dueDate && new Date(a.dueDate) < new Date() && !['Submitted', 'Resubmitted', 'Verified'].includes(a.status)).length
  };

  const upcomingDeadlines = assignments
    .filter(a => a.dueDate && new Date(a.dueDate) > new Date() && !['Submitted', 'Resubmitted', 'Verified'].includes(a.status))
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 3);

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } } };

  if (loading) return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
      {[1, 2, 3].map(i => <div key={i} className="skeleton-loader" style={{ height: '220px' }}></div>)}
    </div>
  );
  
  if (error) return <div className="ds-alert ds-alert-error">{error}</div>;

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="show" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Welcome Section */}
      <motion.div variants={itemVariants} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: '0 0 0.25rem', color: 'var(--color-text-primary)' }}>
            Welcome back, {user?.name.split(' ')[0]}! 🎓
          </h1>
          <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>You have <strong style={{ color: 'var(--color-text-primary)' }}>{stats.attention} tasks</strong> that need your attention.</p>
        </div>
      </motion.div>

      {/* Progress Overview Grid */}
      <motion.div variants={itemVariants} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem' }}>
        <Card className="stat-card-enhanced" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
           <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FileText size={22} /></div>
           <div>
             <h3 style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', margin: '0 0 0.1rem', textTransform: 'uppercase' }}>Total Forms</h3>
             <p style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>{stats.total}</p>
           </div>
        </Card>
        <Card className="stat-card-enhanced" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
           <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><AlertTriangle size={22} /></div>
           <div>
             <h3 style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', margin: '0 0 0.1rem', textTransform: 'uppercase' }}>Action Needed</h3>
             <p style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>{stats.attention}</p>
           </div>
        </Card>
        <Card className="stat-card-enhanced" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
           <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Clock size={22} /></div>
           <div>
             <h3 style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', margin: '0 0 0.1rem', textTransform: 'uppercase' }}>Overdue</h3>
             <p style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>{stats.overdue}</p>
           </div>
        </Card>
        <Card className="stat-card-enhanced" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
           <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CheckCircle2 size={22} /></div>
           <div>
             <h3 style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', margin: '0 0 0.1rem', textTransform: 'uppercase' }}>Completed</h3>
             <p style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0 }}>{stats.completed}</p>
           </div>
        </Card>
      </motion.div>

      {/* Main Content Area */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
        
        {/* Left Column: Assigned Forms */}
        <div style={{ gridColumn: '1 / -1' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
             <h2 style={{ fontSize: '1.25rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><FileText size={20} className="text-blue" /> My Forms</h2>
             <select className="ds-input" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ padding: '0.4rem 0.75rem', width: 'auto' }}>
               <option value="">All Statuses</option>
               <option value="Not Started">Not Started</option>
               <option value="Correction Required">Correction Required</option>
               <option value="Submitted">Submitted/Review</option>
               <option value="Verified">Verified</option>
             </select>
           </div>
           
           {assignments.length === 0 ? (
             <Card padding="xl" style={{ textAlign: 'center' }}>
               <CheckCircle2 size={48} style={{ color: 'var(--color-success-text)', margin: '0 auto 1rem', opacity: 0.5 }} />
               <h3 style={{ margin: '0 0 0.5rem' }}>All caught up!</h3>
               <p style={{ color: 'var(--color-text-secondary)', margin: 0 }}>No forms require your attention right now.</p>
             </Card>
           ) : (
             <motion.div variants={containerVariants} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.25rem' }}>
               {assignments.map(assignment => {
                 const form = assignment.form;
                 const isClosed = form?.status === 'closed';
                 const isOverdue = assignment.dueDate && new Date(assignment.dueDate) < new Date() && !['Submitted', 'Resubmitted', 'Verified'].includes(assignment.status);
                 const conf = statusConfig[assignment.status] || statusConfig['Not Started'];
                 const StatusIcon = conf.icon;
                 
                 return (
                   <motion.div key={assignment._id} variants={itemVariants}>
                     <Card hoverable className={`student-form-card ${isOverdue ? 'overdue' : ''}`} style={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
                       <div style={{ padding: '1.5rem', flex: 1 }}>
                         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                           <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{form?.title || 'Unknown Form'}</h3>
                           <div style={{ background: conf.bg, color: conf.color, padding: '0.4rem', borderRadius: '8px', flexShrink: 0, marginLeft: '0.5rem' }}><StatusIcon size={16} /></div>
                         </div>
                         <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{form?.description || 'No description provided.'}</p>
                         
                         {/* Visual Progress Indicator */}
                         <div style={{ width: '100%', height: '4px', background: 'var(--color-bg-surface-hover)', borderRadius: '99px', overflow: 'hidden', marginBottom: '0.5rem' }}>
                           <motion.div initial={{ width: 0 }} animate={{ width: `${conf.progress}%` }} transition={{ duration: 1 }} style={{ height: '100%', background: conf.color, borderRadius: '99px' }} />
                         </div>
                         <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 600, color: conf.color, marginBottom: '1.25rem' }}>
                           <span>{assignment.status}</span>
                         </div>
                         
                         <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                           <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><FileText size={14} /> Assigned by {assignment.faculty?.name}</span>
                           {assignment.dueDate && (
                             <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: isOverdue ? 'var(--color-error-text)' : 'inherit' }}>
                               <Calendar size={14} /> Due: {new Date(assignment.dueDate).toLocaleDateString()} {isOverdue && '(Overdue)'}
                             </span>
                           )}
                         </div>
                       </div>
                       
                       <div style={{ padding: '1rem 1.5rem', background: 'rgba(255,255,255,0.02)', borderTop: '1px solid var(--color-border-subtle)' }}>
                         <Button 
                           fullWidth 
                           variant={assignment.status === 'Correction Required' ? 'danger' : assignment.status === 'Not Started' ? 'primary' : 'outline'}
                           onClick={() => !isClosed && onViewForm(assignment)}
                           disabled={isClosed}
                         >
                           {isClosed ? 'Closed' : assignment.status === 'Verified' ? 'View Submission' : assignment.status === 'Correction Required' ? 'Make Corrections' : assignment.status === 'Not Started' ? 'Start Form' : 'View Status'}
                         </Button>
                       </div>
                     </Card>
                   </motion.div>
                 );
               })}
             </motion.div>
           )}
        </div>
        
        {/* Right Column Contextual Modules (Upcoming + Notifications) */}
        <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
          
          {/* Upcoming Deadlines */}
          <motion.div variants={itemVariants}>
            <Card padding="lg" style={{ height: '100%' }}>
              <h3 style={{ fontSize: '1.1rem', margin: '0 0 1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Clock size={18} className="text-purple" /> Approaching Deadlines</h3>
              {upcomingDeadlines.length === 0 ? (
                <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: 0 }}>No upcoming deadlines. You're all good!</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {upcomingDeadlines.map(a => (
                    <div key={a._id} style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', padding: '1rem', background: 'var(--color-bg-base)', border: '1px solid var(--color-border-subtle)', borderRadius: '8px' }}>
                      <div style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#c084fc', padding: '0.5rem', borderRadius: '8px' }}><Calendar size={18} /></div>
                      <div style={{ flex: 1 }}>
                        <h4 style={{ margin: '0 0 0.25rem', fontSize: '0.95rem' }}>{a.form?.title}</h4>
                        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Due: {new Date(a.dueDate).toLocaleDateString()}</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => onViewForm(a)}><ArrowRight size={14} /></Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </motion.div>

          {/* Notifications Preview */}
          <motion.div variants={itemVariants}>
            <Card padding="lg" style={{ height: '100%' }}>
              <h3 style={{ fontSize: '1.1rem', margin: '0 0 1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Bell size={18} className="text-green" /> Recent Notifications</h3>
              {notifications.length === 0 ? (
                <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: 0 }}>No new notifications.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {notifications.map(n => (
                    <div key={n._id} style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', padding: '1rem', background: n.read ? 'var(--color-bg-base)' : 'rgba(59, 130, 246, 0.05)', border: '1px solid var(--color-border-subtle)', borderRadius: '8px', position: 'relative' }}>
                      {!n.read && <div style={{ position: 'absolute', top: '1rem', left: '0', width: '3px', height: '18px', background: 'var(--color-primary-500)', borderRadius: '0 4px 4px 0' }} />}
                      <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '0.5rem', borderRadius: '8px' }}><Bell size={18} /></div>
                      <div>
                        <h4 style={{ margin: '0 0 0.25rem', fontSize: '0.95rem' }}>{n.title}</h4>
                        <p style={{ margin: '0 0 0.5rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>{n.message}</p>
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{new Date(n.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </motion.div>
          
        </div>
      </div>
    </motion.div>
  );
};

export default AssignedFormsList;
