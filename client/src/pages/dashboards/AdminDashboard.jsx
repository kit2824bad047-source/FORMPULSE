import React, { useState, useEffect, useCallback } from 'react';
import { fetchDashboardStats, fetchUsers } from '../../services/adminService';
import { getReminderSettings, updateReminderSettings } from '../../services/notificationService';
import UserManagement from '../../components/admin/UserManagement';
import RosterManagement from '../../components/admin/RosterManagement';
import DashboardLayout from '../../components/common/DashboardLayout';
import { Button } from '../../components/common/Button';
import { StateView, SkeletonLoader } from '../../components/common/StateView';
import { Users, FileText, Settings, Shield, GraduationCap, Briefcase, Activity, Clock } from 'lucide-react';
import { motion } from 'framer-motion';

// --- Animated Counter ---
const AnimatedCounter = ({ value }) => {
  const [count, setCount] = useState(0);
  
  useEffect(() => {
    if (value === undefined || value === null) return;
    let start = 0;
    const end = parseInt(value, 10);
    if (start === end) {
      setCount(end);
      return;
    }
    let totalDuration = 1000;
    let incrementTime = (totalDuration / end) * 2;
    if (incrementTime > 50) incrementTime = 50;
    
    const timer = setInterval(() => {
      start += Math.ceil(end / (totalDuration / incrementTime));
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(start);
      }
    }, incrementTime);
    
    return () => clearInterval(timer);
  }, [value]);

  return <span>{count}</span>;
};

// SimpleBarChart removed as per instructions to not use mock data.

import AdminReminderSettings from '../../components/admin/AdminReminderSettings';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [recentUsers, setRecentUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    const loadData = async () => {
      try {
        const statsRes = await fetchDashboardStats();
        if (statsRes.success) setStats(statsRes.data);

        const usersRes = await fetchUsers(1, 5, '', '');
        if (usersRes.success) setRecentUsers(usersRes.data);
      } catch (error) {
        console.error('Failed to load dashboard data', error);
      } finally {
        setLoadingUsers(false);
      }
    };
    loadData();
  }, []);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'roster', label: 'Student Roster', icon: GraduationCap },
    { id: 'forms', label: 'Form Management', icon: FileText },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const getTitle = () => {
    const item = navItems.find(i => i.id === activeTab);
    return item ? item.label : 'Admin Dashboard';
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
  };

  const StatCard = ({ title, value, icon: Icon, chipColor, deltaText, deltaDir }) => (
    <motion.div variants={itemVariants} className="ds-card ds-feature-card kpi-card">
      <div className={`icon-chip ${chipColor}`} style={{ width: 32, height: 32 }}><Icon size={16} /></div>
      <div className="kpi-label">{title}</div>
      <div className="kpi-value">{value !== undefined ? <AnimatedCounter value={value} /> : '—'}</div>
      <div className={`kpi-delta ${deltaDir}`}>{deltaText}</div>
    </motion.div>
  );

  return (
    <DashboardLayout 
      role="admin"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title={getTitle()}
      subtitle="Here is what's happening in your institution today."
    >
      {activeTab === 'overview' && (
        <motion.div variants={containerVariants} initial="hidden" animate="show">
          <div className="kpi-row">
            <StatCard title="Total Users" value={stats?.totalUsers ?? 0} icon={Users} chipColor="violet" deltaText="" deltaDir="" />
            <StatCard title="Students" value={stats?.totalStudents ?? 0} icon={GraduationCap} chipColor="teal" deltaText="" deltaDir="" />
            <StatCard title="Faculty" value={stats?.totalFaculty ?? 0} icon={Briefcase} chipColor="pink" deltaText="" deltaDir="" />
            <StatCard title="Admins" value={stats?.totalAdmins ?? 0} icon={Shield} chipColor="violet" deltaText="" deltaDir="" />
          </div>

          <div className="content-row two-col">
            <motion.div variants={itemVariants} className="ds-card">
              <h3 style={{ marginBottom: '24px' }}>User Registration Trend</h3>
              <StateView title="No Trend Data" message="Insufficient registration history to display trends." icon={Activity} />
            </motion.div>

            <motion.div variants={itemVariants} className="ds-card">
              <h3 style={{ marginBottom: '24px' }}>Recent Users</h3>
              <div className="recent-activity-list">
                {loadingUsers ? (
                  <SkeletonLoader count={3} type="list" />
                ) : recentUsers.length === 0 ? (
                  <StateView title="No Recent Activity" message="There are no recent user registrations to display." icon={Clock} />
                ) : (
                  recentUsers.slice(0, 4).map((u, i) => (
                    <div key={u._id} className="activity-item">
                      <div className="activity-content">
                        <span className="activity-title">{u.name} joined as <span style={{ textTransform: 'capitalize' }}>{u.role}</span></span>
                        <span className="activity-meta">{new Date(u.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}

      {activeTab === 'users' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <UserManagement />
        </motion.div>
      )}

      {activeTab === 'roster' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <RosterManagement />
        </motion.div>
      )}

      {activeTab === 'forms' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="ds-card">
            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>Form Management</h2>
            <p style={{ color: 'var(--sub)', margin: 0 }}>
              Form management is strictly handled by faculty members. As an admin, you can use the User Management tab to manage faculty accounts and their access.
            </p>
          </div>
        </motion.div>
      )}

      {activeTab === 'settings' && <AdminReminderSettings />}
    </DashboardLayout>
  );
};

export default AdminDashboard;
export { AdminReminderSettings };
