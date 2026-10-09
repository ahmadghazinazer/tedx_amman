import { useCallback,useEffect,useRef,useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { fetchNetlifyFunction } from '../../utils/api';

interface Batch { id:string;subject:string;created_at:string;counts:Record<string,number>;issues:{id:string;recipient:string;status:string;last_error:string}[] }

export default function EmailDeliveryQueue({scope}: {scope?: 'interviews' | 'onboarding' | 'team'} = {}) {
  const {token,user} = useAdminAuth();
  const permitted = ['Super Admin','Communications Lead','Ticketing Manager'].includes(user?.role || '');
  const [batches,setBatches] = useState<Batch[]>([]);
  const [error,setError] = useState('');
  const [enabled,setEnabled] = useState(false);
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const requestSequence = useRef(0);
  const actionPending = useRef(false);
  const refresh = useCallback(async () => {
    if (!permitted) return;
    const sequence = ++requestSequence.current;
    try {
      const response = await fetchNetlifyFunction(`admin-email-jobs${scope ? `?scope=${scope}` : ''}`,{headers:{Authorization:`Bearer ${token}`}});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load email queue');
      if (sequence !== requestSequence.current) return;
      if (!Array.isArray(data.batches)) throw new Error('Invalid email queue response');
      setBatches(data.batches);setEnabled(data.enabled);setError('');
    } catch (error) {if (sequence === requestSequence.current) setError(error instanceof Error ? error.message : 'Unable to load queue');}
    finally { if (sequence === requestSequence.current) setLoading(false); }
  },[token,permitted,scope]);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); },30_000);
    return () => { clearInterval(timer); requestSequence.current++; };
  },[refresh]);
  if (!permitted) return null;
  const act = async (batch:Batch,action:'retry'|'cancel') => {
    const prompt = action === 'retry' ? 'Retry failed deliveries? Resolve the underlying problem first. Messages needing review will not be resent.' : 'Cancel messages that are still queued? Messages already being sent cannot be recalled.';
    if (actionPending.current || !window.confirm(prompt)) return;
    actionPending.current = true; requestSequence.current++;
    setBusy(true);
    try {
      const response = await fetchNetlifyFunction(`admin-email-jobs${scope ? `?scope=${scope}` : ''}`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({batchId:batch.id,action})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update queue');
      await refresh();
    } catch(error) { setError(error instanceof Error ? error.message : 'Unable to update queue'); }
    finally { actionPending.current = false; setBusy(false); }
  };
  return <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 space-y-4" aria-label="Email delivery queue">
    <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-white">{scope === 'team' ? 'Team email delivery' : scope === 'onboarding' ? 'Onboarding email delivery' : scope ? 'Interview email delivery' : 'Email delivery queue'}</h2><button type="button" disabled={busy} onClick={() => void refresh()} className="text-sm text-gray-300 underline">Refresh queue</button></div>
    <p className="text-sm text-gray-400">{enabled ? 'Delivery continues in the background. If SMTP verification fails, messages wait here until it is fixed in SMTP Profiles. Sent means accepted by the mail server; inbox delivery may differ.' : 'Queue delivery is paused until enabled in the server settings.'}</p>
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    {loading && <p role="status" className="text-sm text-gray-400">Loading delivery status…</p>}
    {!loading && !error && !batches.length && <p className="text-sm text-gray-500">No email batches to display.</p>}
    {batches.map(batch => <article key={batch.id} className="border-t border-zinc-800 pt-4 space-y-2">
      <h3 className="font-semibold text-white break-words">{batch.subject}</h3>
      <p className="text-xs text-gray-500">{new Date(batch.created_at).toLocaleString()}</p>
      <div className="flex flex-wrap gap-2">{Object.entries(batch.counts).map(([state,count]) => <span key={state} className="rounded bg-zinc-800 px-2 py-1 text-xs text-gray-200">{state === 'REVIEW' ? 'Needs review' : state.toLowerCase()}: {count}</span>)}</div>
      {Boolean(batch.counts.REVIEW) && <p className="text-xs text-amber-400">Some delivery outcomes are uncertain. Check Google Workspace delivery records before arranging a resend.</p>}
      <div className="flex gap-4 text-xs">
        {Boolean(batch.counts.FAILED) && <button type="button" disabled={busy} onClick={() => void act(batch,'retry')} className="text-white underline disabled:opacity-40">Retry failed messages</button>}
        {Boolean(batch.counts.QUEUED) && <button type="button" disabled={busy} onClick={() => void act(batch,'cancel')} className="text-red-300 underline disabled:opacity-40">Cancel queued messages</button>}
      </div>
      {batch.issues.length > 0 && <details className="text-xs text-gray-400"><summary className="cursor-pointer">Delivery issues (up to 20 shown)</summary><ul className="mt-2 space-y-2">{batch.issues.map(issue => <li key={issue.id} className="break-words">{issue.recipient}: {issue.last_error}</li>)}</ul></details>}
    </article>)}
  </section>;
}
