import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, ChevronLeft, ChevronRight } from 'lucide-react';
import NotificationBell from './NotificationBell';
import SubmivantaLogo, { SubmivantaIcon } from './SubmivantaLogo';
import './DashboardLayout.css';

const DashboardLayout = ({ role, navItems, activeTab, onTabChange, title, subtitle, children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsMobileDrawerOpen(false);
      } else {
        setIsSidebarOpen(false);
      }
    };
    
    window.addEventListener('resize', handleResize);
    handleResize(); 
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  const NavigationList = ({ isMobile }) => (
    <div className="nav-list">
      {navItems.map((item) => {
        const isActive = activeTab === item.id;
        const Icon = item.icon;
        
        return (
          <button
            key={item.id}
            className={`nav-item ${isActive ? 'active' : ''} ${!isSidebarOpen && !isMobile ? 'collapsed' : ''}`}
            onClick={() => {
              onTabChange(item.id);
              if (isMobile) setIsMobileDrawerOpen(false);
            }}
            title={!isSidebarOpen && !isMobile ? item.label : undefined}
          >
            {isActive && <div className="nav-item-indicator" />}
            <div className="nav-item-icon">
              {Icon && <Icon size={20} />}
            </div>
            <AnimatePresence>
              {(isSidebarOpen || isMobile) && (
                <motion.span
                  className="nav-item-label"
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {item.label}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={`dashboard-container ${role ? `${role}-page` : ''}`}>
      {/* Desktop Sidebar */}
      <motion.aside 
        className={`desktop-sidebar ${isSidebarOpen ? 'open' : 'closed'}`}
        initial={false}
        animate={{ width: isSidebarOpen ? 260 : 80 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <SubmivantaIcon size={32} />
            <AnimatePresence>
              {isSidebarOpen && (
                <motion.div
                  className="submivanta-text-group"
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.2 }}
                  style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}
                >
                  <span className="submivanta-brand-name submivanta-text-light" style={{ fontSize: '1.2rem' }}>
                    <span className="submivanta-name-submi">SUBMI</span>
                    <span className="submivanta-name-vanta">VANTA</span>
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button 
            className="sidebar-toggle"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            {isSidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          <NavigationList isMobile={false} />
        </nav>

        <div className="sidebar-footer">
          {isSidebarOpen ? (
            <>
              <div className="user-block">
                <div className="user-avatar">{getInitials(user?.name)}</div>
                <div className="user-info">
                  <span className="user-name">{user?.name || 'User'}</span>
                  <span className="user-role">{user?.role || role}</span>
                </div>
              </div>
              <button className="logout-btn-icon" onClick={handleLogout} title="Log out">
                <LogOut size={20} />
              </button>
            </>
          ) : (
            <button className="logout-btn-icon" onClick={handleLogout} title="Log out" style={{margin: '0 auto'}}>
              <LogOut size={20} />
            </button>
          )}
        </div>
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isMobileDrawerOpen && (
          <>
            <motion.div
              className="mobile-drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileDrawerOpen(false)}
            />
            <motion.aside
              className="mobile-drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            >
              <div className="sidebar-header">
                <SubmivantaLogo variant="compact" size="sm" light={true} />
                <button 
                  className="sidebar-close"
                  onClick={() => setIsMobileDrawerOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <nav className="sidebar-nav">
                <NavigationList isMobile={true} />
              </nav>

              <div className="sidebar-footer">
                <div className="user-block">
                  <div className="user-avatar">{getInitials(user?.name)}</div>
                  <div className="user-info">
                    <span className="user-name">{user?.name || 'User'}</span>
                    <span className="user-role">{user?.role || role}</span>
                  </div>
                </div>
                <button className="logout-btn-icon" onClick={handleLogout} title="Log out">
                  <LogOut size={20} />
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Area */}
      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="topbar-left">
            <button 
              className="mobile-menu-btn"
              onClick={() => setIsMobileDrawerOpen(true)}
            >
              <Menu size={24} />
            </button>
            <div className="topbar-title">
              <h1>{title}</h1>
              {subtitle && <p className="topbar-subtitle">{subtitle}</p>}
            </div>
          </div>
          
          <div className="topbar-right">
            <NotificationBell />
          </div>
        </header>

        <div className="dashboard-content">
          {children}
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
