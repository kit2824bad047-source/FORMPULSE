import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import AssignedFormsList from '../../components/student/AssignedFormsList';
import StudentFormFiller from '../../components/student/StudentFormFiller';
import DashboardLayout from '../../components/common/DashboardLayout';
import NotificationSettings from '../../components/student/NotificationSettings';
import { CheckSquare, User } from 'lucide-react';
import { motion } from 'framer-motion';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('tasks');
  const [viewingAssignment, setViewingAssignment] = useState(null);

  const navItems = [
    { id: 'tasks', label: 'My Tasks', icon: CheckSquare },
    { id: 'profile', label: 'My Profile', icon: User }
  ];

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setViewingAssignment(null);
  };

  const getTitle = () => {
    if (viewingAssignment) return 'View Form';
    return navItems.find(i => i.id === activeTab)?.label || 'Student Dashboard';
  };

  const getSubtitle = () => {
    if (viewingAssignment) return 'Fill out the requested information below.';
    return activeTab === 'tasks' ? 'Complete your pending requirements.' : 'Manage your personal information.';
  }

  return (
    <DashboardLayout
      role="student"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      title={getTitle()}
      subtitle={getSubtitle()}
    >
      {activeTab === 'tasks' && !viewingAssignment && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <AssignedFormsList onViewForm={setViewingAssignment} />
        </motion.div>
      )}

      {activeTab === 'tasks' && viewingAssignment && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <StudentFormFiller 
            assignment={viewingAssignment} 
            onBack={() => setViewingAssignment(null)} 
            onComplete={() => setViewingAssignment(null)} 
          />
        </motion.div>
      )}

      {activeTab === 'profile' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="ds-card" style={{ maxWidth: '600px' }}>
            <h3 style={{ marginBottom: '1.5rem' }}>My Profile</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--line)' }}>
                <span style={{ color: 'var(--sub)' }}>Full Name</span>
                <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{user?.name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--line)' }}>
                <span style={{ color: 'var(--sub)' }}>Email Address</span>
                <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{user?.email}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.75rem', borderBottom: '1px solid var(--line)' }}>
                <span style={{ color: 'var(--sub)' }}>Account Role</span>
                <span className="status-tag review">Student</span>
              </div>
            </div>
          </div>
          <NotificationSettings />
        </motion.div>
      )}
    </DashboardLayout>
  );
};

export default StudentDashboard;
