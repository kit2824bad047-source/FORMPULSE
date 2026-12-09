import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import NotificationsPage from './pages/NotificationsPage';
import AdminDashboard from './pages/dashboards/AdminDashboard';
import FacultyDashboard from './pages/dashboards/FacultyDashboard';
import StudentDashboard from './pages/dashboards/StudentDashboard';
import GoogleSheetTrackerPage from './pages/dashboards/GoogleSheetTrackerPage';
import SheetTrackingDashboardPage from './pages/dashboards/SheetTrackingDashboardPage';
import ProtectedRoute from './components/ProtectedRoute';
import { motion, MotionConfig } from 'framer-motion';

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
        style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route element={<ProtectedRoute allowedRoles={['admin', 'faculty', 'student']} />}>
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['faculty']} />}>
            <Route path="/faculty" element={<FacultyDashboard />} />
            <Route path="/faculty/google-sheet" element={<GoogleSheetTrackerPage />} />
            <Route path="/faculty/google-sheet/tracking" element={<SheetTrackingDashboardPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['student']} />}>
            <Route path="/student" element={<StudentDashboard />} />
          </Route>
        </Routes>
      </motion.div>
    </MotionConfig>
  );
}

export default App;
