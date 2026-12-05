import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './store.jsx';
import { Layout } from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import AttendancePage from './pages/AttendancePage.jsx';
import TransportPage from './pages/TransportPage.jsx';
import ContactsPage from './pages/ContactsPage.jsx';
import ActivitiesPage from './pages/ActivitiesPage.jsx';
import ReservationsPage from './pages/ReservationsPage.jsx';
import StaffingPage from './pages/StaffingPage.jsx';
import DocumentsPage from './pages/DocumentsPage.jsx';
import MasterPage from './pages/MasterPage.jsx';
import RequestsPage from './pages/RequestsPage.jsx';

function RequireAuth({ children }) {
  const app = useApp();
  return app?.session ? children : <Navigate to="/" replace />;
}

export default function App() {
  // HMR で AppProvider が差し替わる瞬間だけ null になり得るので参照を防ぐ
  const session = useApp()?.session ?? null;

  return (
    <Routes>
      <Route path="/" element={session ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/transport" element={<TransportPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/activities" element={<ActivitiesPage />} />
        <Route path="/activities/:id" element={<ActivitiesPage />} />
        <Route path="/reservations" element={<ReservationsPage />} />
        <Route path="/staffing" element={<StaffingPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/master" element={<MasterPage />} />
        <Route path="/requests" element={<RequestsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
