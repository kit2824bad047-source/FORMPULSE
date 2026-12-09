import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, CheckCircle, AlertCircle, X, Download, FileSpreadsheet, ChevronRight, ChevronLeft } from 'lucide-react';
import { Button } from '../common/Button';
import { importPreview, importCommit, downloadTemplateUrl } from '../../services/rosterService';
import { useAuth } from '../../contexts/AuthContext';

const RosterImportWizard = ({ onClose, onComplete }) => {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [commitResult, setCommitResult] = useState(null);
  const fileInputRef = useRef();

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError('');
    }
  };

  const handlePreview = async () => {
    if (!file) {
      setError('Please select a file first.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await importPreview(file);
      if (res.success) {
        setPreviewData(res.data);
        setStep(2);
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to preview file.');
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await importCommit(previewData.valid);
      if (res.success) {
        setCommitResult(res.data);
        setStep(3);
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to commit import.');
    } finally {
      setLoading(false);
    }
  };

  const downloadErrorCsv = () => {
    if (!previewData || previewData.errors.length === 0) return;
    let csv = 'Row Number,Register Number,Name,Error\n';
    previewData.errors.forEach(err => {
      csv += `${err.rowNumber},${err.data.registerNumber || ''},${err.data.name || ''},"${err.errors.join('; ')}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Import_Errors.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="ds-modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="ds-card" style={{ width: '90%', maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto', position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--sub)' }}>
          <X size={20} />
        </button>

        <div style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--line)', paddingBottom: '1rem' }}>
          <h2 style={{ margin: '0 0 0.5rem' }}>Import Student Roster</h2>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', color: 'var(--sub)', fontSize: '0.85rem' }}>
            <span style={{ color: step >= 1 ? 'var(--violet)' : 'var(--sub)' }}>1. Upload</span>
            <ChevronRight size={14} />
            <span style={{ color: step >= 2 ? 'var(--violet)' : 'var(--sub)' }}>2. Preview</span>
            <ChevronRight size={14} />
            <span style={{ color: step >= 3 ? 'var(--violet)' : 'var(--sub)' }}>3. Complete</span>
          </div>
        </div>

        {error && <div className="auth-message error" style={{ marginBottom: '1rem' }}><AlertCircle size={16} /> {error}</div>}

        {step === 1 && (
          <div>
            {user?.role === 'faculty' && (!user?.department || !user?.department.trim()) && (
              <div className="auth-message error" style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={18} />
                <span>Your faculty account is not assigned to a department. Please contact the administrator.</span>
              </div>
            )}
            <div 
              style={{ border: '2px dashed var(--line)', borderRadius: 'var(--radius-card)', padding: '3rem 2rem', textAlign: 'center', cursor: 'pointer', background: 'var(--bg)', marginBottom: '1.5rem' }}
              onClick={() => fileInputRef.current.click()}
            >
              <FileSpreadsheet size={48} style={{ color: 'var(--violet)', marginBottom: '1rem' }} />
              <h3 style={{ margin: '0 0 0.5rem' }}>{file ? file.name : 'Click or Drag to Upload'}</h3>
              <p style={{ margin: 0, color: 'var(--sub)', fontSize: '0.9rem' }}>Accepts .csv or .xlsx (Max 5,000 rows)</p>
              <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" style={{ display: 'none' }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <a href={downloadTemplateUrl()} download style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                <Download size={16} /> Download Template
              </a>
              <Button onClick={handlePreview} disabled={!file || loading}>
                {loading ? 'Processing...' : 'Next: Preview'}
              </Button>
            </div>
          </div>
        )}

        {step === 2 && previewData && (
          <div>
            {previewData.errors.some(err => err.errors.some(e => e.includes('not assigned to a department'))) && (
              <div className="auth-message error" style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={18} />
                <span>Your faculty account is not assigned to a department. Please contact the administrator.</span>
              </div>
            )}

            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
              <div className="ds-card" style={{ flex: 1, padding: '1rem', borderLeft: '4px solid var(--teal)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--sub)', textTransform: 'uppercase' }}>Valid Rows</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{previewData.valid.length}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--sub)' }}>({previewData.counts.new} new, {previewData.counts.update} updates)</div>
              </div>
              <div className="ds-card" style={{ flex: 1, padding: '1rem', borderLeft: '4px solid var(--red)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--sub)', textTransform: 'uppercase' }}>Errors</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{previewData.errors.length}</div>
              </div>
            </div>

            {previewData.errors.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h4 style={{ margin: 0, color: 'var(--red)' }}>Rows with Errors</h4>
                  <button onClick={downloadErrorCsv} style={{ background: 'transparent', border: 'none', color: 'var(--violet)', cursor: 'pointer', fontSize: '0.85rem' }}>Download Errors (CSV)</button>
                </div>
                <div className="ds-table-wrapper" style={{ maxHeight: '200px' }}>
                  <table className="ds-table">
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Reg No</th>
                        <th>Error</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.errors.slice(0, 10).map((err, i) => (
                        <tr key={i} style={{ background: 'rgba(239, 68, 68, 0.05)' }}>
                          <td>{err.rowNumber}</td>
                          <td>{err.data.registerNumber}</td>
                          <td style={{ color: 'var(--red)', fontSize: '0.85rem' }}>{err.errors.join(', ')}</td>
                        </tr>
                      ))}
                      {previewData.errors.length > 10 && (
                        <tr><td colSpan={3} style={{ textAlign: 'center' }}>And {previewData.errors.length - 10} more...</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button onClick={() => setStep(1)} disabled={loading} style={{ background: 'var(--card)', color: 'var(--ink)' }}>
                Back
              </Button>
              <Button onClick={handleCommit} disabled={previewData.valid.length === 0 || loading}>
                {loading ? 'Importing...' : `Import ${previewData.valid.length} valid rows`}
              </Button>
            </div>
          </div>
        )}

        {step === 3 && commitResult && (
          <div style={{ textAlign: 'center', padding: '2rem 0' }}>
            <CheckCircle size={48} style={{ color: 'var(--teal)', margin: '0 auto 1rem' }} />
            <h3 style={{ marginBottom: '1.5rem' }}>Import Complete!</h3>
            
            <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', marginBottom: '2rem' }}>
              <div>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--teal)' }}>{commitResult.created}</div>
                <div style={{ fontSize: '0.9rem', color: 'var(--sub)' }}>Students Created</div>
              </div>
              <div>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--violet)' }}>{commitResult.updated}</div>
                <div style={{ fontSize: '0.9rem', color: 'var(--sub)' }}>Students Updated</div>
              </div>
            </div>

            <Button onClick={() => { onClose(); onComplete(); }}>
              Close & Refresh
            </Button>
          </div>
        )}

      </motion.div>
    </div>
  );
};

export default RosterImportWizard;
