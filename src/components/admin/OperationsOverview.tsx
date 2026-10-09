import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight,RefreshCw,CheckCircle2,AlertCircle} from 'lucide-react';
import {useAdminAuth} from '../../context/AdminAuthContext';
import {fetchNetlifyFunction} from '../../utils/api';
import {canAccessAdminRoute} from '../../utils/admin-permissions';
import type {OperationSignal} from '../../utils/admin-operations';
export interface OperationsSnapshot {
 signals:OperationSignal[];tasks:{open:number;overdue:number;blocked:number;mine:number}|null;generatedAt:string;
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
export function Signals({signals,compact=false}:{signals:OperationSignal[];compact?:boolean}){
 const {user}=useAdminAuth();
 const visible=signals.filter(s=>s.count>0&&canAccessAdminRoute(user?.role,s.path,user?.pageAccess)).sort((a,b)=>(a.severity==='urgent'?0:1)-(b.severity==='urgent'?0:1)||b.count-a.count);
 return <div className="ops-panel"><div className="flex items-center justify-between gap-3 mb-3"><h3>Needs attention</h3><span className="ops-tag">{visible.length} workstreams</span></div>{!visible.length?<div className="flex items-center gap-3 py-5 text-sm text-gray-400"><CheckCircle2 className="text-ted-red" size={18}/>No outstanding items in the services you can access.</div>:visible.slice(0,compact?4:20).map(signal=><Link key={signal.key} to={signal.path} className="ops-list-row group"><div className="min-w-0"><strong className="group-hover:text-red-300">{signal.title}</strong>{!compact&&<p>{signal.detail}</p>}</div><span className="flex items-center gap-3 shrink-0"><b className={signal.severity==='urgent'?'text-red-300':''}>{signal.count}</b><ArrowUpRight size={15} className="text-ted-red"/></span></Link>)}</div>;
}
export default function OperationsOverview(){const {user}=useAdminAuth();const {data,error,loading,reload}=useOperationsSnapshot();return <section aria-label="Conference operations" className="ops-panel !bg-transparent">
 <div className="flex items-center justify-between gap-4 mb-4"><div><p className="ops-eyebrow">Beyond the numbers</p><h3>Conference operations</h3></div>{canAccessAdminRoute(user?.role,'/admin/operations',user?.pageAccess)&&<Link className="ops-button" to="/admin/operations">Open centre<ArrowUpRight size={14}/></Link>}</div>
 {error?<div className="ops-error" role="alert"><AlertCircle size={16} className="inline mr-2"/>{error}<button className="underline ml-3" onClick={reload}>Retry</button></div>:data?<div className="grid lg:grid-cols-[1fr_2fr] gap-4">{data.tasks&&<div className="ops-panel"><p>Tasks & deadlines</p><div className="text-3xl font-semibold my-3">{data.tasks.open}<span className="text-xs text-gray-500 ml-2">open tasks</span></div><p>{data.tasks.overdue} overdue · {data.tasks.blocked} blocked</p><Link className="ops-button mt-4" to="/admin/tasks">Review work<ArrowUpRight size={14}/></Link></div>}<Signals signals={data.signals} compact/></div>:<p role="status" className="text-xs text-gray-500">Loading operational priorities…</p>}
 <p className="text-[10px] text-gray-500 mt-3 flex items-center gap-2"><RefreshCw size={11} className={loading?'animate-spin':''}/>{data?`Updated ${new Date(data.generatedAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',timeZone:'Asia/Amman'})} · Amman time`:'Updates every minute while visible'}</p>
 </section>}
