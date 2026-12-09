import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import { Card } from '../../components/common/Card';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Inbox, Table, Settings, CheckCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { 
  getActiveConnection, 
  connectGoogleSheet,
  changeSheetConnection, 
  disconnectSheetConnection, 
  syncActiveSheet,
  updateAdvancedSettings,
  fetchSheetHeaders,
  validateSheet
} from '../../services/sheetService';

// Extracted Sub-Components
import SheetConnectionOverview from '../../components/sheets/SheetConnectionOverview';
import SheetConnectCard from '../../components/sheets/SheetConnectCard';
import SheetFirstSyncSuccess from '../../components/sheets/SheetFirstSyncSuccess';
import SheetChangeModal from '../../components/sheets/SheetChangeModal';
import SheetDisconnectModal from '../../components/sheets/SheetDisconnectModal';
import SheetTabSelectModal from '../../components/sheets/SheetTabSelectModal';

const GoogleSheetTrackerPage = () => {
  const navigate = useNavigate();

  // Page States: 'loading' | 'connected' | 'not_connected' | 'connecting' | 'saved' | 'manual_mapping'
  const [pageState, setPageState] = useState('loading');
  const [activeConnection, setActiveConnection] = useState(null);
  const [studentCount, setStudentCount] = useState(0);

  // New Sheet Input
  const [newUrl, setNewUrl] = useState('');
  const [connectingStep, setConnectingStep] = useState(0); // 0: Idle, 1: Analyzing Sheet, 2: Sheet Connected, 3: Analyzing students, 4: Ready
  const [connectingMessage, setConnectingMessage] = useState('');
  const [validationError, setValidationError] = useState('');
  const [manualMapping, setManualMapping] = useState(null); // { headers: [], suggested: [], selected: '', isChange: boolean }

  // Modals & Action States
  const [showChangeModal, setShowChangeModal] = useState(false);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [firstSyncResult, setFirstSyncResult] = useState(null);

  // Tab Selection States
  const [showTabSelectionModal, setShowTabSelectionModal] = useState(false);
  const [availableTabs, setAvailableTabs] = useState([]);
  const [selectedTab, setSelectedTab] = useState('');
  const [isChangeFlow, setIsChangeFlow] = useState(false);

  // Advanced Tracking Settings (Optional Collapsible)
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [availableHeaders, setAvailableHeaders] = useState([]);
  const [advIdColumn, setAdvIdColumn] = useState('');
  const [advNameColumn, setAdvNameColumn] = useState('');
  const [advEmailColumn, setAdvEmailColumn] = useState('');
  const [advExcludedColumns, setAdvExcludedColumns] = useState([]);
  const [advDeadlineAt, setAdvDeadlineAt] = useState('');
  const [savingAdvanced, setSavingAdvanced] = useState(false);
  const [advancedSuccessMsg, setAdvancedSuccessMsg] = useState('');

  // Toast Notification
  const [toast, setToast] = useState(null);

  const showToast = (type, title, message) => {
    setToast({ type, title, message });
    setTimeout(() => setToast(null), 5000);
  };

  const navItems = [
    { id: 'forms', label: 'My Workspace', icon: Activity },
    { id: 'responses', label: 'Quick Reviews', icon: Inbox },
    { id: 'sheets', label: 'Google Sheets', icon: Table },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const handleTabChange = (tabId) => {
    if (tabId === 'sheets') return;
    navigate('/faculty', { state: { activeTab: tabId } });
  };

  // 1. Fetch Active Connection on Mount
  const loadConnection = async () => {
    try {
      setPageState('loading');
      const res = await getActiveConnection();
      if (res && res.connected && res.data) {
        setActiveConnection(res.data);
        setStudentCount(res.studentCount || 0);
        setPageState('connected');
        
        // Pre-fill advanced settings
        setAdvIdColumn(res.data.studentIdColumn || '');
        setAdvNameColumn(res.data.studentNameColumn || '');
        setAdvEmailColumn(res.data.studentEmailColumn || '');
        setAdvExcludedColumns(res.data.excludedColumns || []);
        if (res.data.deadlineAt) {
          const d = new Date(res.data.deadlineAt);
          d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
          setAdvDeadlineAt(d.toISOString().slice(0, 16));
        } else {
          setAdvDeadlineAt('');
        }
      } else {
        setActiveConnection(null);
        setStudentCount(0);
        setPageState('not_connected');
      }
    } catch (err) {
      console.error('Error fetching Google Sheet connection:', err);
      setActiveConnection(null);
      setPageState('not_connected');
    }
  };

  useEffect(() => {
    loadConnection();
  }, []);

  // Fetch headers for advanced settings if opened
  useEffect(() => {
    if (showAdvanced && activeConnection && availableHeaders.length === 0) {
      const loadHeaders = async () => {
        try {
          const res = await fetchSheetHeaders(activeConnection.spreadsheetId, activeConnection.selectedSheetName || 'Sheet1');
          if (res && res.data) {
            setAvailableHeaders(res.data);
          }
        } catch (err) {
          console.warn('Could not fetch headers for advanced settings:', err.message);
        }
      };
      loadHeaders();
    }
  }, [showAdvanced, activeConnection]);

  // 2. Connect Sheet Flow & Change Sheet Flow
  const handleValidateUrl = async (isChange = false) => {
    if (!newUrl.trim()) return;
    setValidationError('');
    setIsChangeFlow(isChange);
    
    if (!isChange) {
      setPageState('connecting');
      setConnectingStep(1);
      setConnectingMessage('Validating Spreadsheet...');
    } else {
      setConnectingStep(1);
      setConnectingMessage('Validating & analyzing new sheet...');
    }

    try {
      const res = await validateSheet(newUrl.trim());
      if (res && res.success && res.data) {
        const tabs = res.data.sheets || [];
        setAvailableTabs(tabs);
        
        if (tabs.length === 1) {
          proceedWithConnection(tabs[0], isChange);
        } else if (tabs.length > 1) {
          setSelectedTab(tabs[0].title);
          setShowChangeModal(false);
          setShowTabSelectionModal(true);
          if (!isChange) setPageState('not_connected');
        } else {
          setValidationError('No valid tabs found in this spreadsheet.');
          if (!isChange) setPageState('not_connected');
        }
      } else {
        setValidationError(res?.message || 'Invalid spreadsheet or permission denied.');
        if (!isChange) setPageState('not_connected');
      }
    } catch (err) {
      if (err.code === 'STUDENT_IDENTIFIER_NOT_FOUND' && err.detectedHeaders) {
        setManualMapping({
          headers: err.detectedHeaders,
          suggested: err.suggestedHeaders || [],
          selected: '',
          isChange
        });
        setPageState('manual_mapping');
      } else {
        setValidationError(err.message || 'Unable to validate Google Sheet.');
        if (!isChange) setPageState('not_connected');
      }
    }
  };

  const proceedWithConnection = async (tab, isChange) => {
    setShowTabSelectionModal(false);
    setValidationError('');
    setPageState('connecting');
    setConnectingStep(2);
    setConnectingMessage('✓ Sheet Connected. Analyzing...');
    
    let selectedTitle = typeof tab === 'object' ? tab.title : tab;
    let selectedId = '';
    
    if (typeof tab === 'object') {
      selectedId = tab.sheetId;
    } else {
      const found = availableTabs.find(t => t.title === tab);
      if (found) selectedId = found.sheetId;
    }
    
    try {
      let res;
      if (isChange) {
        res = await changeSheetConnection(newUrl.trim(), selectedTitle, selectedId);
      } else {
        res = await connectGoogleSheet(newUrl.trim(), selectedTitle, selectedId);
      }

      if (res && res.success) {
        setConnectingStep(3);
        const count = res.summary?.totalStudents || res.summary?.studentsProcessed || 0;
        setConnectingMessage(`Analyzing ${count > 0 ? count : 'student'} records...`);
        await new Promise(r => setTimeout(r, 700));

        setConnectingStep(4);
        setConnectingMessage('✓ Tracking Ready');
        await new Promise(r => setTimeout(r, 500));

        setFirstSyncResult({
          spreadsheetName: res.connection?.spreadsheetName || (isChange ? 'New Sheet' : 'Student Information'),
          studentsProcessed: count,
          completed: res.summary?.completed || 0,
          partial: res.summary?.partial || 0,
          notStarted: res.summary?.notStarted || 0,
          invalid: res.summary?.invalid || 0,
          lastSyncedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

        setActiveConnection(res.connection);
        setStudentCount(count);
        setPageState('saved');
        showToast('success', isChange ? 'Google Sheet Changed' : 'Google Sheet Connected', isChange ? 'Previous sheet archived and new sheet automatically analyzed.' : 'SUBMIVANTA automatically analyzed student fields and synchronized tracking records.');
      } else {
        setValidationError(res?.message || 'Unable to connect to Google Sheet.');
        setPageState('not_connected');
      }
    } catch (err) {
      if (err.code === 'STUDENT_IDENTIFIER_NOT_FOUND' && err.detectedHeaders) {
        setManualMapping({
          headers: err.detectedHeaders,
          suggested: err.suggestedHeaders || [],
          selected: '',
          isChange
        });
        setPageState('manual_mapping');
      } else {
        setValidationError(err.message || 'Failed to connect sheet.');
        setPageState('not_connected');
      }
    }
  };

  const handleManualMappingSubmit = async () => {
    if (!manualMapping || !manualMapping.selected) return;
    setPageState('connecting');
    setConnectingStep(2);
    setConnectingMessage('✓ Applying custom mapping & analyzing records...');

    try {
      let res;
      const selectedTitle = selectedTab || 'Sheet1';
      const selectedId = availableTabs.find(t => t.title === selectedTitle)?.sheetId || '';
      
      const payload = {
        spreadsheetUrl: newUrl.trim(),
        sheetName: selectedTitle,
        sheetId: selectedId,
        studentIdColumn: manualMapping.selected
      };

      if (manualMapping.isChange) {
        res = await changeSheetConnection(newUrl.trim(), selectedTitle, selectedId, payload.studentIdColumn);
      } else {
        res = await connectGoogleSheet(newUrl.trim(), selectedTitle, selectedId, payload.studentIdColumn);
      }

      if (res && res.success) {
        setConnectingStep(3);
        const count = res.summary?.totalStudents || res.summary?.studentsProcessed || 0;
        setConnectingMessage(`Analyzing ${count > 0 ? count : 'student'} records...`);
        await new Promise(r => setTimeout(r, 700));

        setConnectingStep(4);
        setConnectingMessage('✓ Tracking Ready');
        await new Promise(r => setTimeout(r, 500));

        setFirstSyncResult({
          spreadsheetName: res.connection?.spreadsheetName || (manualMapping.isChange ? 'New Sheet' : 'Student Information'),
          studentsProcessed: count,
          completed: res.summary?.completed || 0,
          partial: res.summary?.partial || 0,
          notStarted: res.summary?.notStarted || 0,
          invalid: res.summary?.invalid || 0,
          lastSyncedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

        setActiveConnection(res.connection);
        setStudentCount(count);
        setPageState('saved');
        setManualMapping(null);
        showToast('success', manualMapping.isChange ? 'Google Sheet Changed' : 'Google Sheet Connected', 'Mapping applied and records synchronized.');
      } else {
        setValidationError(res?.message || 'Unable to connect to Google Sheet.');
        setPageState('not_connected');
      }
    } catch (err) {
      setValidationError(err.message || 'Error applying manual mapping.');
      setPageState('not_connected');
    }
  };

  const handleDisconnectConfirm = async () => {
    try {
      setDisconnecting(true);
      await disconnectSheetConnection();
      setShowDisconnectModal(false);
      setActiveConnection(null);
      setStudentCount(0);
      setPageState('not_connected');
      showToast('success', 'Google Sheet Disconnected', 'Automatic synchronization stopped. Historical tracking was safely archived.');
    } catch (err) {
      showToast('error', 'Disconnect Failed', err.message || 'Could not disconnect sheet.');
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSyncNow = async () => {
    if (!activeConnection) return;
    try {
      setSyncingNow(true);
      const res = await syncActiveSheet();
      if (res && res.success) {
        showToast('success', 'Sync Completed', `Processed ${res.data?.studentsProcessed || 0} students successfully.`);
        await loadConnection();
      } else {
        showToast('error', 'Sync Failed', res?.message || 'Showing last successfully synchronized data.');
        await loadConnection();
      }
    } catch (err) {
      showToast('error', 'Sync Failed', err.message || 'Google Sheets API temporarily unreachable.');
    } finally {
      setSyncingNow(false);
    }
  };

  const handleSaveAdvancedSettings = async () => {
    setSavingAdvanced(true);
    setAdvancedSuccessMsg('');
    try {
      const payload = {
        studentIdColumn: advIdColumn,
        studentNameColumn: advNameColumn,
        studentEmailColumn: advEmailColumn,
        excludedColumns: advExcludedColumns,
        deadlineAt: advDeadlineAt ? new Date(advDeadlineAt).toISOString() : null,
      };

      const res = await updateAdvancedSettings(payload);
      if (res && res.success) {
        setActiveConnection(res.connection);
        setAdvancedSuccessMsg('Settings saved and tracking recalculated.');
        showToast('success', 'Settings Updated', 'Tracking rules updated and sheet re-analyzed.');
        setTimeout(() => setAdvancedSuccessMsg(''), 4000);
      } else {
        showToast('error', 'Update Failed', res?.message || 'Could not update settings.');
      }
    } catch (err) {
      showToast('error', 'Update Failed', err.message || 'Could not update settings.');
    } finally {
      setSavingAdvanced(false);
    }
  };

  return (
    <DashboardLayout
      role="faculty"
      title="Google Sheet Integration"
      subtitle="Connect an external spreadsheet to automatically detect missing student data and track progress."
      navItems={navItems}
      activeTab="sheets"
      onTabChange={handleTabChange}
    >
      <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        
        {/* Toast Notification Banner */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -15, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              style={{
                padding: '0.85rem 1.25rem',
                borderRadius: '12px',
                background: toast.type === 'success' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                border: `1px solid ${toast.type === 'success' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                color: toast.type === 'success' ? '#10b981' : '#ef4444',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
              }}
            >
              {toast.type === 'success' ? <CheckCircle size={22} color="#34d399" /> : <AlertTriangle size={22} color="#f87171" />}
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{toast.title}</div>
                <div style={{ fontSize: '0.85rem', opacity: 0.9, marginTop: '2px' }}>{toast.message}</div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading State */}
        {pageState === 'loading' && (
          <Card padding="xl" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} style={{ display: 'inline-block', color: '#10b981' }}>
              <RefreshCw size={36} />
            </motion.div>
            <p style={{ marginTop: '1rem', color: 'var(--color-text-secondary)', fontSize: '0.95rem' }}>
              Loading Google Sheet connection status...
            </p>
          </Card>
        )}

        {/* Connected State */}
        {pageState === 'connected' && activeConnection && (
          <SheetConnectionOverview
            activeConnection={activeConnection}
            studentCount={studentCount}
            onOpenDashboard={() => navigate('/faculty/google-sheet/tracking')}
            onSyncNow={handleSyncNow}
            syncingNow={syncingNow}
            onChangeSheet={() => {
              setNewUrl('');
              setValidationError('');
              setShowChangeModal(true);
            }}
            onDisconnect={() => setShowDisconnectModal(true)}
            showAdvanced={showAdvanced}
            onToggleAdvanced={() => setShowAdvanced(!showAdvanced)}
            advIdColumn={advIdColumn}
            setAdvIdColumn={setAdvIdColumn}
            advNameColumn={advNameColumn}
            setAdvNameColumn={setAdvNameColumn}
            advEmailColumn={advEmailColumn}
            setAdvEmailColumn={setAdvEmailColumn}
            advDeadlineAt={advDeadlineAt}
            setAdvDeadlineAt={setAdvDeadlineAt}
            onSaveAdvanced={handleSaveAdvancedSettings}
            savingAdvanced={savingAdvanced}
            advancedSuccessMsg={advancedSuccessMsg}
          />
        )}

        {/* Not Connected / Connecting / Manual Mapping */}
        {['not_connected', 'connecting', 'manual_mapping'].includes(pageState) && (
          <SheetConnectCard
            pageState={pageState}
            newUrl={newUrl}
            onChangeUrl={setNewUrl}
            onConnect={() => handleValidateUrl(false)}
            connectingMessage={connectingMessage}
            connectingStep={connectingStep}
            validationError={validationError}
            manualMapping={manualMapping}
            onSelectManualColumn={(val) => setManualMapping({ ...manualMapping, selected: val })}
            onSubmitManualMapping={handleManualMappingSubmit}
            onCancelManualMapping={() => {
              setManualMapping(null);
              setPageState('not_connected');
            }}
          />
        )}

        {/* First Sync Results */}
        {pageState === 'saved' && firstSyncResult && (
          <SheetFirstSyncSuccess
            firstSyncResult={firstSyncResult}
            onOpenDashboard={() => navigate('/faculty/google-sheet/tracking')}
            onManageConnection={() => loadConnection()}
          />
        )}

        {/* Modals */}
        <SheetChangeModal
          show={showChangeModal}
          onClose={() => setShowChangeModal(false)}
          currentSheetName={activeConnection?.spreadsheetName}
          newUrl={newUrl}
          onChangeUrl={setNewUrl}
          onConfirm={() => handleValidateUrl(true)}
          validationError={validationError}
        />

        <SheetDisconnectModal
          show={showDisconnectModal}
          onClose={() => setShowDisconnectModal(false)}
          sheetName={activeConnection?.spreadsheetName}
          onConfirm={handleDisconnectConfirm}
          disconnecting={disconnecting}
        />

        <SheetTabSelectModal
          show={showTabSelectionModal}
          onClose={() => setShowTabSelectionModal(false)}
          availableTabs={availableTabs}
          selectedTab={selectedTab}
          onSelectTab={setSelectedTab}
          onConfirm={() => proceedWithConnection(selectedTab, isChangeFlow)}
        />

      </div>
    </DashboardLayout>
  );
};

export default GoogleSheetTrackerPage;
