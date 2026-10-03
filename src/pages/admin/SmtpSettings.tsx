import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
  PlugZap,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { fetchNetlifyFunction } from '../../utils/api';

interface SmtpProfile {
  id: string;
  profile_name: string;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  from_name: string;
  status: 'active' | 'inactive' | 'disabled';
  last_tested_at?: string | null;
  last_test_status?: string | null;
  last_error?: string | null;
  created_at: string;
  password_configured?: boolean;
}

export default function SmtpSettings() {
  const { token } = useAdminAuth();
  const [profiles, setProfiles] = useState<SmtpProfile[]>([]);
  const [fallback, setFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ username: '', password: '' });

  const request = useCallback(async (init?: RequestInit) => {
    const response = await fetchNetlifyFunction('smtp-management', {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init?.headers || {}),
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Unable to manage SMTP profiles.');
    return payload;
  }, [token]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await request();
      const nextProfiles = payload.profiles || [];
      setProfiles(nextProfiles);
      // Keep the credential replacement form aligned with the verified sender
      // already used by the site. This avoids confusing the admin login name
      // with the Google Workspace mailbox required for SMTP authentication.
      setForm(current => current.username || !nextProfiles.length
        ? current
        : { ...current, username: nextProfiles.find((profile: SmtpProfile) => profile.status === 'active')?.username || nextProfiles[0]?.username || '' });
      setFallback(Boolean(payload.environmentFallbackConfigured));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load SMTP settings.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  const activeProfile = useMemo(() => profiles.find(profile => profile.status === 'active'), [profiles]);

  const submit = async (event: FormEvent, action: 'test' | 'save_activate') => {
    event.preventDefault();
    if (action === 'save_activate' && !window.confirm(
      `Verify and activate ${form.username || 'this SMTP account'} for every website email? The previous active profile will be placed on standby.`,
    )) return;

    setWorking(action);
    setError('');
    setMessage('');
    try {
      const payload = await request({
        method: 'POST',
        body: JSON.stringify({ action, username: form.username, password: form.password }),
      });
      if (action === 'test') {
        setMessage(payload.message);
      } else {
        setMessage(payload.notificationWarning
          ? `SMTP was verified, encrypted, and activated. Security-notice warning: ${payload.notificationWarning}`
          : 'SMTP was verified, encrypted, and activated. Confirmation was emailed to both super administrators and archived.');
        setForm({ username: '', password: '' });
        setShowPassword(false);
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SMTP verification failed.');
    } finally {
      setWorking('');
    }
  };

  const lifecycle = async (profile: SmtpProfile, action: 'activate' | 'disable' | 'test_stored') => {
    const prompt = action === 'activate'
      ? `Re-test and activate ${profile.profile_name} for all website email?`
      : `Disable ${profile.profile_name}? Email delivery will use another active profile or the Netlify environment fallback.`;
    if (action !== 'test_stored' && !window.confirm(prompt)) return;

    setWorking(profile.id);
    setError('');
    setMessage('');
    try {
      const payload = await request({ method: 'PUT', body: JSON.stringify({ profileId: profile.id, action }) });
      setMessage(action === 'test_stored' ? payload.message : `${profile.profile_name} was ${action === 'activate' ? 'verified and activated' : 'disabled'}.${payload.notificationWarning ? ` Security-notice warning: ${payload.notificationWarning}` : ' Both super administrators were notified and the notice was archived.'}`);
      await load();
    } catch (err) {
      await load();
      setError(err instanceof Error ? err.message : 'Unable to change SMTP profile.');
    } finally {
      setWorking('');
    }
  };

  return (
    <div className="max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-ted-red">Email infrastructure</p>
          <h1 className="mt-2 text-2xl font-black">SMTP Profiles</h1>
          <p className="mt-1 text-sm text-zinc-500">Verify, encrypt, activate, and audit the account used by every outbound website email.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-300 hover:border-zinc-500">
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <div className="flex gap-3"><ShieldCheck className="shrink-0" size={19} /><p>App passwords use AES-256-GCM encryption and are never returned to the browser, email, or audit history.</p></div>
        </div>
        <div className={`rounded-xl border p-4 text-sm ${activeProfile ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-200' : 'border-amber-500/20 bg-amber-500/10 text-amber-200'}`}>
          <div className="flex gap-3"><MailCheck className="shrink-0" size={19} /><p>Active database profile: <b>{activeProfile ? activeProfile.username : 'none'}</b>. The saved profile is checked before each delivery.</p></div>
        </div>
        <div className={`rounded-xl border p-4 text-sm ${fallback ? 'border-blue-500/20 bg-blue-500/10 text-blue-200' : 'border-amber-500/20 bg-amber-500/10 text-amber-200'}`}>
          <div className="flex gap-3"><PlugZap className="shrink-0" size={19} /><p>Environment fallback: <b>{fallback ? 'configured' : 'not detected'}</b>. Used only when there is no active database profile. Database errors pause sending.</p></div>
        </div>
      </div>

      {activeProfile?.last_test_status === 'FAILED' && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">The selected profile failed its last saved-credential test. Re-test it or replace its App Password before sending announcements.</p>}
      {error && <div className="flex gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300"><AlertTriangle className="shrink-0" size={18} /><p>{error}</p></div>}
      {message && <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">{message}</div>}

      <form onSubmit={event => void submit(event, 'save_activate')} className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6">
        <div className="mb-2 flex items-center gap-2 font-bold"><KeyRound size={18} className="text-ted-red" /> Replace or activate the Gmail SMTP credential</div>
        <p className="mb-5 text-xs leading-relaxed text-zinc-500">Use a fresh Google Workspace App Password for the exact account below. Spaces in the 16-character password are removed automatically.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-xs font-bold uppercase tracking-wider text-zinc-500">
            SMTP email account
            <input required type="email" name="smtp-mailbox" autoCapitalize="none" spellCheck={false} maxLength={96} value={form.username} onChange={event => setForm({ ...form, username: event.target.value })} placeholder="a.alnazer@tedxamman.org" autoComplete="off" className="block w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm font-normal normal-case tracking-normal text-white outline-none focus:border-ted-red" />
            <span className="block text-[11px] font-normal normal-case tracking-normal text-zinc-600">Use the full Google Workspace mailbox, not the admin username.</span>
          </label>
          <label className="space-y-2 text-xs font-bold uppercase tracking-wider text-zinc-500">
            16-character app password
            <span className="relative block">
              <input required type={showPassword ? 'text' : 'password'} minLength={16} maxLength={32} value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} placeholder="Google App Password" name="smtp-app-password" autoComplete="new-password" autoCapitalize="none" spellCheck={false} className="block w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 pr-12 text-sm font-normal normal-case tracking-normal text-white outline-none focus:border-ted-red" />
              <button type="button" onClick={() => setShowPassword(current => !current)} aria-label={showPassword ? 'Hide app password' : 'Show app password'} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-zinc-500 hover:text-white">
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={event => void submit(event, 'test')} disabled={Boolean(working)} className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-5 py-2.5 text-sm font-bold text-zinc-200 disabled:opacity-50">
            <MailCheck size={15} /> {working === 'test' ? 'Testing Google authentication…' : 'Test only'}
          </button>
          <button type="submit" disabled={Boolean(working)} className="inline-flex items-center gap-2 rounded-lg bg-ted-red px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            <KeyRound size={15} /> {working === 'save_activate' ? 'Verifying and activating…' : 'Verify, save & activate'}
          </button>
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80">
        <div className="flex items-center gap-2 border-b border-zinc-800 px-5 py-4 font-bold"><MailCheck size={17} className="text-ted-red" /> Stored profiles</div>
        {loading ? (
          <div className="p-8 text-center text-zinc-500">Loading profiles…</div>
        ) : profiles.length === 0 ? (
          <div className="p-8 text-center text-zinc-500">No database SMTP profiles yet. The environment fallback remains in use.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-black/30 text-[10px] uppercase tracking-wider text-zinc-500"><tr><th className="px-5 py-3">Profile</th><th className="px-5 py-3">Server</th><th className="px-5 py-3">Account</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Last test</th><th className="px-5 py-3 text-right">Controls</th></tr></thead>
              <tbody className="divide-y divide-zinc-800">
                {profiles.map(profile => (
                  <tr key={profile.id}>
                    <td className="px-5 py-4 font-bold text-white">{profile.profile_name}</td>
                    <td className="px-5 py-4 font-mono text-xs text-zinc-400">{profile.host}:{profile.port}<br />{profile.secure ? 'Direct TLS' : 'STARTTLS'}</td>
                    <td className="px-5 py-4 text-xs text-zinc-400"><div className="font-bold text-white">{profile.username}</div><div className="mt-1 font-mono text-[10px] text-zinc-500">Credential: {profile.password_configured ? 'encrypted' : 'not configured'}</div></td>
                    <td className="px-5 py-4"><span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${profile.status === 'active' ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300' : profile.status === 'disabled' ? 'border-red-500/20 bg-red-500/10 text-red-300' : 'border-zinc-500/20 bg-zinc-500/10 text-zinc-300'}`}>{profile.status === 'active' && <CheckCircle2 size={12} />}{profile.status}</span></td>
                    <td className="px-5 py-4 text-xs text-zinc-500">{profile.last_tested_at ? new Date(profile.last_tested_at).toLocaleString() : 'Not recorded'}<br />{profile.last_test_status || 'Not tested'}{profile.last_error && <p className="mt-1 max-w-xs text-red-300">{profile.last_error}</p>}</td>
                    <td className="px-5 py-4"><div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={Boolean(working)} onClick={() => void lifecycle(profile, 'test_stored')} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Test saved credential</button>{profile.status !== 'active' && <button type="button" disabled={Boolean(working)} onClick={() => void lifecycle(profile, 'activate')} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Re-test & activate</button>}{profile.status !== 'disabled' && <button type="button" disabled={Boolean(working)} onClick={() => void lifecycle(profile, 'disable')} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-bold text-red-300 disabled:opacity-50">Disable</button>}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
