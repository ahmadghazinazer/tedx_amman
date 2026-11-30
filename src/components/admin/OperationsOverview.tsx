import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight, RefreshCw, CheckCircle2, AlertCircle, ChevronRight} from 'lucide-react';
import {useAdminAuth} from '../../context/AdminAuthContext';
import {fetchNetlifyFunction} from '../../utils/api';
import {canAccessAdminRoute} from '../../utils/admin-permissions';
import type {OperationSignal} from '../../utils/admin-operations';
export interface OperationsSnapshot {
 signals:OperationSignal[];unavailableSignals?:'payments'[];tasks:{open:number;overdue:number;blocked:number;mine:number}|null;generatedAt:string;
 readiness:{label:string;value:string;path:string}[];queue:{queued:number;failed:number;review:number;sending:number;oldestDue:string|null}|null;
 rules:{id:string;name:string;enabled:boolean;minimumAgeDays:number;dailyLimit:number;maxReminders:number;lastRun:string|null;lastStatus:string|null}[];
 health:{service:string;status:string;started_at:string;finished_at:string|null;processed:number}[];
 runtime:{emailQueueEnabled:boolean;teamRemindersEnabled:boolean;emailEncryptionConfigured:boolean;calendarConfigured:boolean;environment:string}|null;
}
export function useOperationsSnapshot(){
 const {token}=useAdminAuth();const [data,setData]=useState<OperationsSnapshot|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[refresh,setRefresh]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();let pending=false;
  const load=async()=>{if(pending||document.hidden)return;pending=true;setLoading(true);try{const res=await fetchNetlifyFunction('admin-operations?view=snapshot',{headers:{Authorization:`Bearer ${token}`},signal:controller.signal});const value=await res.json();if(!res.ok)throw new Error(value.error||'Unable to load operations.');if(!controller.signal.aborted){setData(value);setError('');}}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Unable to load operations.');}finally{pending=false;if(!controller.signal.aborted)setLoading(false);}};
  void load();const timer=setInterval(()=>void load(),60000);const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);
  return()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
 },[token,refresh]);
 return {data,error,loading,reload:()=>setRefresh(n=>n+1)};
}

const priorityOrder = { urgent: 0, attention: 1, info: 2 };
const priorityLabels = { urgent: 'Urgent', attention: 'Needs review', info: 'Informational' };
type PriorityFilter = OperationSignal['severity'] | 'all';

const partnershipDestinations: Record<string, string> = {
  '/admin/sponsor-call-requests': '/admin/sponsorship#enquiries',
  '/admin/sponsor-pipeline': '/admin/sponsorship#pipeline',
  '/admin/sponsor-outreach': '/admin/sponsorship#outreach',
};

interface SignalsProps {
  signals: OperationSignal[];
  compact?: boolean;
  unpaidUnavailable?: boolean;
  onRetry: () => void;
}

export function Signals({ signals, compact = false, unpaidUnavailable = false, onRetry }: SignalsProps) {
  const { user } = useAdminAuth();
  const [filter, setFilter] = useState<PriorityFilter>('all');
  const [expanded, setExpanded] = useState(false);
  const canOpenPartnerships = canAccessAdminRoute(user?.role, '/admin/sponsorship', user?.pageAccess);
  const available = signals.filter(signal =>
    signal.count > 0 && canAccessAdminRoute(user?.role, signal.path, user?.pageAccess)
  ).sort((a, b) => priorityOrder[a.severity] - priorityOrder[b.severity] || b.count - a.count);
  const matching = available.filter(signal => filter === 'all' || signal.severity === filter);
  const shown = compact && !expanded ? matching.slice(0, 4) : matching;

  function changeFilter(next: PriorityFilter) {
    setFilter(next);
    setExpanded(false);
  }

  return <section className="ops-panel" aria-label="Needs attention">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h3>Needs attention</h3>
      {(available.length > 0 || filter !== 'all') && <select aria-label="Filter priorities"
        className="min-h-11 max-w-full rounded-lg border border-white/15 bg-zinc-950 px-2.5 text-xs text-zinc-200"
        value={filter} onChange={event => changeFilter(event.target.value as PriorityFilter)}>
        <option value="all">All priorities</option>
        <option value="urgent">Urgent</option>
        <option value="attention">Needs review</option>
        <option value="info">Informational</option>
      </select>}
    </div>
    {unpaidUnavailable && <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/20 px-3 py-1 text-xs text-amber-200">
      <span>Unpaid registration count unavailable.</span><button type="button" className="min-h-11 underline" onClick={onRetry}>Retry count</button>
    </div>}
    {shown.map(signal => <Link key={signal.key}
      to={canOpenPartnerships ? partnershipDestinations[signal.path] || signal.path : signal.path}
      className="ops-list-row group">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="group-hover:text-red-300">{signal.title}</strong>
          {signal.severity === 'urgent' && <span className="ops-tag ops-tag-red">Urgent</span>}
        </div>
        <p>{signal.detail}</p>
      </div>
      <span className="flex shrink-0 items-center gap-2.5">
        <b className={'tabular-nums ' + (signal.severity === 'urgent' ? 'text-red-300' : 'text-white')}>{signal.count}</b>
        <ChevronRight aria-hidden="true" size={15} className="text-zinc-500"/>
      </span>
    </Link>)}
    {shown.length === 0 && (!unpaidUnavailable || filter !== 'all') && <div className="py-4">
      {filter === 'all'
        ? <p className="flex items-center gap-3" role="status"><CheckCircle2 aria-hidden="true" size={18} className="shrink-0 text-emerald-400"/>No outstanding items in your workspaces.</p>
        : <><p role="status">{unpaidUnavailable ? 'No available priorities match' : 'No priorities match'} “{priorityLabels[filter]}”.</p>
          <button type="button" className="ops-button mt-3" onClick={() => changeFilter('all')}>Show all priorities</button></>}
    </div>}
    {compact && matching.length > 4 && <button type="button" className="ops-button mt-3"
      aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Show fewer priorities' : `Show all ${matching.length} priorities`}
    </button>}
  </section>;
}

const taskViews = [
  { key: 'mine', label: 'Assigned to you', query: 'mine=true' },
  { key: 'overdue', label: 'Overdue', query: 'status=overdue' },
  { key: 'blocked', label: 'Blocked', query: 'status=blocked' },
  { key: 'open', label: 'All open', query: 'status=active' },
] as const;

export default function OperationsOverview() {
  const { user } = useAdminAuth();
  const { data, error, loading, reload } = useOperationsSnapshot();
  const taskAccess = canAccessAdminRoute(user?.role, '/admin/tasks', user?.pageAccess);
  const tasks = taskAccess ? data?.tasks : null;

  return <section aria-label="Conference operations" className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold text-white">Your priorities</h2>
      <button type="button" className="ops-button" onClick={reload} disabled={loading} aria-label="Refresh priorities">
        <RefreshCw aria-hidden="true" size={14} className={loading ? 'animate-spin' : ''}/>Refresh
      </button>
    </div>
    {error && <div className="ops-error" role="alert"><AlertCircle aria-hidden="true" size={16} className="mr-2 inline"/>
      {error}{data && ' Showing the last successful update.'}
      <button type="button" className="ml-3 underline" onClick={reload}>Retry</button></div>}
    {data ? <>
      {tasks && <section aria-label="Task lists" className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 sm:p-5">
        <h3 className="mb-3 text-sm font-semibold text-white">Tasks &amp; deadlines</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {taskViews.map(({ key, label, query }) => <Link key={key} to={'/admin/tasks?' + query}
            className="group flex min-w-0 flex-col rounded-lg border border-white/10 bg-white/[.025] px-3 py-2.5 hover:border-white/30 hover:bg-white/5">
            <span className="flex items-center justify-between gap-1">
              <b className={'text-2xl font-semibold tabular-nums tracking-tight ' +
                (key === 'overdue' && tasks[key] > 0 ? 'text-red-300' : 'text-white')}>{tasks[key]}</b>
              <ChevronRight aria-hidden="true" size={14} className="text-zinc-500 group-hover:text-white"/>
            </span>
            <span className="mt-1 text-xs text-zinc-300">{label}</span>
          </Link>)}
        </div>
      </section>}
      <Signals signals={data.signals} unpaidUnavailable={data.unavailableSignals?.includes('payments')} onRetry={reload} compact/>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-xs text-zinc-400">Updated <time dateTime={data.generatedAt}>{new Date(data.generatedAt).toLocaleString('en-GB', {
          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman',
        })}</time> · Amman time</p>
        {canAccessAdminRoute(user?.role, '/admin/operations', user?.pageAccess) &&
          <Link className="inline-flex min-h-11 items-center gap-1.5 text-xs text-zinc-300 hover:text-white" to="/admin/operations#readiness">
            Conference readiness<ArrowUpRight aria-hidden="true" size={13}/>
          </Link>}
      </div>
    </> : !error && <p role="status" className="ops-empty">Loading operational priorities…</p>}
  </section>;
}
