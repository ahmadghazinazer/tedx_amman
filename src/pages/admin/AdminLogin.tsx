import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Lock, User, AlertCircle, ShieldAlert, Timer, ShieldCheck, ArrowLeft, KeyRound } from 'lucide-react';

export default function AdminLogin({ afterLogin = '/admin' }: { afterLogin?: '/admin' | '/admin/role-studio' }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Two-Factor Authentication (2FA) State ──
  const [requires2FA, setRequires2FA] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [isUsingBackupCode, setIsUsingBackupCode] = useState(false);
  const [backupCode, setBackupCode] = useState('');

  const { login, isAuthenticated, logoutNotice } = useAdminAuth();
  const navigate = useNavigate();

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  const startCooldown = (seconds: number) => {
    setRateLimited(true);
    setCooldownSeconds(seconds);

    if (cooldownRef.current) clearInterval(cooldownRef.current);

    cooldownRef.current = setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(cooldownRef.current!);
          cooldownRef.current = null;
          setRateLimited(false);
          setError('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (isAuthenticated) {
    return <Navigate to={afterLogin} replace />;
  }

  // Step 1: Submit Credentials
  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rateLimited) return;
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/.netlify/functions/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.status === 429) {
        const retryAfter = parseInt(response.headers.get('Retry-After') || '900', 10);
        startCooldown(retryAfter);
        setError(data.error || 'Too many failed attempts.');
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      // Check if user has 2FA enabled
      if (data.requires2FA && data.tempToken) {
        setRequires2FA(true);
        setTempToken(data.tempToken);
        setTotpCode('');
        setError('');
        return;
      }

      login(data.token, data.user);
      navigate(afterLogin);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Submit 6-digit TOTP / Backup Code
  const handleSubmit2FA = async (e?: React.FormEvent, overrideCode?: string) => {
    e?.preventDefault?.();
    const codeToVerify = overrideCode
      ? overrideCode.trim()
      : isUsingBackupCode
        ? backupCode.trim()
        : totpCode.trim();

    if (!codeToVerify) {
      setError(isUsingBackupCode ? 'Please enter your recovery backup code.' : 'Please enter your 6-digit authenticator code.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const response = await fetch('/.netlify/functions/admin-totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify-login',
          tempToken,
          code: codeToVerify,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Invalid 2FA verification code.');
      }

      login(data.token, data.user);
      navigate(afterLogin);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Auto-submit when 6 digits are typed
  const handleTotpChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
    setTotpCode(val);
    if (val.length === 6 && tempToken && !loading) {
      // Auto-verify on 6th digit passing the explicit 6-digit value directly
      setTimeout(() => {
        handleSubmit2FA(undefined, val);
      }, 50);
    }
  };

  return (
    <main className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-ted-red/10 via-[#0a0a0a] to-[#0a0a0a] pointer-events-none opacity-50" />

      <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-8 shadow-2xl relative z-10">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-white mb-2 tracking-tight">
            TEDx<span className="text-ted-red">Amman</span>
          </h1>
          <p className="text-xs text-gray-400 uppercase tracking-widest font-extrabold">2027 Admin Portal &middot; Security Shield</p>
        </div>

        {logoutNotice && <p role="status" className="mb-4 text-sm text-amber-300">{logoutNotice}</p>}
        {error && (
          <div role="alert" className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {rateLimited && (
          <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3 text-amber-400 text-sm">
            <Timer className="w-5 h-5 shrink-0 mt-0.5 animate-pulse" />
            <div>
              <p className="font-bold">Account Temporarily Locked</p>
              <p className="text-xs text-amber-400/80 mt-1">
                Too many failed login attempts. Retry available in: <strong className="font-mono text-white">{formatTime(cooldownSeconds)}</strong>
              </p>
            </div>
          </div>
        )}

        {/* ═══════════ STEP 2: TOTP 2FA VIEW ═══════════ */}
        {requires2FA ? (
          <form onSubmit={handleSubmit2FA} className="space-y-6">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-ted-red/10 border border-ted-red/20 mx-auto flex items-center justify-center text-ted-red mb-3">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-white">Two-Factor Authentication</h2>
              <p className="text-xs text-zinc-400">
                {isUsingBackupCode
                  ? 'Enter one of your emergency backup recovery codes (e.g. 8A3F-9K2L).'
                  : 'Enter the 6-digit code generated by your Authenticator app (Google Authenticator, Authy, FreeOTP).'}
              </p>
            </div>

            {!isUsingBackupCode ? (
              <div className="space-y-2">
                <input
                  type="text"
                  aria-label="Authenticator code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                  placeholder="123456"
                  value={totpCode}
                  onChange={handleTotpChange}
                  className="w-full px-4 py-3.5 bg-zinc-900 border border-zinc-700 focus:border-ted-red rounded-xl font-mono text-center text-2xl font-bold tracking-[0.35em] text-white outline-none"
                />
                <p className="text-[11px] text-zinc-500 text-center">Codes refresh every 30 seconds</p>
              </div>
            ) : (
              <div>
                <input
                  type="text"
                  autoFocus
                  aria-label="Backup recovery code"
                  autoComplete="off"
                  placeholder="XXXX-XXXX"
                  value={backupCode}
                  onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
                  className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 focus:border-ted-red rounded-xl font-mono text-center text-base font-bold tracking-widest text-white outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading || (isUsingBackupCode ? !backupCode.trim() : totpCode.length !== 6)}
              className="w-full py-3.5 px-4 bg-ted-red hover:bg-red-700 text-white font-bold rounded-xl transition duration-200 shadow-lg shadow-ted-red/20 disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              {isUsingBackupCode ? 'Verify Backup Code' : 'Verify & Log In'}
            </button>

            <div className="flex items-center justify-between text-xs pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={() => {
                  setRequires2FA(false);
                  setTotpCode('');
                  setBackupCode('');
                  setIsUsingBackupCode(false);
                }}
                className="text-zinc-400 hover:text-white flex items-center gap-1 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Password
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsUsingBackupCode(!isUsingBackupCode);
                  setError('');
                }}
                className="text-ted-red hover:underline font-semibold"
              >
                {isUsingBackupCode ? 'Use Authenticator App' : 'Use Backup Recovery Code'}
              </button>
            </div>
          </form>
        ) : (
          /* ═══════════ STEP 1: USERNAME & PASSWORD VIEW ═══════════ */
          <form onSubmit={handleSubmitCredentials} className="space-y-6">
            <div>
              <label htmlFor="admin-username" className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Admin Username
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-gray-500 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  id="admin-username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-3 pl-11 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition duration-200"
                  placeholder="admin username"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                Admin Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-gray-500 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  id="admin-password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-3 pl-11 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-ted-red transition duration-200"
                  placeholder="••••••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || rateLimited}
              className="w-full py-3.5 px-4 bg-ted-red hover:bg-red-700 text-white font-bold rounded-xl transition duration-200 shadow-lg shadow-ted-red/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                'Sign In to Dashboard'
              )}
            </button>
          </form>
        )}

        <div className="mt-8 pt-6 border-t border-zinc-900 text-center space-y-2">
          <Link
            to="/admin/reset-password"
            reloadDocument={afterLogin === '/admin/role-studio'}
            className="block text-xs text-ted-red/80 hover:text-ted-red font-semibold transition"
          >
            Super Admin password recovery
          </Link>
          <p className="text-xs text-gray-400">
            For help with a team account, email <a className="underline" href="mailto:communication@tedxamman.org">communication@tedxamman.org</a>.
          </p>
        </div>
      </div>
    </main>
  );
}
