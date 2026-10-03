import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, PauseCircle, PlayCircle, RefreshCw, ShieldAlert, StopCircle } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import { fetchNetlifyFunction } from '../../utils/api';

type PageState = 'live' | 'hidden' | 'paused' | 'stopped';
interface PageRow { id: string; page_key: string; path: string; display_name: string; state: PageState; public_message?: string | null; state_changed_at: string; }

const stateMeta: Record<PageState, { label: string; color: string; icon: typeof Eye }> = {
  live: { label: 'Live', color: 'text-emerald-300 border-emerald-500/20 bg-emerald-500/10', icon: PlayCircle },
  hidden: { label: 'Hidden', color: 'text-zinc-300 border-zinc-500/20 bg-zinc-500/10', icon: EyeOff },
  paused: { label: 'Paused', color: 'text-amber-300 border-amber-500/20 bg-amber-500/10', icon: PauseCircle },
  stopped: { label: 'Stopped', color: 'text-red-300 border-red-500/20 bg-red-500/10', icon: StopCircle },
};

export default function PageManagement() {
  const { token } = useAdminAuth();
  const { settings, refreshSettings } = useSiteSettings();
  const [pages, setPages] = useState<PageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<PageRow | null>(null);
  const [nextState, setNextState] = useState<PageState>('live');
  const [message, setMessage] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingIntake, setTogglingIntake] = useState(false);
  const [notice, setNotice] = useState('');

  const request = useCallback(async (init?: RequestInit) => {
    const response = await fetchNetlifyFunction('page-management', {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Unable to manage website pages.');
    return payload;
  }, [token]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const payload = await request(); setPages(payload.pages || []); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to load pages.'); }
    finally { setLoading(false); }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const open = (page: PageRow, state: PageState) => {
    setEditing(page); setNextState(state); setMessage(page.public_message || ''); setReason('');
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const payload = await request({ method: 'PUT', body: JSON.stringify({ pageId: editing.id, state: nextState, publicMessage: message, reason }) });
      setEditing(null);
      setNotice(payload.notificationWarning ? `Page state saved. Notification warning: ${payload.notificationWarning}` : 'Page state and audit record saved. Administrator notification sent.');
      await Promise.all([load(), refreshSettings(true)]);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to change page state.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-ted-red">Website operations</p><h1 className="mt-2 text-2xl font-black">Page Controls</h1><p className="mt-1 text-sm text-zinc-500">Resume, hide, pause, or stop any public page without redeploying.</p></div><button onClick={load} className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-300"><RefreshCw size={15} /> Refresh</button></div>
      <div className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-4 text-sm text-blue-200"><div className="flex gap-3"><ShieldAlert className="shrink-0" size={19} /><p><b>Operational behavior:</b> hidden pages return the website’s private 404 view, paused and stopped pages show a branded status screen, and live pages resume immediately. Every change is emailed and written to the audit log.</p></div></div>
      {error && <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">{notice}</div>}

      {loading ? <div className="h-64 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900" /> : <div className="grid gap-4 lg:grid-cols-2">{pages.map(page => { const current = stateMeta[page.state]; const Icon = current.icon; return <article key={page.id} className={`rounded-2xl border p-5 ${['invite', 'org-invite', 'interview'].includes(page.page_key) ? 'border-red-500/30 bg-red-500/[0.05]' : 'border-zinc-800 bg-zinc-900/80'}`}><div className="flex items-start justify-between gap-4"><div><h2 className="font-bold text-white">{page.display_name}</h2><p className="mt-1 font-mono text-xs text-zinc-500">{page.path}</p></div><span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${current.color}`}><Icon size={13} /> {current.label}</span></div>{page.public_message && <p className="mt-4 rounded-lg border border-zinc-800 bg-black/20 p-3 text-xs leading-5 text-zinc-400">{page.public_message}</p>}{page.page_key === 'nominate' && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 p-3 text-xs">
          <div>
            <span className="font-bold text-gray-300">Intake Form: </span>
            <span className={settings.statusSpeakerNominations === 'OPEN' ? 'font-bold text-emerald-400' : 'font-bold text-red-400'}>
              {settings.statusSpeakerNominations === 'OPEN' ? '🟢 OPEN (Accepting)' : '🔒 CLOSED (Locked)'}
            </span>
          </div>
          <button
            disabled={togglingIntake}
            type="button"
            onClick={async () => {
              const next = settings.statusSpeakerNominations === 'OPEN' ? 'CLOSED' : 'OPEN';
              setTogglingIntake(true); setError(''); setNotice('');
              try {
                const response = await fetchNetlifyFunction('site-settings', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({ statusSpeakerNominations: next }),
                });
                const payload = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(payload.error || 'Unable to toggle nominations intake.');
                await refreshSettings(true);
                setNotice(`Speaker nominations intake set to ${next === 'OPEN' ? 'OPEN (Accepting)' : 'CLOSED (Locked)'}.`);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Unable to toggle nominations intake.');
              } finally { setTogglingIntake(false); }
            }}
            className="px-2.5 py-1 rounded-lg border border-zinc-700 hover:border-zinc-500 text-[11px] font-bold text-white transition-colors"
          >
            {settings.statusSpeakerNominations === 'OPEN' ? 'Lock Form' : 'Unlock Form'}
          </button>
        </div>
      )}<div className="mt-5 grid grid-cols-4 gap-2"><button onClick={() => open(page, 'live')} disabled={page.state === 'live'} className="flex flex-col items-center gap-1 rounded-lg border border-zinc-700 p-2 text-[10px] text-emerald-300 disabled:opacity-25"><PlayCircle size={16} /> Resume</button><button onClick={() => open(page, 'hidden')} disabled={page.state === 'hidden'} className="flex flex-col items-center gap-1 rounded-lg border border-zinc-700 p-2 text-[10px] text-zinc-300 disabled:opacity-25"><EyeOff size={16} /> Hide</button><button onClick={() => open(page, 'paused')} disabled={page.state === 'paused'} className="flex flex-col items-center gap-1 rounded-lg border border-zinc-700 p-2 text-[10px] text-amber-300 disabled:opacity-25"><PauseCircle size={16} /> Pause</button><button onClick={() => open(page, 'stopped')} disabled={page.state === 'stopped'} className="flex flex-col items-center gap-1 rounded-lg border border-zinc-700 p-2 text-[10px] text-red-300 disabled:opacity-25"><StopCircle size={16} /> Stop</button></div></article>; })}</div>}

      {editing && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><form onSubmit={save} className="w-full max-w-lg rounded-2xl border border-zinc-700 bg-zinc-950 p-6 shadow-2xl"><p className="text-xs font-bold uppercase tracking-widest text-ted-red">Confirm page operation</p><h2 className="mt-2 text-xl font-black">{editing.display_name} → {stateMeta[nextState].label}</h2><label className="mt-6 block text-xs font-bold uppercase tracking-wider text-zinc-500">Public message</label><textarea rows={4} maxLength={500} value={message} onChange={event => setMessage(event.target.value)} disabled={nextState === 'live' || nextState === 'hidden'} placeholder="Message shown while paused or stopped" className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm outline-none focus:border-ted-red disabled:opacity-40" /><label className="mt-4 block text-xs font-bold uppercase tracking-wider text-zinc-500">Internal audit reason</label><input required value={reason} onChange={event => setReason(event.target.value)} placeholder="Why is this state changing?" className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm outline-none focus:border-ted-red" /><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-300">Cancel</button><button disabled={saving} className="rounded-lg bg-ted-red px-4 py-2 text-sm font-bold disabled:opacity-50">{saving ? 'Applying...' : 'Confirm change'}</button></div></form></div>}
    </div>
  );
}
