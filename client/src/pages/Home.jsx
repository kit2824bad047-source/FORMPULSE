import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ArrowRight, FileText, CheckCircle, Clock, ShieldCheck, Sparkles, Layers } from 'lucide-react';
import SubmivantaLogo, { SubmivantaIcon } from '../components/common/SubmivantaLogo';
import './Home.css';

const Home = () => {
  const { user } = useAuth();

  return (
    <div className="home-page">
      {/* Navbar */}
      <nav className="home-nav">
        <div className="home-nav-container">
          <Link to="/" className="home-logo" aria-label="SUBMIVANTA Home">
            <SubmivantaLogo variant="compact" size="md" />
          </Link>
          
          <div className="home-nav-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it Works</a>
            <a href="#about">About</a>
          </div>

          <div className="home-nav-actions">
            {user ? (
              <Link to={`/${user.role}`} className="btn-primary">Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">Log in</Link>
                <Link to="/register" className="btn-primary">Get Started</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <header className="home-hero">
        <div className="home-hero-container">
          <div className="home-hero-content">
            <div className="hero-brand-pill">
              <span className="pill-dot" />
              <span>Collect. Track. Complete.</span>
            </div>
            <h1>
              Intelligent Student<br/>
              <span className="text-gradient">Information & Tracking</span>
            </h1>
            <p className="home-hero-subtext">
              <strong>SUBMIVANTA</strong> is an intelligent platform that simplifies student information collection, automates response tracking, identifies missing student details, and sends automated reminders to ensure complete student records.
            </p>
            <div className="home-hero-buttons">
              <Link to="/register" className="btn-primary">
                Get Started <ArrowRight size={18} />
              </Link>
              <a href="#features" className="btn-ghost">
                Explore Platform
              </a>
            </div>
          </div>
          
          <div className="home-hero-visual">
            <div className="hero-mock-card ds-card">
              <div className="mock-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <SubmivantaIcon size={20} />
                  <h3>SUBMIVANTA Live Stream</h3>
                </div>
                <span className="status-tag live">Real-time</span>
              </div>
              <div className="mock-list">
                <div className="mock-item">
                  <div className="mock-avatar">AJ</div>
                  <div className="mock-info">
                    <strong>Arun Kumar</strong>
                    <span>CSE • 3rd Year</span>
                  </div>
                  <span className="status-tag approved">Complete</span>
                </div>
                <div className="mock-item">
                  <div className="mock-avatar">PS</div>
                  <div className="mock-info">
                    <strong>Priya Sharma</strong>
                    <span>IT • 2nd Year</span>
                  </div>
                  <span className="status-tag pending">Tracked</span>
                </div>
                <div className="mock-item">
                  <div className="mock-avatar">MD</div>
                  <div className="mock-info">
                    <strong>Maya Das</strong>
                    <span>AI&DS • 4th Year</span>
                  </div>
                  <span className="status-tag review">Reminded</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Stats Strip */}
      <section className="home-stats">
        <div className="home-stats-container">
          <div className="stat-item">
            <h2 className="text-gradient">10x</h2>
            <p>Faster Data Collection</p>
          </div>
          <div className="stat-item">
            <h2 className="text-gradient">99.9%</h2>
            <p>Student Record Completeness</p>
          </div>
          <div className="stat-item">
            <h2 className="text-gradient">100%</h2>
            <p>Automated Follow-ups</p>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="home-features">
        <div className="home-features-container">
          <div className="feature-card ds-card ds-feature-card">
            <div className="icon-chip violet"><FileText size={20} /></div>
            <h3>Intelligent Collection</h3>
            <p>Auto-fill and validate student submissions seamlessly with role-based distribution and smart input validation.</p>
          </div>
          
          <div className="feature-card ds-card ds-feature-card">
            <div className="icon-chip pink"><Clock size={20} /></div>
            <h3>Automated Response Tracking</h3>
            <p>Set it and forget it. SUBMIVANTA automatically chases missing student information and identifies overdue submissions.</p>
          </div>
          
          <div className="feature-card ds-card ds-feature-card">
            <div className="icon-chip teal"><CheckCircle size={20} /></div>
            <h3>Google Sheets Sync</h3>
            <p>Synchronize student records with Google Sheets in real-time with automatic column detection and status tracking.</p>
          </div>
        </div>
      </section>

      {/* Brand & Platform Architecture */}
      <section id="about" className="home-about" style={{ padding: '80px 24px', background: 'var(--surface)' }}>
        <div style={{ maxWidth: '1000px', margin: '0 auto', textAlign: 'center' }}>
          <SubmivantaLogo variant="full" size="lg" className="about-brand-logo" />
          <p style={{ marginTop: '20px', color: 'var(--text-secondary)', fontSize: '1.1rem', lineHeight: '1.7', maxWidth: '780px', margin: '20px auto 0' }}>
            <strong>SUBMIVANTA</strong> – An Intelligent Student Information Collection and Automated Response Tracking System for Educational Institutions.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '24px', marginTop: '48px', textAlign: 'left' }}>
            <div className="ds-card" style={{ padding: '24px', background: 'var(--background)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <Layers size={20} color="var(--primary)" />
                <h4 style={{ margin: 0, fontWeight: 700 }}>SUBMI</h4>
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                Inspired by student submissions, rapid intake, and multi-channel response aggregation across institutions.
              </p>
            </div>
            <div className="ds-card" style={{ padding: '24px', background: 'var(--background)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <Sparkles size={20} color="#8b5cf6" />
                <h4 style={{ margin: 0, fontWeight: 700 }}>VANTA</h4>
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                A distinctive, modern technology-inspired brand identity providing strategic vantage into missing data and completion.
              </p>
            </div>
            <div className="ds-card" style={{ padding: '24px', background: 'var(--background)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <ShieldCheck size={20} color="#10b981" />
                <h4 style={{ margin: 0, fontWeight: 700 }}>Complete</h4>
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                Guaranteed student profile accuracy through automated email reminders, Google Sheet sync, and audit trails.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ padding: '32px 24px', borderTop: '1px solid var(--border)', background: 'var(--background)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <SubmivantaLogo variant="compact" size="sm" />
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            © {new Date().getFullYear()} SUBMIVANTA. Collect. Track. Complete. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Home;
