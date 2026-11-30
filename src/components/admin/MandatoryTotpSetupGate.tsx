import { adminFetch } from '../../utils/admin-fetch';
import { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Copy,
  Check,
  Download,
  AlertTriangle,
  Loader2,
  Lock,
  LogOut,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';

interface MandatoryTotpSetupGateProps {
  onActivated: () => void;
}

export default function MandatoryTotpSetupGate({ onActivated }: MandatoryTotpSetupGateProps) {
  const { token, user, login, logout, updateUser } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [setupAttempt, setSetupAttempt] = useState(0);
  const [error, setError] = useState('');

  // Setup state
  const [secret, setSecret] = useState('');
  const [uri, setUri] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [verificationCode, setVerificationCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedBackupCodes, setCopiedBackupCodes] = useState(false);

  // Generate TOTP Secret & QR Code on mount
  useEffect(() => {
    const controller = new AbortController();
    const initSetup = async () => {
      setSecret('');
      setVerificationCode('');
      setLoading(true);
      setError('');
      try {
        const res = await adminFetch('/.netlify/functions/admin-totp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action: 'setup' }), signal:controller.signal,
        });
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (res.ok && data.secret && data.qrCode && Array.isArray(data.backupCodes) && data.backupCodes.length===8) {
          setSecret(data.secret);
          setUri(data.uri);
          setQrCode(data.qrCode);
          setBackupCodes(data.backupCodes);
        } else {
          setError(data.error || 'Failed to initialize 2FA setup details.');
        }
      } catch (err) {
        if (!controller.signal.aborted) setError('Network error during 2FA initialization.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void initSetup();
    return () => controller.abort();
  }, [token,setupAttempt]);

  const copySecret = () => {
    navigator.clipboard.writeText(secret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const copyBackupCodes = () => {
    navigator.clipboard.writeText(backupCodes.join('\n'));
    setCopiedBackupCodes(true);
    setTimeout(() => setCopiedBackupCodes(false), 2000);
  };

  const downloadBackupCodes = () => {
    const text = `TEDxAmman Administrator 2FA Backup Recovery Codes\nAccount: ${user?.username}\nGenerated: ${new Date().toLocaleString()}\n\nEach code can be used ONCE to log in if you lose access to your Authenticator app:\n\n${backupCodes.map((c, i) => `${i + 1}. ${c}`).join('\n')}\n\nKeep these codes in a safe place.`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tedxamman-2fa-backup-codes-${user?.username}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationCode || verificationCode.length !== 6) {
      setError('Please enter the 6-digit code from your Authenticator app.');
      return;
    }

    setWorking(true);
    setError('');
    try {
      const res = await adminFetch('/.netlify/functions/admin-totp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'activate',
          secret,
          code: verificationCode,
          backupCodes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (!data.token || !data.user) {
          setError('2FA was enabled, but the protected admin session could not be started. Please log in again.');
          logout();
          return;
        }
        login(data.token, data.user);
        if (updateUser) {
          updateUser({ totpEnabled: true });
        }
        onActivated();
      } else {
        if (res.status===409) setSecret('');
        setError(data.error || 'Verification failed. Please check the 6-digit code and try again.');
      }
    } catch (err) {
      setError('Network error during activation.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070709] text-white flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-ted-red/10 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(230,43,30,0.05),transparent_70%)] pointer-events-none" />

      <div className="w-full max-w-2xl bg-zinc-950/90 border border-zinc-800 rounded-3xl p-6 sm:p-10 shadow-[0_20px_80px_rgba(0,0,0,0.8)] backdrop-blur-xl relative z-10 space-y-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 pb-6 border-b border-zinc-800/80">
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="w-14 h-14 rounded-2xl bg-ted-red/15 border-2 border-ted-red/30 flex items-center justify-center text-ted-red shrink-0 shadow-lg shadow-ted-red/10">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-red-500/10 border border-red-500/20 text-ted-red text-[10px] font-extrabold uppercase tracking-wider mb-1">
                Mandatory Security Requirement
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white">Enable Two-Factor Authentication</h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Signed in as <strong className="text-white">{user?.username}</strong> ({user?.role})
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-400 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" /> Log out
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-ted-red/[0.06] border border-ted-red/20 text-xs text-zinc-300 leading-relaxed flex items-start gap-3">
          <Smartphone className="w-5 h-5 text-ted-red shrink-0 mt-0.5" />
          <div>
            <strong className="text-white">Why is this required?</strong> To protect TEDxAmman conference attendee registrations, financial invoices, and website controls, all administrative staff must activate <b>Authenticator App 2FA (Google Authenticator, Authy, or FreeOTP)</b> before continuing.
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center space-y-4">
            <Loader2 className="w-8 h-8 text-ted-red animate-spin" />
            <p className="text-xs text-zinc-400">Generating secure 2FA keys &amp; QR Code...</p>
          </div>
        ) : !secret ? (
          <button type="button" className="rounded-lg bg-ted-red px-4 py-2" onClick={() => setSetupAttempt(value => value+1)}>Retry authenticator setup</button>
        ) : (
          <form onSubmit={handleActivate} className="space-y-6">
            {/* Step 1: Scan QR Code */}
            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-ted-red text-white flex items-center justify-center text-[10px]">1</span>
                Scan with Google Authenticator / Authy
              </div>
              <p className="text-xs text-zinc-400">
                Open your authenticator app on your phone, tap <strong>Add Account</strong>, and scan the QR code:
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-6 pt-2">
                <div className="p-3 bg-white rounded-2xl shrink-0 shadow-2xl">
                  {qrCode && <img src={qrCode} alt="TOTP QR Code" className="w-36 h-36" />}
                </div>

                <div className="space-y-2 text-left w-full">
                  <span className="text-[11px] font-semibold text-zinc-400">Cannot scan? Enter manual secret key:</span>
                  <div className="flex items-center gap-2">
                    <code className="px-3 py-2.5 bg-black/70 border border-zinc-800 rounded-xl font-mono text-xs text-ted-red font-bold tracking-widest break-all select-all flex-1">
                      {secret}
                    </code>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="px-3 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedSecret ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Backup Codes */}
            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                  <span className="w-5 h-5 rounded-full bg-ted-red text-white flex items-center justify-center text-[10px]">2</span>
                  Save Emergency Recovery Codes
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={copyBackupCodes}
                    className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors"
                  >
                    {copiedBackupCodes ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedBackupCodes ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={downloadBackupCodes}
                    className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    Download .txt
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-zinc-400">
                Keep these 8 one-time emergency codes in a safe place. You can use them to log in if you lose your phone.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {backupCodes.map((code, idx) => (
                  <div key={idx} className="p-2 bg-black/60 border border-zinc-800/80 rounded-lg text-center font-mono text-xs text-zinc-300 select-all">
                    {code}
                  </div>
                ))}
              </div>
            </div>

            {/* Step 3: Verify Code */}
            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                <span className="w-5 h-5 rounded-full bg-ted-red text-white flex items-center justify-center text-[10px]">3</span>
                Enter 6-Digit Code from Your App
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full sm:w-56 px-4 py-3 bg-black/70 border border-zinc-700 focus:border-ted-red rounded-xl font-mono text-center text-2xl font-bold tracking-[0.35em] text-white outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={working || verificationCode.length !== 6}
                  className="w-full sm:w-auto px-8 py-3.5 bg-ted-red hover:bg-red-700 text-white text-sm font-bold rounded-xl transition duration-200 shadow-xl shadow-ted-red/25 disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {working ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  Verify &amp; Enter Dashboard
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
