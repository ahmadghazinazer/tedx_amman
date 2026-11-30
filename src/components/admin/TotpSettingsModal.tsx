import { adminFetch } from '../../utils/admin-fetch';
import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  QrCode,
  Copy,
  Check,
  Download,
  AlertTriangle,
  X,
  Loader2,
  Lock,
  Unlock,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';

interface TotpSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function TotpSettingsModal({ isOpen, onClose }: TotpSettingsModalProps) {
  const { token, login, logout } = useAdminAuth();
  const [step, setStep] = useState<'loading' | 'status' | 'setup' | 'disable'>('loading');
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [totpVerifiedAt, setTotpVerifiedAt] = useState<string | null>(null);
  const [remainingBackupCodes, setRemainingBackupCodes] = useState(0);

  // Setup state
  const [secret, setSecret] = useState('');
  const [uri, setUri] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [verificationCode, setVerificationCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedBackupCodes, setCopiedBackupCodes] = useState(false);

  // Disable state
  const [disablePassword, setDisablePassword] = useState('');

  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch current status
  const fetchStatus = async () => {
    setStep('loading');
    setError('');
    try {
      const res = await adminFetch('/.netlify/functions/admin-totp', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setTotpEnabled(data.totpEnabled);
        setTotpVerifiedAt(data.totpVerifiedAt);
        setRemainingBackupCodes(data.remainingBackupCodes);
        setStep('status');
      } else {
        setError(data.error || 'Failed to load 2FA status');
        setStep('status');
      }
    } catch (err) {
      setError('Could not connect to 2FA service');
      setStep('status');
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  // Start Setup
  const handleStartSetup = async () => {
    setWorking(true);
    setError('');
    try {
      const res = await adminFetch('/.netlify/functions/admin-totp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'setup' }),
      });
      const data = await res.json();
      if (res.ok) {
        setSecret(data.secret);
        setUri(data.uri);
        setQrCode(data.qrCode);
        setBackupCodes(data.backupCodes);
        setStep('setup');
      } else {
        setError(data.error || 'Failed to generate 2FA setup details');
      }
    } catch (err) {
      setError('Network error during 2FA setup');
    } finally {
      setWorking(false);
    }
  };

  // Confirm Activation
  const handleConfirmActivation = async (e: React.FormEvent) => {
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
        if (!data.token || !data.user) { logout(); return; }
        login(data.token,data.user);
        setSuccess('Two-Factor Authentication is now active!');
        setTotpEnabled(true);
        setRemainingBackupCodes(backupCodes.length);
        setStep('status');
      } else {
        setError(data.error || 'Verification failed. Please check the code and try again.');
      }
    } catch (err) {
      setError('Network error during activation');
    } finally {
      setWorking(false);
    }
  };

  // Disable 2FA
  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePassword) {
      setError('Please enter your admin password to confirm.');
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
          action: 'disable',
          password: disablePassword,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess('Two-Factor Authentication has been disabled.');
        setTotpEnabled(false);
        setDisablePassword('');
        setStep('status');
        onClose();
        logout();
      } else {
        setError(data.error || 'Failed to disable 2FA');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setWorking(false);
    }
  };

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
    const text = `TEDxAmman Administrator 2FA Backup Recovery Codes\nGenerated: ${new Date().toLocaleString()}\n\nEach code can be used ONCE to log in if you lose access to your Authenticator app:\n\n${backupCodes.map((c, i) => `${i + 1}. ${c}`).join('\n')}\n\nKeep these codes in a safe place.`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tedxamman-2fa-backup-codes.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-800/80 bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Two-Factor Authentication (TOTP)</h3>
              <p className="text-xs text-zinc-400">Protect your Super Admin account with Google Authenticator / Authy</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-zinc-800/60 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-start gap-2.5">
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {/* ── Status View ── */}
          {step === 'status' && (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">Security Status:</span>
                    {totpEnabled ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Enabled & Active
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Disabled
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">
                    {totpEnabled
                      ? `Active since ${totpVerifiedAt ? new Date(totpVerifiedAt).toLocaleDateString() : 'recently'}. Remaining emergency recovery codes: ${remainingBackupCodes}.`
                      : 'Add an extra layer of security. You will be required to enter a 6-digit code from Google Authenticator, Authy, or FreeOTP when logging in.'}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">How it works</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
                    <div className="text-ted-red text-xs font-bold mb-1">1. Zero Cost & Offline</div>
                    <p className="text-[11px] text-zinc-400">Works 100% offline via RFC 6238 time-based HMAC math. Zero SMS fees or third-party dependencies.</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
                    <div className="text-ted-red text-xs font-bold mb-1">2. Universal Apps</div>
                    <p className="text-[11px] text-zinc-400">Compatible with Google Authenticator, Microsoft Authenticator, Authy, and FreeOTP.</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-800/80">
                    <div className="text-ted-red text-xs font-bold mb-1">3. Backup Codes</div>
                    <p className="text-[11px] text-zinc-400">Includes 8 emergency recovery codes in case you replace or lose access to your phone.</p>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                {totpEnabled ? (
                  <button
                    onClick={() => {
                      setStep('disable');
                      setError('');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-bold transition-colors flex items-center gap-2"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    Disable 2FA
                  </button>
                ) : (
                  <button
                    onClick={handleStartSetup}
                    disabled={working}
                    className="px-6 py-2.5 rounded-xl bg-ted-red hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center gap-2 shadow-lg shadow-ted-red/20 disabled:opacity-50"
                  >
                    {working ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                    Set Up Two-Factor Authentication
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── Setup Wizard View ── */}
          {step === 'setup' && (
            <form onSubmit={handleConfirmActivation} className="space-y-6">
              {/* Step 1: QR Code Scan */}
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                  <span className="w-5 h-5 rounded-full bg-ted-red text-white flex items-center justify-center text-[10px]">1</span>
                  Scan QR Code with Authenticator App
                </div>
                <p className="text-xs text-zinc-400">
                  Open Google Authenticator, Authy, or your password manager and scan the QR code below:
                </p>
                <div className="flex flex-col sm:flex-row items-center gap-6 pt-2">
                  <div className="p-3 bg-white rounded-2xl shrink-0 shadow-xl">
                    <img src={qrCode} alt="TOTP QR Code" className="w-36 h-36" />
                  </div>
                  <div className="space-y-2 text-left w-full">
                    <span className="text-[11px] font-semibold text-zinc-400">Cannot scan? Enter this key manually:</span>
                    <div className="flex items-center gap-2">
                      <code className="px-3 py-2 bg-black/60 border border-zinc-800 rounded-xl font-mono text-xs text-ted-red font-bold tracking-widest break-all select-all flex-1">
                        {secret}
                      </code>
                      <button
                        type="button"
                        onClick={copySecret}
                        className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                      >
                        {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedSecret ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Emergency Recovery Codes */}
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                    <span className="w-5 h-5 rounded-full bg-ted-red text-white flex items-center justify-center text-[10px]">2</span>
                    Save Emergency Backup Codes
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
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  If you ever lose access to your authenticator device, each of these one-time codes can be used to log in.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {backupCodes.map((code, idx) => (
                    <div key={idx} className="p-2 bg-black/60 border border-zinc-800/80 rounded-lg text-center font-mono text-xs text-zinc-300 select-all">
                      {code}
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 3: Enter 6-Digit Code to Activate */}
              <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                  <span className="w-5 h-5 rounded-full bg-ted-red text-white flex items-center justify-center text-[10px]">3</span>
                  Enter the 6-digit code shown in your app
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                    className="w-48 px-4 py-3 bg-black/60 border border-zinc-700 focus:border-ted-red rounded-xl font-mono text-center text-xl font-bold tracking-[0.3em] text-white outline-none"
                    autoFocus
                  />
                  <span className="text-xs text-zinc-400">Enter the current 6-digit code to verify setup</span>
                </div>
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep('status')}
                  className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={working || verificationCode.length !== 6}
                  className="px-6 py-2.5 rounded-xl bg-ted-red hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center gap-2 shadow-lg shadow-ted-red/20 disabled:opacity-40"
                >
                  {working ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  Verify & Activate 2FA
                </button>
              </div>
            </form>
          )}

          {/* ── Disable View ── */}
          {step === 'disable' && (
            <form onSubmit={handleDisable2FA} className="space-y-5">
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                Disabling Two-Factor Authentication lowers your account security. Please enter your administrator password to confirm.
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                  Admin Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="Enter current password"
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 focus:border-red-500 rounded-xl text-sm text-white outline-none"
                  autoFocus
                />
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setStep('status')}
                  className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={working || !disablePassword}
                  className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center gap-2 disabled:opacity-40"
                >
                  {working ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}
                  Confirm Disable 2FA
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
