import { adminFetch } from '../../utils/admin-fetch';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, Building2, Copy, KeyRound, MessageSquareText, Plus, RefreshCw, RotateCcw, Send, ShieldCheck, Ticket, Trash2, UserCheck, XCircle } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { TICKET_TIERS } from '../../config/tickets';
import { useSiteSettings } from '../../context/SiteSettingsContext';

interface TokenUse {
  id: string;
  used_at: string;
  participant_name?: string | null;
  participant_email?: string | null;
  completion_status: string;
  metadata?: {
    phone?: string | null;
    age?: string | number | null;
    gender?: string | null;
    company?: string | null;
    jobTitle?: string | null;
    notes?: string | null;
    submittedAt?: string | null;
    ticket_id?: string | null;
    ticket_number?: string | null;
    ticket_type?: string | null;
    assigned_invitee_name?: string | null;
    assigned_invitee_email?: string | null;
    identity_edited?: boolean;
  } | null;
}

interface InvitationToken {
  id: string;
  token_last4: string;
  token_type: 'free_ticket' | 'organizer';
  label: string;
  invitee_name?: string | null;
  invitee_email?: string | null;
  status: string;
  max_uses: number;
  use_count: number;
  expires_at?: string | null;
  created_at: string;
  metadata?: {
    ticket_type?: string | null;
    recipient_delivery_status?: string | null;
    recipient_delivery_at?: string | null;
  };
  uses: TokenUse[];
}

interface AuditEntry {
  id: string;
  action: string;
  actor_username?: string | null;
  reason?: string | null;
  created_at: string;
}

const statusClass = (status: string) => status === 'active'
  ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
  : status === 'exhausted'
    ? 'border-amber-500/20 bg-amber-500/10 text-amber-300'
    : 'border-red-500/20 bg-red-500/10 text-red-300';

const isExpired = (item: InvitationToken) => Boolean(item.expires_at && new Date(item.expires_at).getTime() <= Date.now());
const localDateTimeValue = (date: Date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

export default function InvitationManagement() {
  const { token } = useAdminAuth();
  const { settings } = useSiteSettings();
  const [tokens, setTokens] = useState<InvitationToken[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [message, setMessage] = useState('');
  const [createdCode, setCreatedCode] = useState('');
  const [form, setForm] = useState({ tokenType: 'free_ticket', ticketType: TICKET_TIERS[0].name, label: '', inviteeName: '', inviteeEmail: '', maxUses: '1', expiresAt: '', notes: '' });
  const minimumExpiry = localDateTimeValue(new Date(Date.now() + 5 * 60_000));

  const request = useCallback(async (init?: RequestInit) => {
    const response = await adminFetch('/.netlify/functions/invitation-management', {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init?.headers || {}) },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Unable to manage invitations.');
    return payload;
  }, [token]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setWarning('');
    setMessage('');
    try {
      const payload = await request();
      setTokens(payload.tokens || []);
      setAudit(payload.audit || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load invitations.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => ({
    total: tokens.length,
    active: tokens.filter(item => item.status === 'active' && !isExpired(item)).length,
    completed: tokens.reduce((sum, item) => sum + item.uses.filter(use => use.completion_status === 'COMPLETED').length, 0),
  }), [tokens]);

  const completedRsvps = useMemo(() => tokens
    .filter(item => item.token_type === 'free_ticket')
    .flatMap(item => item.uses
      .filter(use => use.completion_status === 'COMPLETED')
      .map(use => ({ item, use })))
    .sort((a, b) => new Date(b.use.metadata?.submittedAt || b.use.used_at).getTime() - new Date(a.use.metadata?.submittedAt || a.use.used_at).getTime()), [tokens]);

  const generate = async (event: FormEvent) => {
    event.preventDefault();
    setWorking('generate');
    setError('');
    setWarning('');
    setMessage('');
    try {
      const payload = await request({ method: 'POST', body: JSON.stringify({
        action: 'generate', ...form, maxUses: Number(form.maxUses), expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      }) });
      setCreatedCode(payload.token.plaintextCode);
      if (payload.notificationWarning) setWarning(`Token created and audited, but its administrator email notification failed: ${payload.notificationWarning}`);
      if (form.inviteeEmail && payload.recipientEmailSent) {
        setMessage(`Invitation delivered to ${form.inviteeEmail}, copied to Team Management, and securely archived for both super administrators.`);
      }
      if (form.inviteeEmail && payload.recipientEmailWarning) {
        setWarning(`The token was created and remains visible below, but recipient delivery failed: ${payload.recipientEmailWarning}`);
      }
      setForm(current => ({ ...current, label: '', inviteeName: '', inviteeEmail: '', expiresAt: '', notes: '' }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate invitation.');
    } finally {
      setWorking('');
    }
  };

  const lifecycle = async (item: InvitationToken, action: 'revoke' | 'restore' | 'delete') => {
    const reason = window.prompt(`Reason to ${action} “${item.label}”:`);
    if (reason === null) return;
    setWorking(item.id);
    setError('');
    setWarning('');
    setMessage('');
    try {
      const payload = await request({ method: 'POST', body: JSON.stringify({ action, tokenId: item.id, reason }) });
      if (payload.notificationWarning) setWarning(`Token status changed and audited, but its administrator email notification failed: ${payload.notificationWarning}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update invitation.');
    } finally {
      setWorking('');
    }
  };

  return (
    <div className="max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-ted-red">Invitation security</p><h1 className="mt-2 text-2xl font-black">Invitation Tokens</h1><p className="mt-1 text-sm text-zinc-500">Generate, track, revoke, restore, and audit free-ticket and organizer access.</p></div>
        <button onClick={load} className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-300 hover:border-zinc-500"><RefreshCw size={15} /> Refresh</button>
      </div>

      {error && <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}
      {warning && <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-200">{warning}</div>}
      {message && <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">{message}</div>}
      {settings.comingSoonMode && <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-200"><b>Coming Soon Mode is active.</b> Invitation emails can be generated and audited, but `/invite` and `/org-invite` remain intentionally hidden until the global Coming Soon switch is disabled.</div>}
      {createdCode && <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-amber-300">Copy now - shown once</p><p className="mt-2 font-mono text-2xl font-black tracking-widest text-white">{createdCode}</p><p className="mt-2 text-xs text-zinc-400">The plaintext code is not stored and cannot be recovered later.</p></div><button onClick={() => navigator.clipboard.writeText(createdCode)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-bold text-black"><Copy size={15} /> Copy code</button></div></div>}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Tokens', value: counts.total, Icon: KeyRound },
          { label: 'Active', value: counts.active, Icon: ShieldCheck },
          { label: 'Completed forms', value: counts.completed, Icon: UserCheck },
        ].map(({ label, value, Icon }) => <div key={label} className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5"><Icon size={18} className="text-ted-red" /><p className="mt-4 text-3xl font-black">{value}</p><p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p></div>)}
      </div>

      <form onSubmit={generate} className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2 font-bold"><Plus size={18} className="text-ted-red" /> Generate secure invitation</div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Invitation workflow<select value={form.tokenType} onChange={e => setForm({ ...form, tokenType: e.target.value })} className="block w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm font-normal normal-case tracking-normal text-white"><option value="free_ticket">Free ticket RSVP</option><option value="organizer">Organizer application</option></select></label>
          {form.tokenType === 'free_ticket' && <label className="space-y-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Assigned ticket type<select value={form.ticketType} onChange={e => setForm({ ...form, ticketType: e.target.value })} className="block w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm font-normal normal-case tracking-normal text-white">{TICKET_TIERS.map(tier => <option key={tier.name} value={tier.name}>{tier.name}</option>)}</select></label>}
          <input required maxLength={200} value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} placeholder="Internal label" className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red" />
          <input value={form.inviteeName} onChange={e => setForm({ ...form, inviteeName: e.target.value })} placeholder="Assigned name (optional)" className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red" />
          <input type="email" value={form.inviteeEmail} onChange={e => setForm({ ...form, inviteeEmail: e.target.value })} placeholder="Assigned email (optional)" className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red" />
          <input type="number" min="1" max="1000" value={form.maxUses} onChange={e => setForm({ ...form, maxUses: e.target.value })} aria-label="Maximum uses" className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red" />
          <label className="space-y-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Expiration date and time <span className="normal-case text-zinc-700">(optional)</span><input type="datetime-local" min={minimumExpiry} value={form.expiresAt} onChange={e => setForm({ ...form, expiresAt: e.target.value })} className="block w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm font-normal normal-case tracking-normal text-white outline-none focus:border-ted-red" /><span className="block text-[10px] font-normal normal-case tracking-normal text-zinc-600">Leave empty for no expiry. Past dates are rejected.</span></label>
          <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Private notes" className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red lg:col-span-2" />
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-zinc-800 bg-black/25 p-4 text-xs leading-relaxed text-zinc-500"><Send size={16} className="mt-0.5 shrink-0 text-ted-red" /><p>When an assigned email is entered, the secure invitation is sent automatically with Team Management in CC and both super administrators plus the archive in BCC. Assigned-email invitations are limited to one use.</p></div>
        <button disabled={working === 'generate'} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-ted-red px-5 py-2.5 text-sm font-bold hover:bg-red-700 disabled:opacity-50"><KeyRound size={15} /> {working === 'generate' ? 'Generating and sending...' : form.inviteeEmail ? 'Generate & send invitation' : 'Generate secure token'}</button>
      </form>

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80">
        <div className="border-b border-zinc-800 px-5 py-4 font-bold">Token registry</div>
        {loading ? <div className="p-8 text-center text-zinc-500">Loading secure registry...</div> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-black/30 text-[10px] uppercase tracking-wider text-zinc-500"><tr><th className="px-5 py-3">Invitation</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Usage</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Latest participant</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-zinc-800">{tokens.map(item => { const latest = item.uses[0]; const identityEdited = Boolean(latest?.metadata?.identity_edited); const displayStatus = item.status === 'active' && isExpired(item) ? 'expired' : item.status; return <tr key={item.id} className={`align-top ${identityEdited ? 'bg-red-500/[0.04]' : ''}`}><td className="px-5 py-4"><p className="font-bold text-white">{item.label}</p><p className="mt-1 font-mono text-xs text-zinc-500">••••-••••-{item.token_last4}</p>{item.invitee_name && <p className="mt-1 text-xs text-zinc-500">{item.invitee_name}{item.invitee_email ? ` · ${item.invitee_email}` : ''}</p>}{item.expires_at && <p className={`mt-1 text-[10px] ${isExpired(item) ? 'font-bold text-red-300' : 'text-zinc-600'}`}>{isExpired(item) ? 'Expired' : 'Expires'} {new Date(item.expires_at).toLocaleString()}</p>}{item.metadata?.recipient_delivery_status && <p className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase ${item.metadata.recipient_delivery_status === 'SENT' ? 'border-emerald-500/20 text-emerald-300' : item.metadata.recipient_delivery_status === 'FAILED' ? 'border-red-500/20 text-red-300' : 'border-zinc-700 text-zinc-500'}`}>Email {item.metadata.recipient_delivery_status.toLowerCase()}</p>}</td><td className="px-5 py-4 text-zinc-400">{item.token_type === 'free_ticket' ? <><span className="inline-flex items-center gap-1"><Ticket size={13} /> Free ticket</span><p className="mt-1 text-[10px] text-zinc-600">{item.metadata?.ticket_type || 'Legacy/default tier'}</p></> : 'Organizer'}</td><td className="px-5 py-4"><b>{item.use_count}</b><span className="text-zinc-600"> / {item.max_uses}</span></td><td className="px-5 py-4"><span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${statusClass(displayStatus)}`}>{displayStatus}</span></td><td className="px-5 py-4 text-xs text-zinc-400">{latest ? <><p className="text-white">{latest.participant_name || 'Access granted'}</p><p>{latest.participant_email || latest.completion_status}</p>{identityEdited && <div className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-[10px] leading-relaxed text-red-200"><b className="block uppercase tracking-wider text-red-300">Identity changed during RSVP</b><span className="block mt-1">Originally: {latest.metadata?.assigned_invitee_name || item.invitee_name || 'Not assigned'} · {latest.metadata?.assigned_invitee_email || item.invitee_email || 'Not assigned'}</span><span className="block">Submitted: {latest.participant_name || 'Not provided'} · {latest.participant_email || 'Not provided'}</span></div>}<p className="mt-1 text-zinc-600">{new Date(latest.used_at).toLocaleString()}</p></> : 'Unused'}</td><td className="px-5 py-4"><div className="flex justify-end gap-2">{item.status === 'active' ? <button disabled={working === item.id} onClick={() => lifecycle(item, 'revoke')} title="Revoke" className="rounded-lg border border-zinc-700 p-2 text-amber-300 hover:bg-zinc-800"><XCircle size={15} /></button> : item.status === 'revoked' ? <button disabled={working === item.id} onClick={() => lifecycle(item, 'restore')} title="Restore" className="rounded-lg border border-zinc-700 p-2 text-emerald-300 hover:bg-zinc-800"><RotateCcw size={15} /></button> : null}<button disabled={working === item.id || item.status === 'deleted'} onClick={() => lifecycle(item, 'delete')} title="Delete" className="rounded-lg border border-zinc-700 p-2 text-red-300 hover:bg-zinc-800 disabled:opacity-30"><Trash2 size={15} /></button></div></td></tr>; })}</tbody></table></div>}
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6">
        <div className="flex flex-col gap-2 border-b border-zinc-800 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-ted-red">Permanent attendee record</p>
            <h2 className="mt-2 text-xl font-black text-white">Completed invitation RSVPs</h2>
            <p className="mt-1 text-xs text-zinc-500">Professional information and attendee notes are preserved here and on the issued ticket record.</p>
          </div>
          <span className="text-xs font-bold text-zinc-500">{completedRsvps.length} completed</span>
        </div>

        {completedRsvps.length === 0 ? (
          <div className="py-10 text-center text-sm text-zinc-600">No completed free-ticket RSVPs yet.</div>
        ) : (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {completedRsvps.map(({ item, use }) => {
              const details = use.metadata || {};
              const identityEdited = Boolean(details.identity_edited);
              return (
                <article key={use.id} className={`rounded-2xl border p-5 ${identityEdited ? 'border-red-500/35 bg-red-500/[0.05]' : 'border-zinc-800 bg-black/20'}`}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-base font-black text-white">{use.participant_name || 'Name not provided'}</p>
                      <p className="mt-1 text-xs text-zinc-400">{use.participant_email || 'Email not provided'}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-ted-red">{details.ticket_type || item.metadata?.ticket_type || 'Complimentary ticket'}</p>
                      <p className="mt-1 font-mono text-[10px] text-zinc-600">{details.ticket_number || 'Ticket number unavailable'}</p>
                    </div>
                  </div>

                  {identityEdited && (
                    <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-[11px] leading-relaxed text-red-200">
                      <b className="block uppercase tracking-wider text-red-300">Invited identity changed during RSVP</b>
                      <span className="mt-1 block">Assigned: {details.assigned_invitee_name || item.invitee_name || 'Not assigned'} · {details.assigned_invitee_email || item.invitee_email || 'Not assigned'}</span>
                      <span className="block">Submitted: {use.participant_name || 'Not provided'} · {use.participant_email || 'Not provided'}</span>
                    </div>
                  )}

                  <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3"><dt className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-zinc-600"><Building2 size={13} /> Organization</dt><dd className="mt-2 text-sm text-zinc-200">{details.company || 'Not provided'}</dd></div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3"><dt className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-zinc-600"><BriefcaseBusiness size={13} /> Job title</dt><dd className="mt-2 text-sm text-zinc-200">{details.jobTitle || 'Not provided'}</dd></div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3"><dt className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Contact & profile</dt><dd className="mt-2 text-sm text-zinc-200">{details.phone || 'Phone not provided'}</dd><dd className="mt-1 text-xs text-zinc-500">Age: {details.age || 'Not provided'} · Gender: {details.gender || 'Not provided'}</dd></div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3"><dt className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">RSVP completed</dt><dd className="mt-2 text-sm text-zinc-200">{new Date(details.submittedAt || use.used_at).toLocaleString()}</dd><dd className="mt-1 text-xs text-zinc-600">Invitation: {item.label}</dd></div>
                  </dl>

                  <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
                    <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-zinc-600"><MessageSquareText size={13} /> Additional notes</p>
                    <p className={`mt-2 whitespace-pre-wrap text-sm leading-relaxed ${details.notes ? 'text-zinc-200' : 'italic text-zinc-600'}`}>{details.notes || 'Not provided'}</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5"><h2 className="font-bold">Recent invitation audit</h2><div className="mt-4 space-y-3">{audit.slice(0, 20).map(entry => <div key={entry.id} className="flex flex-col justify-between gap-1 rounded-xl border border-zinc-800 bg-black/20 px-4 py-3 sm:flex-row"><div><span className="text-xs font-bold text-white">{entry.action.replace(/_/g, ' ')}</span><p className="text-xs text-zinc-500">{entry.reason || 'Recorded automatically'}{entry.actor_username ? ` · ${entry.actor_username}` : ''}</p></div><time className="text-[10px] text-zinc-600">{new Date(entry.created_at).toLocaleString()}</time></div>)}</div></section>
    </div>
  );
}
