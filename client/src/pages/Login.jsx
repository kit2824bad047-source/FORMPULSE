import { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import RoleTabs from '../components/common/RoleTabs';
import SubmivantaLogo from '../components/common/SubmivantaLogo';
import './Auth.css';

const Login = () => {
  const [selectedRole, setSelectedRole] = useState('student');
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  const { login, logout, user } = useAuth();
  const navigate = useNavigate();

  // Redirect if already logged in
  if (user) {
    const roleRoutes = { admin: '/admin', faculty: '/faculty', student: '/student' };
    return <Navigate to={roleRoutes[user.role] || '/'} replace />;
  }

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    
    try {
      const res = await login(formData);
      
      if (res.success) {
        if (res.role !== selectedRole) {
          await logout();
          setErrorMsg(`This account is registered as ${res.role}, not ${selectedRole}.`);
          setIsLoading(false);
          return;
        }
        const roleRoutes = { admin: '/admin', faculty: '/faculty', student: '/student' };
        navigate(roleRoutes[res.role] || '/');
      } else {
        setErrorMsg(res.error);
        setIsLoading(false);
      }
    } catch (err) {
      setErrorMsg('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-hero-panel">
        <Link to="/" className="auth-logo-left" aria-label="SUBMIVANTA Home">
          <SubmivantaLogo variant="full" size="md" light={true} />
        </Link>
        <div className="auth-hero-content">
          <h2 className="auth-hero-quote">
            "SUBMIVANTA has completely transformed how we collect and process student information."
          </h2>
          <p className="auth-hero-author">— Dr. Sarah Jenkins, Dean of Students</p>
          <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 10, opacity: 0.9, fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#34d399" />
              <span>Intelligent Student Information Collection</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#34d399" />
              <span>Automated Missing Data & Response Tracking</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#34d399" />
              <span>Instant Google Sheets Synchronization</span>
            </div>
          </div>
        </div>
        <div style={{ fontSize: '0.8rem', opacity: 0.75 }}>
          SUBMIVANTA • Collect. Track. Complete.
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-container">
          <motion.div 
            className="auth-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, type: 'spring', stiffness: 100 }}
          >
            <div className="auth-header">
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                <Link to="/" style={{ textDecoration: 'none' }}>
                  <SubmivantaLogo variant="full" size="md" />
                </Link>
              </div>
              <h2 className="auth-title">Welcome back</h2>
              <p className="auth-subtitle">Log in to manage student records and track responses</p>
            </div>

            <RoleTabs 
              selectedRole={selectedRole} 
              onChange={setSelectedRole} 
              layoutIdPrefix="loginRoleTab" 
            />

            <AnimatePresence mode="wait">
              {errorMsg && (
                <motion.div 
                  className="auth-message error"
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginBottom: 24 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <AlertCircle size={18} />
                  <span>{errorMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="auth-form">
              <div>
                <label className="ds-label">Email address</label>
                <input 
                  className="ds-input"
                  type="email" 
                  name="email" 
                  value={formData.email} 
                  onChange={handleChange} 
                  required 
                  placeholder="name@example.com"
                  autoComplete="email"
                />
              </div>
              
              <div className="password-input-wrapper">
                <label className="ds-label">Password</label>
                <input 
                  className="ds-input"
                  type={showPassword ? "text" : "password"} 
                  name="password" 
                  value={formData.password} 
                  onChange={handleChange} 
                  required 
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button 
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <button type="submit" className="btn-primary auth-submit-btn" disabled={isLoading}>
                {isLoading ? 'Signing In...' : 'Sign In →'}
              </button>
            </form>

            <div className="auth-footer">
              <p>
                Don't have an account? <Link to="/register">Create one</Link>
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Login;
