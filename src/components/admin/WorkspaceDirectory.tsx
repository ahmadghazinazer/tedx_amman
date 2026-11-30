import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, CalendarClock, ChartNoAxesColumnIncreasing, ChevronRight, LayoutDashboard, MessageSquare, Mic, PanelTop, Search, Settings2, Star, Ticket, Users, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { ADMIN_WORKSPACE_GROUPS, adminWorkspaces, defaultAdminShortcuts, MAX_ADMIN_SHORTCUTS, readAdminShortcuts } from '../../utils/admin-workspaces';

const areaIcons = {
  daily: CalendarClock,
  archive2025: ChartNoAxesColumnIncreasing,
  team: Users,
  partners: Briefcase,
  curation: Mic,
  communications: MessageSquare,
  ticketing: Ticket,
  website: PanelTop,
  administration: Settings2,
};

export default function WorkspaceDirectory({ compact = false, onManage }: { compact?: boolean; onManage?: () => void }) {
  const { user } = useAdminAuth();
  const available = useMemo(() => adminWorkspaces(user?.role, user?.pageAccess), [user?.role, user?.pageAccess]);
  const key = `tedx-admin-shortcuts:${user?.id}`;
  const [pins, setPins] = useState(() => {
    try { return readAdminShortcuts(localStorage.getItem(key), available); }
    catch { return defaultAdminShortcuts(available); }
  });
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const pinnedFilter = useRef<HTMLButtonElement>(null);
  const [notice, setNotice] = useState('');
  const pinned = available.filter(item => pins.includes(item.path));

  if (compact) {
    return <section aria-label="Your shortcuts" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-white">Your shortcuts</h2>
        <button type="button" className="ops-button" onClick={onManage}>Edit shortcuts</button>
      </div>
      {pinned.length > 0 ? <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-zinc-950/60">
        {pinned.map(item => {
          const Icon = areaIcons[item.group] ?? LayoutDashboard;
          return <article key={item.path}>
            <Link to={item.path} className="group flex min-h-14 items-center gap-3 rounded-lg px-4 py-3 hover:bg-white/5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-zinc-400 group-hover:text-white"><Icon aria-hidden="true" size={16} /></span>
              <span className="min-w-0 flex-1 text-sm font-semibold text-zinc-100">{item.label}</span>
              <ChevronRight aria-hidden="true" size={15} className="shrink-0 text-zinc-500 group-hover:text-white" />
            </Link>
          </article>;
        })}
      </div> : <p className="ops-empty">No shortcuts pinned yet. Choose Edit shortcuts to add your tools.</p>}
    </section>;
  }

  const groups = ADMIN_WORKSPACE_GROUPS.filter(area => available.some(item => item.group === area.id));
  const search = query.trim().toLowerCase();
  const shown = (pinnedOnly ? pinned : available).filter(item => (group === 'all' || item.group === group)
    && `${item.label} ${item.description} ${item.groupLabel} ${item.path}`.toLowerCase().includes(search));
  const toggle = (path: string) => {
    if (!pins.includes(path) && pinned.length >= MAX_ADMIN_SHORTCUTS) { setNotice('You can pin up to six shortcuts. Unpin one to make room.'); return; }
    const current = pinned.map(item => item.path);
    const next = current.includes(path) ? current.filter(item => item !== path) : [...current, path];
    setPins(next); setNotice('');
    if (pinnedOnly) pinnedFilter.current?.focus();
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setNotice('This browser could not save your shortcut preference.'); }
  };
  const resetFilters = () => {
    setQuery('');
    setGroup('all');
    setPinnedOnly(false);
  };
  return <section aria-label="Workspace directory" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold text-white">Find a workspace</h2><p className="mt-1 text-xs text-zinc-400">Pin up to six workspaces to keep them on Today.</p></div>
      <span className="ops-tag">{pinned.length} / {MAX_ADMIN_SHORTCUTS} pinned</span>
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-full min-w-0 sm:w-auto sm:flex-1">
        <Search aria-hidden="true" size={16} className="absolute left-3 top-3.5 text-zinc-500"/>
        <input type="search" aria-label="Search workspaces" className="ops-search !pl-10 !pr-11" placeholder="Search workspaces…" value={query} onChange={event => setQuery(event.target.value)}/>
        {query && <button type="button" aria-label="Clear workspace search" className="absolute right-0 top-0 flex h-full min-w-11 items-center justify-center" onClick={() => setQuery('')}><X size={16}/></button>}
      </div>
      <select aria-label="Workspace area" className="ops-search min-w-0 !w-auto flex-1 sm:flex-none" value={group} onChange={event => setGroup(event.target.value)}><option value="all">All areas</option>{groups.map(area => <option key={area.id} value={area.id}>{area.label}</option>)}</select>
      <button type="button" ref={pinnedFilter} aria-pressed={pinnedOnly} onClick={() => setPinnedOnly(value => !value)} className={'ops-button '+(pinnedOnly ? 'border-amber-200/50 !text-amber-200' : '')}><Star aria-hidden="true" fill={pinnedOnly ? 'currentColor' : 'none'} size={15}/>Pinned only</button>
    </div>
    {notice && <p role="status" className="text-sm text-amber-200">{notice}</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {shown.map(item => <article key={item.path} className="relative rounded-xl border border-white/10 bg-zinc-950/60 hover:border-white/25 transition-colors">
        <Link to={item.path} className="block p-5 pr-16"><b className="text-sm text-white">{item.label}</b><p className="mt-2 text-xs leading-5 text-zinc-400">{item.description}</p><span className="block mt-3 text-[10px] text-zinc-500">{item.groupLabel}</span></Link>
        <button type="button" aria-label={`${pins.includes(item.path) ? 'Unpin' : 'Pin'} ${item.label}`} aria-pressed={pins.includes(item.path)} className={'absolute right-2 top-2 min-h-11 min-w-11 p-3 rounded-lg hover:bg-white/5 '+(pins.includes(item.path) ? 'text-amber-200' : 'text-zinc-500')} onClick={() => toggle(item.path)}><Star size={17} aria-hidden="true" fill={pins.includes(item.path) ? 'currentColor' : 'none'}/></button>
      </article>)}
    </div>
    {!shown.length && <div className="ops-empty">
      <p>{pinnedOnly && !pinned.length ? 'No shortcuts pinned yet.' : 'No workspaces match these filters.'}</p>
      <button type="button" className="ops-button mt-4" onClick={resetFilters}>{pinnedOnly && !pinned.length ? 'Browse all workspaces' : 'Reset workspace filters'}</button>
    </div>}
    <p className="text-xs text-zinc-400" role="status">{shown.length} of {available.length} workspaces</p>
  </section>;
}
