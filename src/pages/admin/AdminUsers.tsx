import { adminFetch } from '../../utils/admin-fetch';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { KeyRound, LockKeyhole, RefreshCw, Shield, ShieldCheck, UserPlus, Users, Smartphone } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import TotpSettingsModal from '../../components/admin/TotpSettingsModal';

interface ManagedUser {
  id: string;
  username: string;
  display_name?: string | null;
  email?: string | null;
  recovery_email?: string | null;
  role: string;
  status: string;
  last_login_at?: string | null;
  created_at: string;
  totp_enabled?: boolean;
}

export default function AdminUsers() {
  const { token, user: currentAdmin } = useAdminAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [allowedRoles, setAllowedRoles] = useState<string[]>(['Check-in Scanner', 'Read-only Viewer']);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [resetUser, setResetUser] = useState<ManagedUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [form, setForm] = useState({ username: '', displayName: '', email: '', role: 'Check-in Scanner', password: '' });

  // 2FA Modal state
  const [isTotpModalOpen, setIsTotpModalOpen] = useState(false);

  const request = useCallback(
    async (init?: RequestInit) => {
      const response = await adminFetch('/.netlify/functions/admin-users', {
        ...init,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to manage administrator accounts.');
      return payload;
    },
    [token],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await request();
      setUsers(payload.users || []);
      setAllowedRoles(payload.allowedRoles || ['Check-in Scanner', 'Read-only Viewer']);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    load();
  }, [load]);

  const createUser = async (event: FormEvent) => {
    event.preventDefault();
    setWorking('create');
    setError('');
    setMessage('');
    try {
      const payload = await request({ method: 'POST', body: JSON.stringify(form) });
      setForm({ username: '', displayName: '', email: '', role: 'Check-in Scanner', password: '' });
      setMessage(
        payload.notificationWarning
          ? `Limited administrator created. Notification warning: ${payload.notificationWarning}`
          : 'Limited administrator created. Share the password through a separate secure channel.',
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create user.');
    } finally {
      setWorking('');
    }
  };

  const setStatus = async (user: ManagedUser) => {
    setWorking(user.id);
    setError('');
    setMessage('');
    try {
      const payload = await request({
        method: 'PUT',
        body: JSON.stringify({ userId: user.id, action: 'set_status', status: user.status === 'active' ? 'inactive' : 'active' }),
      });
      setMessage(
        `${user.username} was ${user.status === 'active' ? 'deactivated' : 'activated'} and existing sessions were revoked.${payload.notificationWarning ? ` Notification warning: ${payload.notificationWarning}` : ''}`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update account.');
    } finally {
      setWorking('');
    }
  };

  const reset = async (event: FormEvent) => {
    event.preventDefault();
    if (!resetUser) return;
    setWorking(resetUser.id);
    setError('');
    setMessage('');
    try {
      const payload = await request({
        method: 'PUT',
        body: JSON.stringify({ userId: resetUser.id, action: 'reset_password', password: resetPassword }),
      });
      setMessage(
        `${resetUser.username}'s password was reset and previous sessions were revoked.${payload.notificationWarning ? ` Notification warning: ${payload.notificationWarning}` : ''}`,
      );
      setResetUser(null);
      setResetPassword('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setWorking('');
    }
  };

  return (
    <div className="max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-ted-red">Access governance &amp; Security</p>
          <h1 className="mt-2 text-2xl font-black">Administrator Users &amp; Security</h1>
          <p className="mt-1 text-sm text-zinc-500">Super Admins, limited accounts, and Two-Factor Authentication controls.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsTotpModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-ted-red px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-ted-red/20 hover:bg-red-700 transition"
          >
            <Smartphone size={16} />
            Two-Factor Auth (TOTP)
          </button>
          <button
            onClick={load}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 px-4 py-2.5 text-xs font-bold text-zinc-300 hover:text-white transition"
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {/* Super Admin Security Banner */}
      <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-5 text-sm text-red-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex gap-3">
            <Shield className="shrink-0 text-ted-red" size={22} />
            <div>
              <p className="font-bold text-white mb-0.5">Directorial Identity Protection</p>
              <p className="text-xs text-red-300/80 leading-relaxed">
                Full governance is restricted to <b>Ahmad Al-Nazer</b> and <b>Tareq Sarayji</b>. To protect against password leaks, Super Admins can configure offline <b>TOTP 2FA (Google Authenticator / Authy)</b>.
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsTotpModalOpen(true)}
            className="shrink-0 px-4 py-2 bg-black/40 hover:bg-black/60 border border-red-500/30 rounded-xl text-xs font-bold text-white transition-colors"
          >
            Configure 2FA
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}
      {message && <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">{message}</div>}

      {/* Create Limited User Form */}
      <form onSubmit={createUser} className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2 font-bold text-white">
          <UserPlus size={18} className="text-ted-red" /> Create limited administrator
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <input
            required
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            placeholder="Full name"
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red text-white"
          />
          <input
            required
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '') })}
            placeholder="Username"
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red text-white"
          />
          <input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Email"
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red text-white"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white"
          >
            {allowedRoles.map((role) => (
              <option key={role}>{role}</option>
            ))}
          </select>
          <input
            required
            type="password"
            minLength={15}
            maxLength={128}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Temporary password (15+)"
            autoComplete="new-password"
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-ted-red text-white"
          />
        </div>
        <button
          disabled={working === 'create'}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-ted-red px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          <UserPlus size={15} /> {working === 'create' ? 'Creating...' : 'Create account'}
        </button>
      </form>

      {/* Role Permissions Guide */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2 font-bold text-white">
          <Shield size={18} className="text-ted-red" /> Role Permissions Guide
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-4">
            <h3 className="font-bold text-emerald-400 mb-1 text-sm">Ticketing Manager</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">Can issue new tickets, process ticket cancellations, and manage VIP invitations.</p>
          </div>
          <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-4">
            <h3 className="font-bold text-blue-400 mb-1 text-sm">Content Manager</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">Can edit live website configurations, manage page controls, and view dashboard analytics.</p>
          </div>
          <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-4">
            <h3 className="font-bold text-purple-400 mb-1 text-sm">Communications Lead</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">Can send mass email broadcasts and manage sponsor outreach data.</p>
          </div>
          <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-4">
            <h3 className="font-bold text-zinc-300 mb-1 text-sm">Check-in Scanner</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">Can only scan QR codes and check attendees in at the door.</p>
          </div>
          <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-4">
            <h3 className="font-bold text-zinc-300 mb-1 text-sm">Read-only Viewer</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">Can view the admin dashboard but cannot make any changes.</p>
          </div>
        </div>
      </div>

      {/* User Registry Table */}
      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80">
        <div className="flex items-center gap-2 border-b border-zinc-800 px-5 py-4 font-bold text-white">
          <Users size={17} className="text-ted-red" /> User Registry
        </div>
        {loading ? (
          <div className="p-8 text-center text-zinc-500">Loading accounts...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-black/30 text-[10px] uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">2FA Security</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Last login</th>
                  <th className="px-5 py-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {users.map((user) => {
                  const isSuper = user.role === 'Super Admin';
                  return (
                    <tr key={user.id}>
                      <td className="px-5 py-4">
                        <p className="font-bold text-white">{user.display_name || user.username}</p>
                        <p className="text-xs text-zinc-500">
                          {user.username} &middot; {user.email || user.recovery_email || 'No email'}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${
                            isSuper ? 'border-red-500/20 bg-red-500/10 text-red-300' : 'border-blue-500/20 bg-blue-500/10 text-blue-300'
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {user.totp_enabled ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                            <ShieldCheck size={12} /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-400 text-[10px] font-medium">
                            Not enabled
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={user.status === 'active' ? 'text-emerald-300' : 'text-zinc-500'}>{user.status}</span>
                      </td>
                      <td className="px-5 py-4 text-xs text-zinc-500">
                        {user.last_login_at ? new Date(user.last_login_at).toLocaleString() : 'Never'}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {!isSuper && (
                            <>
                              <button
                                disabled={working === user.id}
                                onClick={() => setStatus(user)}
                                className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-bold text-zinc-300 hover:text-white transition"
                              >
                                {user.status === 'active' ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                disabled={working === user.id}
                                onClick={() => setResetUser(user)}
                                title="Reset password"
                                className="rounded-lg border border-zinc-700 p-2 text-amber-300 hover:text-amber-200 transition"
                              >
                                <KeyRound size={15} />
                              </button>
                            </>
                          )}
                          {isSuper && user.username === currentAdmin?.username && (
                            <button
                              onClick={() => setIsTotpModalOpen(true)}
                              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/20 transition flex items-center gap-1.5"
                            >
                              <Smartphone size={13} /> 2FA Setup
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Password Reset Modal */}
      {resetUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form onSubmit={reset} className="w-full max-w-md rounded-2xl border border-zinc-700 bg-zinc-950 p-6">
            <LockKeyhole className="text-ted-red" />
            <h2 className="mt-4 text-xl font-black text-white">Reset {resetUser.username}</h2>
            <p className="mt-2 text-sm text-zinc-500">This revokes every existing session. The password is never included in notification emails.</p>
            <input
              required
              autoFocus
              type="password"
              minLength={15}
              maxLength={128}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              placeholder="New strong password (15+)"
              autoComplete="new-password"
              className="mt-5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm outline-none focus:border-ted-red text-white"
            />
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setResetUser(null);
                  setResetPassword('');
                }}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-300"
              >
                Cancel
              </button>
              <button disabled={working === resetUser.id} className="rounded-lg bg-ted-red px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                Reset password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TOTP Settings Modal */}
      <TotpSettingsModal isOpen={isTotpModalOpen} onClose={() => setIsTotpModalOpen(false)} />
    </div>
  );
}
