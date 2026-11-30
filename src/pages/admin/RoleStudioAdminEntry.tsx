import { BrowserRouter } from 'react-router-dom';
import { AdminAuthProvider, useAdminAuth } from '../../context/AdminAuthContext';
import MandatoryTotpSetupGate from '../../components/admin/MandatoryTotpSetupGate';
import { canAccessAdminRoute } from '../../utils/admin-permissions';
import AdminLogin from './AdminLogin';
import RoleStudioReview from './RoleStudioReview';

function StudioDashboard() {
  const { user, isAuthenticated, logout, updateUser } = useAdminAuth();
  if (!isAuthenticated) return <AdminLogin afterLogin="/admin/role-studio" />;
  if (user?.totpEnabled === false) {
    return <MandatoryTotpSetupGate onActivated={() => updateUser?.({ totpEnabled: true })} />;
  }
  const allowed = canAccessAdminRoute(user?.role, '/admin/organizer-registrations', user?.pageAccess);
  return <main className="min-h-screen px-4 py-6 sm:px-8">
    <nav aria-label="Admin navigation" className="mx-auto mb-7 flex max-w-6xl items-center justify-between gap-4 text-sm">
      <a className="text-zinc-300 underline" href="/admin">Back to dashboard</a>
      <button className="text-zinc-300 underline" onClick={logout}>Sign out</button>
    </nav>
    {allowed ? <RoleStudioReview /> : <p role="alert" className="mx-auto max-w-6xl">Role Studio requires Super Admin access.</p>}
  </main>;
}

export default function RoleStudioAdminEntry() {
  return <BrowserRouter><AdminAuthProvider><StudioDashboard /></AdminAuthProvider></BrowserRouter>;
}
