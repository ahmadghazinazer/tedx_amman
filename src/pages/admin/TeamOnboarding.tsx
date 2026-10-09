import { downloadExcel } from '../../utils/excel-export';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BellRing, CheckCircle2, Clock3, Download, Eye, FileCheck2, KeyRound, NotebookPen, Loader2, Mail, RefreshCw, Search, Send, Users, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import EmailDeliveryQueue from '../../components/admin/EmailDeliveryQueue';
import { fetchNetlifyFunction } from '../../utils/api';
import { followupDue, onboardingAge, onboardingLabels, onboardingStage, onboardingSummary, reminderBlock, type OnboardingCandidate, type OnboardingStage } from '../../utils/team-onboarding';

type Round = { id: string; name: string; status: string };
type Report = { candidates: OnboardingCandidate[]; rounds: Round[]; queueEnabled: boolean };
const card = 'rounded-2xl border border-white/10 bg-[#151515]';
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-semibold text-gray-200 transition hover:bg-white/5 disabled:opacity-40';
const stageColor = (stage: OnboardingStage) => stage === 'ready' ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20' : ['access_issue','delivery_issue'].includes(stage) ? 'text-red-300 bg-red-500/10 border-red-500/20' : 'text-amber-200 bg-amber-500/10 border-amber-500/20';
const dateLabel = (value: string | null) => value ? new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'Asia/Amman'}).format(new Date(value)) : '—';

export default function TeamOnboarding() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [report, setReport] = useState<Report | null>(null);
  const [round, setRound] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{name:string;html:string} | null>(null);
  const [confirmation, setConfirmation] = useState<'prepare' | 'remind' | null>(null);
  const [followup, setFollowup] = useState<OnboardingCandidate | null>(null);
  const [followupDraft, setFollowupDraft] = useState({owner:'',team:'',dueDate:'',notes:''});
  const [lastLoaded, setLastLoaded] = useState('');
  const sequence = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const operation = useRef<{key:string;signature:string} | null>(null);
  const auth = useMemo(()=>({ Authorization:`Bearer ${token}` }),[token]);
  const endpoint = `admin-team-onboarding${round ? `?roundId=${encodeURIComponent(round)}` : ''}`;
  const load = useCallback(async () => {
    if (!token) return;
    const current = ++sequence.current;
    setLoading(true); setError('');
    try {
      const response = await fetchNetlifyFunction(endpoint,{headers:auth});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load team onboarding.');
      if (current !== sequence.current) return;
      setReport(data); setSelected([]); setLastLoaded(new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Amman'}));
    } catch (e) { if (current === sequence.current) { setReport(null); setError(e instanceof Error ? e.message : 'Unable to load onboarding.'); } }
    finally { if (current === sequence.current) setLoading(false); }
  },[token,endpoint,auth]);
  useEffect(()=>{ const requestState=sequence; void load(); return ()=>{requestState.current++;}; },[load]);
  useEffect(()=>{setPage(1);setSelected([]);},[round,filter,query]);
  useEffect(()=>{
    if (confirmation || preview || followup) dialog.current?.showModal(); else dialog.current?.close();
  },[confirmation,preview,followup]);
  const rows = report?.candidates || [];
  const summary = onboardingSummary(rows);
  const filtered = rows.filter(c => {
    const stage = onboardingStage(c);
    const matches = filter === 'all' || stage === filter || (filter === 'followup_due' && followupDue(c)) || (filter === 'due' && !reminderBlock(c) && onboardingAge(c)>=2) || (filter === 'stalled' && !c.registration_id && onboardingAge(c)>=7);
    return matches && `${c.name} ${c.email} ${c.preferred_position || ''}`.toLowerCase().includes(query.trim().toLowerCase());
  }).sort((a,b)=>onboardingAge(b)-onboardingAge(a) || a.name.localeCompare(b.name));
  const pages = Math.max(1,Math.ceil(filtered.length/20));
  const pageRows = filtered.slice((Math.min(page,pages)-1)*20,Math.min(page,pages)*20);
  const selectedRows = rows.filter(c=>selected.includes(c.id));
  const reminderEligible = selectedRows.length>0 && selectedRows.every(c=>!reminderBlock(c));
  const prepareEligible = selectedRows.length>0 && selectedRows.every(c=>['needs_invitation','delivery_issue'].includes(onboardingStage(c)) && c.delivery_status!=='REVIEW');
  const toggle = (id:string) => setSelected(ids=>ids.includes(id)?ids.filter(x=>x!==id):ids.length<100?[...ids,id]:ids);
  const closeDialog = ()=>{if (!busy){setConfirmation(null);setPreview(null);setFollowup(null);}};
  function editFollowup(c:OnboardingCandidate) {
    setFollowup(c);setFollowupDraft({owner:c.followup_owner || '',team:c.followup_team || '',dueDate:c.followup_due_date || '',notes:c.followup_notes || ''});
  }
  async function saveFollowup(e:React.FormEvent) {
    e.preventDefault();if(!followup)return;setBusy(true);
    try {
      const response=await fetchNetlifyFunction(endpoint,{method:'POST',headers:auth,body:JSON.stringify({action:'save-followup',candidateId:followup.id,
        previousUpdatedAt:followup.followup_updated_at || null,...followupDraft})});
      const data=await response.json();if(!response.ok)throw new Error(data.error || 'Unable to save follow-up.');
      setFollowup(null);showToast('Follow-up plan saved.','success');await load();
    }catch(e){showToast(e instanceof Error?e.message:'Unable to save follow-up.','error');}finally{setBusy(false);}
  }
  async function showPreview(c:OnboardingCandidate) {
    setBusy(true);
    try {
      const response=await fetchNetlifyFunction(endpoint,{method:'POST',headers:auth,body:JSON.stringify({action:'preview-reminder',candidateId:c.id})});
      const data=await response.json(); if(!response.ok)throw new Error(data.error || 'Unable to preview reminder.');
      setPreview({name:c.name,html:data.html});
    }catch(e){showToast(e instanceof Error?e.message:'Unable to preview reminder.','error');}finally{setBusy(false);}
  }
  async function submit() {
    if (!confirmation || !selectedRows.length) return;
    const signature=JSON.stringify({action:confirmation,ids:[...selected].sort(),round});
    if(operation.current?.signature!==signature)operation.current={signature,key:crypto.randomUUID()};
    setBusy(true);
    try {
      const response=await fetchNetlifyFunction(endpoint,{method:'POST',headers:auth,body:JSON.stringify({action:confirmation,candidateIds:selected,requestKey:operation.current.key})});
      const data=await response.json(); if(!response.ok)throw new Error(data.error || 'Unable to queue onboarding email.');
      showToast(`${data.emailQueued} email(s) queued${data.skipped ? `; ${data.skipped} no longer eligible` : ''}. Delivery is tracked in Email Delivery.`,'success');
      operation.current=null;setConfirmation(null);await load();
    }catch(e){showToast(e instanceof Error?e.message:'Unable to queue email. Retry will use the same request key.','error');}finally{setBusy(false);}
  }
  async function auditExport(format:string) {
    const response=await fetchNetlifyFunction(endpoint,{method:'POST',headers:auth,body:JSON.stringify({action:'log-export',candidateIds:filtered.map(c=>c.id),format})});
    if(!response.ok)throw new Error((await response.json().catch(()=>({}))).error || 'Export audit failed.');
  }
  async function exportFollowup() {
    setBusy(true);try{await auditExport('CSV');
    const safe=(v:unknown)=>`"${String(v ?? '').replace(/^\s*[=+@-]/,"'$&").replace(/"/g,'""')}"`;
    const lines=[['Name','Email','Next step','Days since approval','Token reference (last 4 only)','Email delivery','Reminder queued (Amman date)','Role preference','Follow-up owner','Planned team','Follow-up date','Internal follow-up notes'],
      ...filtered.map(c=>[c.name,c.email,onboardingLabels[onboardingStage(c)],onboardingAge(c),c.token_last4 || '',c.delivery_status,dateLabel(c.last_reminded_at),c.preferred_position || '',c.followup_owner || '',c.followup_team || '',c.followup_due_date || '',c.followup_notes || ''])];
    const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(row=>row.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=`TEDxAmman_Onboarding_Followup_${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(url);
    }catch(e){showToast(e instanceof Error?e.message:'Export failed','error');}finally{setBusy(false);}
  }
  return <div className="space-y-6 pb-10">
    <header className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
      <div><p className="mb-2 text-xs font-semibold uppercase tracking-[.18em] text-gray-500">TEDxAmman 2027 / Team operations</p><h1 className="text-3xl font-bold text-white">Team onboarding</h1><p className="mt-2 max-w-2xl text-sm text-gray-400">From interview approval to a complete, reviewed team file. See the next step for every accepted candidate.</p></div>
      <div className="flex flex-wrap gap-2"><Link to="/admin/interview-slots" className={button}><Users size={16}/>Interview decisions</Link><button onClick={()=>void load()} disabled={loading || busy} className={button}><RefreshCw size={16} className={loading?'animate-spin':''}/>Refresh</button></div>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-3"><label className="text-sm text-gray-400">Recruitment round<select value={round} onChange={e=>setRound(e.target.value)} disabled={busy} className="ml-3 max-w-full rounded-xl border border-white/10 bg-[#191919] p-3 text-gray-100"><option value="">All rounds</option>{report?.rounds.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><span className="text-xs text-gray-500">{lastLoaded && `Updated ${lastLoaded} · Amman time`}</span></div>
    {error ? <div role="alert" className={`${card} border-red-500/30 p-6`}><h2 className="font-bold text-red-300">Onboarding data unavailable</h2><p className="mt-2 text-sm text-gray-300">{error}</p><button className={`${button} mt-4`} onClick={()=>void load()}>Try again</button></div> : loading ? <div className={`${card} flex items-center gap-3 p-12 text-gray-400`} role="status"><Loader2 className="animate-spin" size={20}/>Loading team progress…</div> : <>
      {report && !report.queueEnabled && <p role="alert" className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-200">Email delivery is disabled. You can review progress; invitations and reminders are unavailable.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[
        {label:'Accepted candidates',value:summary.total,icon:Users,tone:'text-white',caption:'Unique people across selected rounds'},
        {label:'Registrations submitted',value:summary.registered,icon:FileCheck2,tone:'text-sky-300',caption:`${summary.total?Math.round(summary.registered/summary.total*100):0}% of accepted candidates`},
        {label:'Ready for assignment',value:summary.ready,icon:CheckCircle2,tone:'text-emerald-300',caption:'File and both NDAs verified'},
        {label:'Reminders due',value:summary.dueReminders,icon:BellRing,tone:'text-amber-300',caption:'Waiting 2+ days; eligible to contact'},
      ].map(stat=><div key={stat.label} className={`${card} p-5`}><div className="flex items-center justify-between gap-2 text-xs font-medium text-gray-400"><span>{stat.label}</span><stat.icon size={17}/></div><div className={`mt-3 text-4xl font-bold ${stat.tone}`}>{stat.value}</div><p className="mt-2 text-xs leading-5 text-gray-500">{stat.caption}</p></div>)}</div>
      <div className="grid gap-5 xl:grid-cols-5">
        <section className={`${card} p-6 xl:col-span-3`} aria-label="Onboarding funnel"><div className="flex items-start justify-between"><div><h2 className="text-lg font-bold text-white">Approval to onboarding</h2><p className="mt-1 text-xs text-gray-500">Cumulative progress · unique candidates</p></div><span className="rounded-lg bg-white/5 px-3 py-1 text-xs text-gray-400">{summary.total} accepted</span></div><div className="mt-6 space-y-5">{[
          ['Accepted',summary.total,'#b8b8b8'],['Invitation delivered / form submitted',summary.invitationDelivered,'#e62b1e'],['Registration submitted',summary.registered,'#38bdf8'],['File + NDAs verified',summary.ready,'#34d399'],
        ].map(([label,count,color])=><div key={String(label)}><div className="mb-2 flex justify-between gap-3 text-sm"><span className="text-gray-300">{label}</span><span className="font-semibold text-white">{count} <span className="text-xs font-normal text-gray-500">/ {summary.total}</span></span></div><div role="meter" aria-label={String(label)} aria-valuemin={0} aria-valuemax={summary.total || 1} aria-valuenow={Number(count)} className="h-2.5 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full transition-all" style={{width:`${summary.total?Number(count)/summary.total*100:0}%`,background:String(color)}}/></div></div>)}</div></section>
        <section className={`${card} p-6 xl:col-span-2`}><h2 className="text-lg font-bold text-white">Leader’s action list</h2><p className="mt-1 text-xs text-gray-500">Open a group to focus your follow-up.</p><div className="mt-4 space-y-1">{[
          ['followup_due','Follow-up dates due',summary.followupsDue],['needs_invitation','Prepare missing invitations',summary.stages.needs_invitation],['due','Registration reminders due',summary.dueReminders],['needs_review','Review submitted files',summary.stages.needs_review],['needs_update','Follow up on corrections',summary.stages.needs_update],['access_issue','Resolve invitation access',summary.stages.access_issue],['stalled','Waiting seven days or longer',summary.waitingSevenDays],
        ].map(([key,label,count])=><button key={String(key)} onClick={()=>setFilter(String(key))} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm text-gray-300 hover:bg-white/5"><span className="flex-1">{label}</span><span className="min-w-7 rounded-md bg-white/5 px-2 py-1 text-center font-semibold text-white">{count}</span><ArrowRight size={14} className="text-gray-500"/></button>)}</div></section>
      </div>
      <section className={card}>
        <div className="flex flex-col gap-4 border-b border-white/10 p-5 lg:flex-row lg:items-center lg:justify-between"><div><h2 className="text-lg font-bold text-white">Candidate follow-up</h2><p className="mt-1 text-xs text-gray-500">{filtered.length} records · {selected.length} selected · select up to 100</p></div><div className="flex flex-wrap gap-2"><button onClick={async()=>{setBusy(true);try{await auditExport('Excel');await downloadExcel(`TEDxAmman_Onboarding_${new Date().toISOString().slice(0,10)}.xlsx`,['Name','Email','Next step','Days waiting','Token last 4','Delivery','Owner','Planned team','Follow-up date','Private notes'],filtered.map(c=>[c.name,c.email,onboardingLabels[onboardingStage(c)],onboardingAge(c),c.token_last4 || '',c.delivery_status,c.followup_owner || '',c.followup_team || '',c.followup_due_date || '',c.followup_notes || '']));}catch(e){showToast(e instanceof Error?e.message:'Excel export failed','error');}finally{setBusy(false);}}} disabled={!filtered.length || busy} className={button}><Download size={16}/>Excel</button><button onClick={()=>void exportFollowup()} disabled={!filtered.length || busy} className={button}><Download size={16}/>CSV</button></div></div>
        <div className="flex flex-wrap gap-3 p-5"><div className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-3.5 text-gray-500"/><input aria-label="Search candidates" placeholder="Search name, email or preferred role" value={query} onChange={e=>setQuery(e.target.value)} className="min-h-11 w-full rounded-xl border border-white/10 bg-black/20 pl-10 pr-3 text-sm text-white"/></div><select aria-label="Onboarding stage" value={filter} onChange={e=>setFilter(e.target.value)} className="min-h-11 max-w-full rounded-xl border border-white/10 bg-[#191919] px-3 text-sm text-white"><option value="all">All stages</option><option value="due">Reminders due</option><option value="stalled">Waiting 7+ days</option><option value="followup_due">Follow-up dates due</option>{Object.entries(onboardingLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
        <div className="flex flex-wrap items-center gap-3 border-y border-white/5 bg-black/10 px-5 py-3"><label className="flex min-h-11 items-center gap-2 text-xs text-gray-400"><input type="checkbox" aria-label="Select visible candidates" disabled={busy || !pageRows.length} checked={pageRows.length>0 && pageRows.every(c=>selected.includes(c.id))} onChange={e=>setSelected(ids=>e.target.checked?[...new Set([...ids,...pageRows.map(c=>c.id)])].slice(0,100):ids.filter(id=>!pageRows.some(c=>c.id===id)))} className="accent-red-600"/>Select this page</label><button className={button} disabled={busy || !report?.queueEnabled || !prepareEligible} onClick={()=>setConfirmation('prepare')}><KeyRound size={15}/>Prepare invitations</button><button className={`${button} border-red-500/30 bg-red-500/10 text-red-200`} disabled={busy || !report?.queueEnabled || !reminderEligible} onClick={()=>setConfirmation('remind')}><BellRing size={15}/>Send reminders</button>{user?.role==='Super Admin' && <Link to="/admin/email-logs" className={button}><Mail size={15}/>Email delivery</Link>}</div>
        <div className="divide-y divide-white/5">{pageRows.length ? pageRows.map(c=>{const stage=onboardingStage(c),blocked=reminderBlock(c);return <article key={c.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center"><div className="flex min-w-0 flex-1 gap-3"><input aria-label={`Select ${c.name}`} type="checkbox" checked={selected.includes(c.id)} disabled={busy} onChange={()=>toggle(c.id)} className="mt-1 h-4 w-4 shrink-0 accent-red-600"/><div className="min-w-0"><h3 className="font-semibold text-white">{c.name}</h3><p className="mt-1 break-all text-sm text-gray-500">{c.email}</p><p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500"><span className="inline-flex items-center gap-1"><Clock3 size={12}/>{onboardingAge(c)} days since approval</span><span>Code ending {c.token_last4 || '—'}</span>{c.preferred_position && <span>{c.preferred_position}</span>}</p>{(c.followup_owner || c.followup_team || c.followup_due_date) && <p className="mt-2 text-xs text-sky-200/70">{[c.followup_owner && `Owner: ${c.followup_owner}`,c.followup_team,c.followup_due_date && `Follow up ${dateLabel(c.followup_due_date)}`].filter(Boolean).join(' · ')}</p>}</div></div><div className="w-full lg:w-64"><span className={`inline-block rounded-lg border px-2.5 py-1 text-xs font-medium ${stageColor(stage)}`}>{onboardingLabels[stage]}</span><p className="mt-2 text-xs text-gray-500">Invitation: {c.delivery_status.toLowerCase().replace(/_/g,' ')}{c.reminder_status && ` · Reminder: ${c.reminder_status.toLowerCase()}`}</p>{c.last_reminded_at && <p className="mt-1 text-xs text-gray-500">Last reminder queued {dateLabel(c.last_reminded_at)}</p>}</div><div className="flex flex-wrap gap-2 lg:w-48 lg:justify-end"><button className={button} onClick={()=>editFollowup(c)} disabled={busy}><NotebookPen size={15}/>Follow-up</button>{c.registration_id ? user?.role==='Super Admin' ? <Link to={`/admin/organizer-registrations?registrationId=${encodeURIComponent(c.registration_id)}`} className={button}><FileCheck2 size={15}/>Review file</Link> : <span className="text-xs text-gray-500">Document review: Super Admin</span> : stage==='access_issue' ? <Link to="/admin/invitations" className={button}><KeyRound size={15}/>Review access</Link> : <button onClick={()=>void showPreview(c)} disabled={busy || Boolean(blocked)} title={blocked || 'Preview a reminder before sending'} className={button}><Eye size={15}/>Preview</button>}</div></article>;}) : <div className="p-12 text-center"><CheckCircle2 className="mx-auto mb-3 text-gray-600" size={28}/><h3 className="font-semibold text-gray-300">{rows.length?'No candidates match this view':'No approved candidates yet'}</h3><p className="mt-2 text-sm text-gray-500">{rows.length?'Try another stage or clear your search.':'Approve interview candidates to start onboarding.'}</p></div>}</div>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-5 text-xs text-gray-500"><span>Page {Math.min(page,pages)} of {pages} · rows are scoped to the selected round</span><div className="flex gap-2"><button className={button} disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><button className={button} disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Next</button></div></footer>
      </section>
      <EmailDeliveryQueue scope="onboarding"/>
      <aside className="rounded-xl border border-white/5 p-4 text-xs leading-6 text-gray-500">Approval automatically prepares one organizer invitation. Existing codes are reused; completed registrations are excluded from reminders. New codes expire after 14 days. Reminders have a 48-hour cooldown. “Ready for assignment” means the file and both NDAs are verified; team assignment remains a leadership decision.</aside>
    </>}
    <dialog ref={dialog} onCancel={e=>{if(busy)e.preventDefault();else closeDialog();}} onClose={closeDialog} className="m-auto max-h-[90vh] w-[min(720px,95vw)] overflow-y-auto rounded-2xl border border-white/10 bg-[#171717] p-0 text-white backdrop:bg-black/75">
      <div className="flex items-center justify-between border-b border-white/10 p-5"><h2 className="text-lg font-bold">{followup?`Follow-up · ${followup.name}`:preview?`Reminder preview · ${preview.name}`:confirmation==='remind'?'Confirm registration reminders':'Prepare organizer invitations'}</h2><button autoFocus aria-label="Close dialog" className="rounded-lg p-2 hover:bg-white/10" disabled={busy} onClick={closeDialog}><X size={20}/></button></div>
      {followup ? <form onSubmit={e=>void saveFollowup(e)} className="space-y-4 p-5"><p className="text-sm text-gray-400">Record who owns the next step and the intended team. These are private planning notes; saving does not publish a team profile or email the candidate.</p><div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm">Follow-up owner<input maxLength={120} value={followupDraft.owner} onChange={e=>setFollowupDraft(d=>({...d,owner:e.target.value}))} placeholder="Responsible team lead" className="w-full rounded-lg border border-white/10 bg-black/20 p-3"/></label><label className="space-y-2 text-sm">Planned team / role<input maxLength={120} value={followupDraft.team} onChange={e=>setFollowupDraft(d=>({...d,team:e.target.value}))} placeholder="Team or role being considered" className="w-full rounded-lg border border-white/10 bg-black/20 p-3"/></label></div><label className="block space-y-2 text-sm">Follow-up date<input type="date" value={followupDraft.dueDate} onChange={e=>setFollowupDraft(d=>({...d,dueDate:e.target.value}))} className="block rounded-lg border border-white/10 bg-black/20 p-3"/></label><label className="block space-y-2 text-sm">Internal notes<textarea maxLength={1000} rows={4} value={followupDraft.notes} onChange={e=>setFollowupDraft(d=>({...d,notes:e.target.value}))} placeholder="Next steps, availability, first meeting…" className="w-full rounded-lg border border-white/10 bg-black/20 p-3"/></label><div className="flex justify-end gap-3"><button type="button" className={button} disabled={busy} onClick={closeDialog}>Cancel</button><button type="submit" className={`${button} bg-ted-red text-white`} disabled={busy}>{busy?<Loader2 size={16} className="animate-spin"/>:<NotebookPen size={16}/>}Save follow-up</button></div></form> : preview ? <div className="p-4"><p className="mb-3 text-xs text-gray-400">Preview hides private codes. Delivery reuses the original code when it is securely available; older invitations direct the recipient to their original email.</p><iframe title="Organizer reminder email preview" sandbox="" referrerPolicy="no-referrer" srcDoc={preview.html} className="h-[60vh] w-full rounded-lg border-0"/></div> : <div className="space-y-4 p-5"><p className="text-sm leading-6 text-gray-300">{confirmation==='remind'?'Queue a reminder for these candidates using their existing organizer invitation. No replacement codes are generated. Anyone who submits before delivery will be skipped.':'Queue a welcome and registration email for these candidates. A secure single-use code is created only if no organizer invitation exists. Existing invitations retain their original code.'}</p><ul className="max-h-48 space-y-2 overflow-y-auto rounded-xl bg-black/20 p-4">{selectedRows.map(c=><li key={c.id} className="text-sm"><strong>{c.name}</strong><span className="ml-2 break-all text-gray-500">{c.email}</span></li>)}</ul><p className="text-xs text-gray-500">Queued emails are delivered by the background worker. This confirmation does not mean SMTP delivery is complete.</p><div className="flex justify-end gap-3"><button className={button} disabled={busy} onClick={closeDialog}>Cancel</button><button disabled={busy} onClick={()=>void submit()} className={`${button} border-red-600 bg-ted-red text-white hover:bg-red-600`}>{busy?<Loader2 size={16} className="animate-spin"/>:<Send size={16}/>}Queue {selectedRows.length} email(s)</button></div></div>}
    </dialog>
  </div>;
}
