import React, { useState, useEffect, useCallback } from 'react';
import { getRoster, getClasses } from '../../services/rosterService';
import { DataTable } from '../common/DataTable';
import { Button } from '../common/Button';
import { StateView } from '../common/StateView';
import { Users, Upload, UserPlus, GraduationCap, CheckCircle2 } from 'lucide-react';
import RosterImportWizard from './RosterImportWizard';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';

const RosterManagement = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState(false);
  
  // Pagination & Filters
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ department: '', year: '', section: '', status: '', linked: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rosterRes, classesRes] = await Promise.all([
        getRoster({ page, limit: 10, search, ...filters }),
        getClasses()
      ]);
      if (rosterRes.success) {
        setStudents(rosterRes.data);
        setTotal(rosterRes.total);
      }
      if (classesRes.success) {
        setClasses(classesRes.data);
      }
    } catch (error) {
      console.error('Failed to load roster data', error);
    } finally {
      setLoading(false);
    }
  }, [page, search, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSearch = (val) => {
    setSearch(val);
    setPage(1);
  };

  const handleFilterChange = (key, val) => {
    setFilters(prev => ({ ...prev, [key]: val }));
    setPage(1);
  };

  const columns = [
    { header: 'Reg. Number', field: 'registerNumber', width: '15%' },
    { 
      header: 'Name', 
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{row.name}</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--sub)' }}>{row.email || 'No email'}</span>
        </div>
      ),
      width: '30%' 
    },
    { 
      header: 'Class', 
      render: (row) => `${row.department} ${row.year}-${row.section}`, 
      width: '15%' 
    },
    { header: 'Phone', field: 'phone', width: '15%' },
    { 
      header: 'Registration', 
      render: (row) => (
        row.linkedUser 
          ? <span className="status-tag approved"><CheckCircle2 size={12} style={{marginRight: 4}}/> Registered</span> 
          : <span className="status-tag pending">Pending</span>
      ), 
      width: '15%' 
    },
    { 
      header: 'Status', 
      render: (row) => (
        <span className={`status-tag ${row.status === 'active' ? 'live' : 'error'}`}>{row.status}</span>
      ), 
      width: '10%' 
    }
  ];

  const uniqueDepts = [...new Set(classes.map(c => c.department))];
  const totalRegistered = students.filter(s => s.linkedUser).length; // rough estimate for current page, ideally from API

  return (
    <div style={{ paddingBottom: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h2>Student Roster</h2>
          <p style={{ color: 'var(--sub)', margin: 0 }}>Manage official student lists for form assignments and tracking.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Button onClick={() => setShowImport(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Upload size={16} /> Import Roster
          </Button>
        </div>
      </div>

      <div className="kpi-row" style={{ marginBottom: '2rem' }}>
        <div className="ds-card ds-feature-card kpi-card">
          <div className="icon-chip violet" style={{ width: 32, height: 32 }}><Users size={16} /></div>
          <div className="kpi-label">Total Students</div>
          <div className="kpi-value">{total}</div>
        </div>
        <div className="ds-card ds-feature-card kpi-card">
          <div className="icon-chip teal" style={{ width: 32, height: 32 }}><GraduationCap size={16} /></div>
          <div className="kpi-label">Classes / Sections</div>
          <div className="kpi-value">{classes.length}</div>
        </div>
      </div>

      <div className="ds-card" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          {user.role === 'admin' && (
            <select className="ds-input" style={{ width: '150px' }} value={filters.department} onChange={e => handleFilterChange('department', e.target.value)}>
              <option value="">All Depts</option>
              {uniqueDepts.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          )}
          <select className="ds-input" style={{ width: '120px' }} value={filters.year} onChange={e => handleFilterChange('year', e.target.value)}>
            <option value="">All Years</option>
            {[1, 2, 3, 4].map(y => <option key={y} value={y}>Year {y}</option>)}
          </select>
          <select className="ds-input" style={{ width: '150px' }} value={filters.linked} onChange={e => handleFilterChange('linked', e.target.value)}>
            <option value="">All Registration</option>
            <option value="true">Registered</option>
            <option value="false">Pending</option>
          </select>
        </div>
      </div>

      <DataTable 
        columns={columns}
        data={students}
        loading={loading}
        searchPlaceholder="Search by name, reg no, email..."
        searchValue={search}
        onSearchChange={handleSearch}
        emptyMessage="No students found in the roster. Import a class list to begin."
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
        <span style={{ fontSize: '0.9rem', color: 'var(--sub)' }}>Showing page {page}</span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-ghost" style={{ padding: '0.5rem 1rem' }}>Prev</Button>
          <Button onClick={() => setPage(p => p + 1)} disabled={students.length < 10} className="btn-ghost" style={{ padding: '0.5rem 1rem' }}>Next</Button>
        </div>
      </div>

      {showImport && (
        <RosterImportWizard 
          onClose={() => setShowImport(false)}
          onComplete={loadData}
        />
      )}
    </div>
  );
};

export default RosterManagement;
