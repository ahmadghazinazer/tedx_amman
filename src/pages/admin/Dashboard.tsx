import { lazy, Suspense } from 'react';
import { CalendarDays } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import OperationsOverview from '../../components/admin/OperationsOverview';
import WorkspaceDirectory from '../../components/admin/WorkspaceDirectory';

const TicketingOverview = lazy(() => import('../../components/admin/TicketingOverview'));
const views = [['today', 'Today'], ['workspaces', 'Workspaces'], ['ticketing', 'Ticketing reports']] as const;

export default function Dashboard() {
  const { user } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const requested = location.hash.slice(1);
  const tab = views.some(([id]) => id === requested) ? requested : 'today';
  const select = (id: string) => navigate({ pathname: '/admin', hash: id === 'today' ? '' : '#'+id });
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Amman', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return <div className="max-w-6xl mx-auto space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{tab === 'today' ? 'Today at TEDxAmman' : tab === 'workspaces' ? 'Admin workspaces' : 'Ticketing reports'}</h2>
      <p className="flex items-center gap-2 text-xs text-zinc-400"><CalendarDays aria-hidden="true" size={15}/>{date} · Amman time</p>
    </header>
    <div className="ops-tabs !mt-3" role="tablist" aria-label="Dashboard views">
      {views.map(([id, label], index) => <button key={id} id={`dashboard-tab-${id}`} role="tab" aria-selected={tab === id} aria-controls="dashboard-view" tabIndex={tab === id ? 0 : -1} onClick={() => select(id)} onKeyDown={event => {
        const next = event.key === 'ArrowRight' ? (index + 1) % views.length : event.key === 'ArrowLeft' ? (index + views.length - 1) % views.length : event.key === 'Home' ? 0 : event.key === 'End' ? views.length - 1 : null;
        if (next !== null) { event.preventDefault(); select(views[next][0]); document.getElementById(`dashboard-tab-${views[next][0]}`)?.focus(); }
      }}>{label}</button>)}
    </div>
    <div id="dashboard-view" role="tabpanel" aria-labelledby={`dashboard-tab-${tab}`} className={tab === 'today' ? 'grid xl:grid-cols-[minmax(0,1.65fr)_minmax(16rem,0.9fr)] items-start gap-6' : 'space-y-6'}>
      {tab === 'today' && <OperationsOverview />}
      {tab !== 'ticketing' && <WorkspaceDirectory key={user?.id} compact={tab === 'today'} onManage={() => select('workspaces')} />}
      {tab === 'ticketing' && <Suspense fallback={<p role="status" className="ops-empty">Loading ticketing reports…</p>}><TicketingOverview /></Suspense>}
    </div>
  </div>;
}
