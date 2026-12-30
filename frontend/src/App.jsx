import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout/Layout';
import Login from './pages/Login/Login';
import Dashboard from './pages/Dashboard/Dashboard';
import Users from './pages/Users/Users';
import CostCenters from './pages/CostCenters/CostCenters';
import Policies from './pages/Policies/Policies';
import Requests from './pages/Requests/Requests';
import TravelForm from './pages/TravelForm/TravelForm';
import RequestDetail from './pages/RequestDetail/RequestDetail';
import Bookings from './pages/Bookings/Bookings';
import Expenses from './pages/Expenses/Expenses';
import Reports from './pages/Reports/Reports';
import AuditLogs from './pages/AuditLogs/AuditLogs';
import Profile from './pages/Profile/Profile';
import Payments from './pages/Payments/Payments';
import Notifications from './pages/Notifications/Notifications';
import { NotificationProvider } from './context/NotificationContext';

function Guard({ roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-loading" role="status">Loading your workspace…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  if (user.mustChangePassword && location.pathname !== '/profile') return <Navigate to="/profile" replace />;
  return <Outlet />;
}
export default function App() {
  const { user } = useAuth();
  return <Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/forgot-password" element={<Login mode="forgot" />} />
    <Route path="/reset-password" element={<Login mode="reset" />} />
    <Route element={<Guard />}><Route element={<NotificationProvider key={user?._id||user?.id}><Layout /></NotificationProvider>}>
      <Route index element={<Dashboard />} />
      <Route path="profile" element={<Profile />} />
      <Route element={<Guard roles={['Employee', 'Manager', 'Finance']} />}><Route path="notifications" element={<Notifications />} /></Route>
      <Route path="requests" element={<Requests />} />
      <Route path="requests/:id" element={<RequestDetail />} />
      <Route element={<Guard roles={['Admin']} />}>
        <Route path="users" element={<Users />} /><Route path="audit-logs" element={<AuditLogs />} />
      </Route>
      <Route element={<Guard roles={['Employee']} />}>
        <Route path="requests/new" element={<TravelForm />} /><Route path="requests/:id/edit" element={<TravelForm />} />
      </Route>
      <Route element={<Guard roles={['Admin', 'Finance']} />}><Route path="cost-centers" element={<CostCenters />} /><Route path="payments" element={<Payments />} /><Route path="expenses" element={<Expenses />} /></Route>
      <Route element={<Guard roles={['Admin', 'Finance', 'Manager']} />}><Route path="policies" element={<Policies />} /></Route>
      <Route element={<Guard roles={['Manager']} />}><Route path="reports" element={<Reports />} /></Route>
      <Route element={<Guard roles={['Admin', 'Finance', 'Employee']} />}>
        <Route path="bookings" element={<Bookings />} />
      </Route>
      <Route path="reimbursements" element={<Navigate to="/bookings" replace />} />
      <Route path="*" element={<div className="empty-state">Page not found. Choose a page from the sidebar.</div>} />
    </Route></Route>
  </Routes>;
}
