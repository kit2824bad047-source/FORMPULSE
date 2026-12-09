import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import { Card } from '../../components/common/Card';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  RefreshCw, Mail, Activity, Inbox, Table, Settings, AlertTriangle, CheckCircle
} from 'lucide-react';
import { 
  getTrackingData,
  getFieldAnalysis,
  getStudentDetails,
  syncActiveSheet,
  sendManualStudentReminder,
  sendAllManualReminders
} from '../../services/sheetService';

// Sub-components
import SheetTrackingKpis from '../../components/sheets/SheetTrackingKpis';
import SheetFieldAnalysisCard from '../../components/sheets/SheetFieldAnalysisCard';
import SheetTrackingTable from '../../components/sheets/SheetTrackingTable';
import StudentDetailDrawer from '../../components/sheets/StudentDetailDrawer';
import ReminderConfirmModals from '../../components/sheets/ReminderConfirmModals';

const SheetTrackingDashboardPage = () => {
  const navigate = useNavigate();
  
  // Connection and tracking state
  const [connection, setConnection] = useState(null);
  const [students, setStudents] = useState([]);
  const [reminderStats, setReminderStats] = useState(null);
  const [fieldAnalysisData, setFieldAnalysisData] = useState({ fields: [], mostMissing: [] });
  const [loading, setLoading] = useState(true);
  
  // Filtering & pagination states
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | COMPLETE | PARTIAL | NOT_STARTED | INVALID
  const [missingFieldFilter, setMissingFieldFilter] = useState('ALL');
  const [sortConfig, setSortConfig] = useState({ key: 'studentIdentifier', direction: 'asc' });
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loadingStudentDetail, setLoadingStudentDetail] = useState(false);
  
  // Synchronization states
  const [syncing, setSyncing] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const [syncErrorMessage, setSyncErrorMessage] = useState('');
  const [lastSyncSuccessTime, setLastSyncSuccessTime] = useState('');
  const [syncSuccessToast, setSyncSuccessToast] = useState(false);

  // Manual Reminders State
  const [showConfirmModal, setShowConfirmModal] = useState(null); 
  const [showAllConfirmModal, setShowAllConfirmModal] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);
  const [sendingReminderStudentId, setSendingReminderStudentId] = useState(null);
  const [modalError, setModalError] = useState(null);
  const [reminderToast, setReminderToast] = useState(null);

  const navItems = [
    { id: 'forms', label: 'My Workspace', icon: Activity },
    { id: 'responses', label: 'Quick Reviews', icon: Inbox },
    { id: 'sheets', label: 'Google Sheets', icon: Table },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const handleTabChange = (tabId) => {
    navigate('/faculty', { state: { activeTab: tabId } });
  };

  // 1. Load Initial Dashboard Data
  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [trackingRes, analysisRes] = await Promise.all([
        getTrackingData(),
        getFieldAnalysis()
      ]);

      if (trackingRes && trackingRes.configured && trackingRes.connection) {
        setConnection(trackingRes.connection);
        setStudents(trackingRes.students || []);
        setReminderStats(trackingRes.reminderStats || null);
        if (trackingRes.connection.lastSuccessfulSyncAt) {
          setLastSyncSuccessTime(new Date(trackingRes.connection.lastSuccessfulSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
      } else {
        setConnection(null);
        setStudents([]);
      }

      if (analysisRes && analysisRes.success) {
        setFieldAnalysisData({
          fields: analysisRes.fields || [],
          mostMissing: analysisRes.mostMissing || []
        });
      }
    } catch (err) {
      console.error('Error fetching Google Sheet tracking data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // 2. Manual Synchronization
  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncFailed(false);
    setSyncErrorMessage('');

    try {
      const res = await syncActiveSheet();
      if (res && res.success) {
        setSyncSuccessToast(true);
        setTimeout(() => setSyncSuccessToast(false), 4000);
        await loadDashboardData();
      } else if (res && res.syncFailed) {
        setSyncFailed(true);
        setSyncErrorMessage(res.error || 'Google Sheets API error');
        await loadDashboardData();
      } else {
        setSyncFailed(true);
        setSyncErrorMessage(res?.message || 'Synchronization failed');
      }
    } catch (err) {
      setSyncFailed(true);
      setSyncErrorMessage(err.message || 'Network error synchronizing Google Sheet');
    } finally {
      setSyncing(false);
    }
  };

  // 3. Open Student Details Drawer
  const handleOpenStudentDrawer = async (student) => {
    setSelectedStudent(student);
    setDrawerOpen(true);
    setLoadingStudentDetail(true);

    try {
      const res = await getStudentDetails(student._id || student.studentIdentifier);
      if (res && res.success && res.data) {
        setSelectedStudent(res.data);
      }
    } catch (err) {
      console.warn('Could not fetch student details:', err.message);
    } finally {
      setLoadingStudentDetail(false);
    }
  };

  // 4. Send Reminders
  const handleSendSingleReminder = async () => {
    if (!showConfirmModal || !connection || sendingReminder) return;
    const studentId = showConfirmModal.studentIdentifier || showConfirmModal.id;
    setSendingReminder(true);
    setSendingReminderStudentId(studentId);
    setModalError(null);
    try {
      const res = await sendManualStudentReminder(connection._id, studentId);
      if (res && res.success) {
        setReminderToast({
          type: 'success',
          message: `✓ Reminder sent successfully to ${showConfirmModal.studentName || studentId}`
        });
        setTimeout(() => setReminderToast(null), 5000);
        setShowConfirmModal(null);
        await loadDashboardData();
      } else {
        const errorMsg = res?.error || res?.message || 'Failed to send reminder';
        setModalError(errorMsg);
        setReminderToast({
          type: 'error',
          message: `✗ ${errorMsg}`
        });
        setTimeout(() => setReminderToast(null), 5000);
      }
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.error || err.response?.data?.message || err.message || 'Failed to send reminder';
      setModalError(errorMsg);
      setReminderToast({
        type: 'error',
        message: `✗ ${errorMsg}`
      });
      setTimeout(() => setReminderToast(null), 5000);
    } finally {
      setSendingReminder(false);
      setSendingReminderStudentId(null);
    }
  };

  const handleSendAllReminders = async () => {
    if (!connection || sendingReminder) return;
    setSendingReminder(true);
    setModalError(null);
    try {
      const res = await sendAllManualReminders(connection._id);
      if (res && res.success) {
        const summary = res.summary;
        let toastMsg = res.message || 'Reminders processed successfully.';
        let toastType = 'success';
        if (summary) {
          if (summary.failed > 0 && summary.sent > 0) {
            toastMsg = `⚠️ Sent to ${summary.sent} students, ${summary.failed} failed, ${summary.skipped} skipped (${summary.missingEmails || 0} missing email).`;
            toastType = 'warning';
          } else if (summary.sent === 0 && summary.failed > 0) {
            toastMsg = `✗ All ${summary.failed} reminder attempts failed.`;
            toastType = 'error';
          } else if (summary.sent === 0 && summary.skipped > 0) {
            toastMsg = `ℹ️ Skipped ${summary.skipped} students (${summary.missingEmails || 0} missing email, ${summary.completed || 0} completed).`;
            toastType = 'info';
          } else {
            toastMsg = `✓ Sent reminders to ${summary.sent} students.`;
            toastType = 'success';
          }
        }
        setReminderToast({
          type: toastType,
          message: toastMsg
        });
        setTimeout(() => setReminderToast(null), 6000);
        setShowAllConfirmModal(false);
        await loadDashboardData();
      } else {
        const errorMsg = res?.message || res?.error || 'Failed to send reminders';
        setModalError(errorMsg);
        setReminderToast({
          type: 'error',
          message: `✗ ${errorMsg}`
        });
        setTimeout(() => setReminderToast(null), 5000);
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.response?.data?.error || err.message || 'Failed to send bulk reminders';
      setModalError(errorMsg);
      setReminderToast({
        type: 'error',
        message: `✗ ${errorMsg}`
      });
      setTimeout(() => setReminderToast(null), 5000);
    } finally {
      setSendingReminder(false);
    }
  };

  // 5. Summary & Completion Stats
  const summary = useMemo(() => {
    return students.reduce((acc, s) => {
      acc.total++;
      if (s.status === 'COMPLETE') acc.completed++;
      else if (s.status === 'PARTIAL') acc.partial++;
      else if (s.status === 'INVALID') acc.invalid++;
      else acc.notStarted++;

      acc.percentageSum += (s.completionPercentage || 0);
      return acc;
    }, { total: 0, completed: 0, partial: 0, notStarted: 0, invalid: 0, percentageSum: 0 });
  }, [students]);

  const overallCompletion = summary.total > 0
    ? Math.round(summary.percentageSum / summary.total)
    : 0;

  const incompleteStudents = useMemo(() => {
    return students.filter(
      s => s.status !== 'COMPLETE' && s.status !== 'INVALID' && (s.completionPercentage < 100 || (s.missingFields && s.missingFields.length > 0))
    );
  }, [students]);

  const studentsWithEmail = useMemo(() => {
    return incompleteStudents.filter(s => Boolean(s.studentEmail && s.studentEmail.trim()));
  }, [incompleteStudents]);

  const studentsWithoutEmail = useMemo(() => {
    return incompleteStudents.filter(s => !s.studentEmail || !s.studentEmail.trim());
  }, [incompleteStudents]);

  // 6. Filtering & Sorting
  const filteredStudents = useMemo(() => {
    let list = [...students];

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(s => 
        (s.studentName && s.studentName.toLowerCase().includes(q)) ||
        (s.studentIdentifier && String(s.studentIdentifier).toLowerCase().includes(q)) ||
        (s.studentEmail && s.studentEmail.toLowerCase().includes(q))
      );
    }

    if (statusFilter !== 'ALL') {
      list = list.filter(s => s.status === statusFilter);
    }

    if (missingFieldFilter !== 'ALL') {
      list = list.filter(s => s.missingFields && s.missingFields.includes(missingFieldFilter));
    }

    list.sort((a, b) => {
      let valA = a[sortConfig.key];
      let valB = b[sortConfig.key];
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [students, searchTerm, statusFilter, missingFieldFilter, sortConfig]);

  const handleSort = (key) => {
    setSortConfig(curr => ({
      key,
      direction: curr.key === key && curr.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  // Pagination
  const itemsPerPage = 20;
  const totalPages = Math.ceil(filteredStudents.length / itemsPerPage);
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredStudents.slice(start, start + itemsPerPage);
  }, [filteredStudents, currentPage]);

  return (
    <DashboardLayout
      role="faculty"
      title="Google Sheet Tracking Dashboard"
      subtitle="Real-time completion tracking and automated follow-up reminders"
      navItems={navItems}
      activeTab="sheets"
      onTabChange={handleTabChange}
    >
      <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column' }}>
        
        {/* Floating Reminder Toast */}
        <AnimatePresence>
          {reminderToast && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              style={{
                position: 'fixed',
                top: '24px',
                right: '24px',
                zIndex: 1100,
                padding: '0.85rem 1.25rem',
                borderRadius: '10px',
                background: reminderToast.type === 'success' ? '#10b981' : (reminderToast.type === 'warning' ? '#f59e0b' : (reminderToast.type === 'info' ? '#3b82f6' : '#ef4444')),
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.9rem',
                boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              <span>{reminderToast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sync Failed Warning Banner */}
        {syncFailed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            style={{
              padding: '0.85rem 1.25rem',
              borderRadius: '10px',
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#ef4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '1.5rem',
              fontSize: '0.9rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <AlertTriangle size={18} />
              <span>
                <strong>Sync Failed:</strong> Showing last successfully synchronized data {lastSyncSuccessTime ? `(from ${lastSyncSuccessTime})` : ''}.
              </span>
            </div>
            <button
              className="ds-btn ds-btn-secondary"
              onClick={handleSync}
              disabled={syncing}
              style={{ borderColor: 'rgba(239, 68, 68, 0.4)', color: '#ef4444', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
              <span>{syncing ? 'Retrying...' : 'Retry Sync'}</span>
            </button>
          </motion.div>
        )}

        {/* Top Action Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.75rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-text-primary)' }}>
                Google Sheet Tracking
              </h1>
              {connection && (
                <span className="ds-badge ds-badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
                  <span>{connection.spreadsheetName || 'Connected'}</span>
                </span>
              )}
            </div>
            <p style={{ margin: '0.25rem 0 0', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
              Automatic student tracking, missing field detection, and reminders
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {incompleteStudents.length > 0 && (
              <button 
                id="send-all-reminders-button"
                className="ds-btn ds-btn-secondary"
                onClick={() => {
                  setModalError(null);
                  setShowAllConfirmModal(true);
                }}
                disabled={sendingReminder}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem' }}
                title={`${incompleteStudents.length} incomplete students`}
              >
                <Mail size={15} />
                <span>Send Reminders ({incompleteStudents.length} incomplete)</span>
              </button>
            )}

            <button 
              id="dashboard-sync-now-button"
              className="ds-btn ds-btn-primary"
              onClick={handleSync}
              disabled={syncing}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', minWidth: '115px', justifyContent: 'center' }}
            >
              <motion.div animate={{ rotate: syncing ? 360 : 0 }} transition={{ repeat: syncing ? Infinity : 0, duration: 1, ease: 'linear' }}>
                <RefreshCw size={15} />
              </motion.div>
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>

            <button 
              className="ds-btn ds-btn-secondary"
              onClick={() => navigate('/faculty/google-sheet')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.88rem' }}
            >
              <Settings size={15} />
              <span>Connection</span>
            </button>
          </div>
        </div>

        {/* Summary KPIs & Progress */}
        <SheetTrackingKpis
          summary={summary}
          overallCompletion={overallCompletion}
          reminderStats={reminderStats}
        />

        {/* Field Level Analytics */}
        <SheetFieldAnalysisCard
          fieldAnalysisData={fieldAnalysisData}
          missingFieldFilter={missingFieldFilter}
          onSelectFieldFilter={(field) => {
            setMissingFieldFilter(field);
            setCurrentPage(1);
          }}
        />

        {/* Student Table */}
        <SheetTrackingTable
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          missingFieldFilter={missingFieldFilter}
          onClearMissingFieldFilter={() => setMissingFieldFilter('ALL')}
          sortConfig={sortConfig}
          onSort={handleSort}
          paginatedStudents={paginatedStudents}
          filteredStudentsCount={filteredStudents.length}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          totalPages={totalPages}
          itemsPerPage={itemsPerPage}
          onSelectStudent={handleOpenStudentDrawer}
          onOpenReminderModal={(s) => {
            setModalError(null);
            setShowConfirmModal(s);
          }}
          sendingReminderStudentId={sendingReminderStudentId}
        />

        {/* Student Details Drawer */}
        <StudentDetailDrawer
          drawerOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          selectedStudent={selectedStudent}
          connection={connection}
          onOpenReminderModal={(s) => {
            setModalError(null);
            setShowConfirmModal(s);
          }}
        />

        {/* Confirmation Modals */}
        <ReminderConfirmModals
          showConfirmModal={showConfirmModal}
          onCloseConfirmModal={() => {
            setShowConfirmModal(null);
            setModalError(null);
          }}
          onSendSingleReminder={handleSendSingleReminder}
          showAllConfirmModal={showAllConfirmModal}
          onCloseAllConfirmModal={() => {
            setShowAllConfirmModal(false);
            setModalError(null);
          }}
          onSendAllReminders={handleSendAllReminders}
          sendingReminder={sendingReminder}
          modalError={modalError}
          incompleteStudentsCount={incompleteStudents.length}
          studentsWithEmailCount={studentsWithEmail.length}
          studentsWithoutEmailCount={studentsWithoutEmail.length}
        />

      </div>
    </DashboardLayout>
  );
};

export default SheetTrackingDashboardPage;
