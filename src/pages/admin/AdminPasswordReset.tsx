import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export default function AdminPasswordReset() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'confirm' | 'complete'>('request');
  const [username, setUsername] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => setResendSeconds(current => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  const requestCode = async (event?: FormEvent) => {
    event?.preventDefault();
    if (resendSeconds > 0 || !username.trim()) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/.netlify/functions/admin-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request', username: username.trim() }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to request a recovery code.');
      setMessage(payload.message);
      setStep('confirm');
      setResendSeconds(60);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to request a recovery code.');
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/.netlify/functions/admin-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm', username: username.trim(), otp, newPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to reset the password.');
      setMessage(payload.message);
      setStep('complete');
      window.setTimeout(() => navigate('/admin/login', { replace: true }), 2500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset the password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#050505] text-white flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(230,43,30,0.14),_transparent_55%)]" />
      <div className="relative w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden">
        <div className="h-1 bg-ted-red" />
        <div className="p-7 sm:p-9">
          <Link to="/admin/login" className="inline-flex items-center gap-2 text-xs text-gray-500 hover:text-white transition-colors">
            <ArrowLeft size={14} /> Back to secure login
          </Link>

          <div className="text-center mt-7 mb-8">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red mb-4">
              {step === 'complete' ? <CheckCircle2 size={26} /> : <ShieldCheck size={26} />}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black">Super Admin Recovery</h1>
            <p className="text-sm text-gray-500 mt-2">Email recovery is available to Super Admins. For help with a team account, contact <a className="underline" href="mailto:communication@tedxamman.org">communication@tedxamman.org</a>.</p>
          </div>

          {message && <div role="status" className="mb-5 rounded-xl border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm text-green-300">{message}</div>}
          {error && <div role="alert" className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

          {step === 'request' && (
            <form onSubmit={requestCode} className="space-y-5">
              <div>
                <label htmlFor="reset-username" className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Admin username</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" size={18} />
                  <input id="reset-username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required className="w-full rounded-xl border border-zinc-800 bg-black py-3 pl-10 pr-4 text-white outline-none focus:border-ted-red" />
                </div>
              </div>
              <button disabled={loading} className="w-full rounded-xl bg-ted-red hover:bg-red-700 disabled:opacity-50 py-3 font-bold transition-colors">{loading ? 'Sending secure code…' : 'Send Recovery Code'}</button>
            </form>
          )}

          {step === 'confirm' && (
            <form onSubmit={resetPassword} className="space-y-5">
              <div>
                <label htmlFor="reset-otp" className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">8-digit recovery code</label>
                <div className="relative"><KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" size={18} /><input id="reset-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, ''))} required className="w-full rounded-xl border border-zinc-800 bg-black py-3 pl-10 pr-4 text-white tracking-[0.35em] font-mono outline-none focus:border-ted-red" /></div>
              </div>
              <div>
                <label htmlFor="reset-password" className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">New password</label>
                <div className="relative"><LockKeyhole className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" size={18} /><input id="reset-password" type="password" autoComplete="new-password" minLength={15} maxLength={128} value={newPassword} onChange={event => setNewPassword(event.target.value)} required className="w-full rounded-xl border border-zinc-800 bg-black py-3 pl-10 pr-4 text-white outline-none focus:border-ted-red" /></div>
                <p className="text-[11px] text-gray-600 mt-2">Use at least 15 characters. Avoid names, conference terms, and reused passwords.</p>
              </div>
              <div>
                <label htmlFor="reset-confirm" className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Confirm new password</label>
                <input id="reset-confirm" type="password" autoComplete="new-password" minLength={15} maxLength={128} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 text-white outline-none focus:border-ted-red" />
              </div>
              <button disabled={loading || otp.length !== 8} className="w-full rounded-xl bg-ted-red hover:bg-red-700 disabled:opacity-50 py-3 font-bold transition-colors">{loading ? 'Verifying and securing…' : 'Verify Code and Reset Password'}</button>
              <button type="button" disabled={loading || resendSeconds > 0} onClick={() => requestCode()} className="w-full text-xs text-gray-500 hover:text-white disabled:opacity-40 transition-colors">{resendSeconds > 0 ? `Request another code in ${resendSeconds}s` : 'Request another code'}</button>
            </form>
          )}

          {step === 'complete' && <div className="text-center text-sm text-gray-400">All previous admin sessions have been revoked. Redirecting to secure login…</div>}
        </div>
      </div>
    </main>
  );
}
