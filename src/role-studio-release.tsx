import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const Page = window.location.pathname.startsWith('/admin/')
  ? lazy(() => import('./pages/admin/RoleStudioAdminEntry'))
  : lazy(() => import('./pages/RoleStudio'));

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<p className="p-6" role="status">Opening Role Studio…</p>}>
    <Page />
  </Suspense>,
);
