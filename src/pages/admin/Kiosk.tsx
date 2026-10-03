import { adminFetch } from '../../utils/admin-fetch';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Html5QrcodeScanner, Html5QrcodeScanType } from 'html5-qrcode';
import { XCircle, Camera, Printer, CheckCircle } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';

export default function Kiosk() {
  const { token, user } = useAdminAuth();
  const [scanResult, setScanResult] = useState<{
    success: boolean;
    ticket?: any;
    message: string;
  } | null>(null);
  const [sessionVerified, setSessionVerified] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [verificationAttempt, setVerificationAttempt] = useState(0);
  const [manualTicket, setManualTicket] = useState('');
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout>>();
  const busy = useRef(false);
  const mounted = useRef(true);
  const canUseKiosk = Boolean(token && ['Super Admin', 'Check-in Scanner'].includes(user?.role || ''));

  useEffect(() => {
    if (!canUseKiosk) return;
    const controller = new AbortController();
    setSessionVerified(false); setSessionError('');
    adminFetch('/.netlify/functions/admin-totp', {headers: {Authorization: `Bearer ${token}`}, signal: controller.signal})
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.totpEnabled !== true) throw new Error(data.error || 'Complete two-factor authentication in the scanner dashboard before using Kiosk Mode.');
        if (!controller.signal.aborted) setSessionVerified(true);
      }).catch(error => {if (!controller.signal.aborted) setSessionError(error instanceof Error ? error.message : 'Unable to verify kiosk access.');});
    return () => controller.abort();
  }, [canUseKiosk, token, verificationAttempt]);

  const scanTicket = useCallback(async (ticketId: string) => {
    if (busy.current || !sessionVerified || !canUseKiosk || !ticketId.trim()) return;
    busy.current = true; setScanning(true);
    try { scannerRef.current?.pause(true); } catch { /* Manual entry also works before the camera starts. */ }
    try {
      const response = await adminFetch('/.netlify/functions/verify-ticket', {
        method: 'POST', headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
        body: JSON.stringify({ticketId, scannedByName: `Kiosk: ${user?.username || 'Scanner'}`}),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.ticket) throw new Error(data.error || 'Invalid ticket');
      if (mounted.current) setScanResult({success:true,ticket:data.ticket,message:data.message || 'Check-in successful'});
    } catch (error) {
      if (mounted.current) setScanResult({success:false,message:error instanceof Error ? error.message : 'Scan failed'});
    } finally {
      if (mounted.current) {
        setScanning(false); setManualTicket('');
        resetTimer.current = setTimeout(() => {
          setScanResult(null); busy.current=false;
          try { scannerRef.current?.resume(); } catch { /* Camera may have been stopped by its operator. */ }
        }, 5000);
      }
    }
  }, [token, user?.username, sessionVerified, canUseKiosk]);

  useEffect(() => {
    mounted.current=true;
    if (!canUseKiosk || !sessionVerified) return;
    const scanner = new Html5QrcodeScanner('kiosk-reader', {
      fps:10,qrbox:{width:250,height:250},supportedScanTypes:[Html5QrcodeScanType.SCAN_TYPE_CAMERA],rememberLastUsedCamera:true,
    },false);
    scannerRef.current=scanner;
    scanner.render(ticketId => {void scanTicket(ticketId);},()=>{});
    return () => {
      mounted.current=false;
      if (resetTimer.current) clearTimeout(resetTimer.current);
      scannerRef.current=null;busy.current=false;
      void scanner.clear().catch(()=>{});
    };
  }, [canUseKiosk, sessionVerified, scanTicket]);

  if (!token) return <Navigate to="/admin/login" replace />;

  // If user doesn't have access
  if (user?.role !== 'Super Admin' && user?.role !== 'Check-in Scanner') {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-white p-8 text-center">
        <div>
          <XCircle size={64} className="text-red-500 mx-auto mb-4" />
          <h1 className="text-3xl font-black mb-2">Access Denied</h1>
          <p className="text-gray-400">You must be a Check-in Scanner to access Kiosk Mode.</p>
        </div>
      </div>
    );
  }

  if (!sessionVerified) return <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4 p-6"><p role="status">{sessionError || 'Verifying kiosk access…'}</p>{sessionError && <><button onClick={() => setVerificationAttempt(value => value + 1)} className="rounded-lg bg-ted-red px-4 py-2">Retry verification</button><Link to="/admin/scanner">Open scanner dashboard</Link></>}</div>;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col relative overflow-hidden">
      {/* Background Graphic */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-ted-red/20 via-black to-black pointer-events-none opacity-50" />

      {/* Header */}
      <header className="p-4 sm:p-8 relative z-10 flex flex-wrap gap-4 justify-between items-center">
        <h1 className="text-xl sm:text-3xl font-black text-white tracking-tighter">
          TEDx<span className="text-ted-red">Amman</span> <span className="font-light text-gray-500 ml-2">Self-Serve Kiosk</span>
        </h1>
        <div className="flex items-center gap-2 bg-zinc-900/50 px-4 py-2 rounded-full border border-zinc-800">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-sm font-bold text-gray-300">{scanning ? 'VERIFYING TICKET' : 'READY TO SCAN'}</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center relative z-10 p-8">

        {/* Scanner State */}
        <div className={`w-full max-w-2xl transition-all duration-500 ${scanResult ? 'scale-95 opacity-0 absolute pointer-events-none' : 'scale-100 opacity-100'}`}>
          <div className="text-center mb-8">
            <Camera size={48} className="text-ted-red mx-auto mb-4 animate-bounce" />
            <h2 className="text-4xl font-black mb-2">Welcome!</h2>
            <p className="text-xl text-gray-400">Please scan your ticket QR code below.</p>
          </div>
          <div className="bg-zinc-900 border-2 border-zinc-800 rounded-3xl overflow-hidden shadow-2xl relative">
            <div id="kiosk-reader" className="w-full bg-black min-h-[400px]"></div>
          </div>
          <form onSubmit={event => {event.preventDefault(); void scanTicket(manualTicket);}} className="mt-4 flex flex-wrap gap-2">
            <input disabled={scanning || !!scanResult} aria-label="Ticket ID or QR URL" value={manualTicket} onChange={event => setManualTicket(event.target.value)} placeholder="Enter ticket ID if the camera is unavailable" required className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm" />
            <button disabled={scanning || !!scanResult} className="rounded-lg bg-ted-red px-4 py-3 font-bold disabled:opacity-50">Check in</button>
          </form>
        </div>

        {/* Result State */}
        {scanResult && (
          <div className={`w-full max-w-2xl bg-zinc-900 border-4 ${scanResult.success ? 'border-green-500' : 'border-red-500'} rounded-3xl p-6 sm:p-12 text-center shadow-[0_0_50px_rgba(0,0,0,0.5)] transform transition-all duration-500 animate-in zoom-in`}>
            {scanResult.success ? (
              <>
                <CheckCircle size={80} className="text-green-500 mx-auto mb-6" />
                <h2 className="text-3xl sm:text-5xl font-black mb-4">Welcome, {String(scanResult.ticket.full_name || 'Guest').split(' ')[0]}!</h2>
                <p className="text-2xl text-gray-300 mb-8">You are successfully checked in.</p>
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-3 bg-zinc-800 px-6 py-3 rounded-xl border border-zinc-700">
                  <Printer size={24} className="text-blue-400" />
                  <span className="text-lg font-bold">Print badge</span>
                </button>
              </>
            ) : (
              <>
                <XCircle size={80} className="text-red-500 mx-auto mb-6" />
                <h2 className="text-3xl sm:text-5xl font-black mb-4">Scan Failed</h2>
                <p className="text-2xl text-gray-300">{scanResult.message}</p>
                <p className="mt-8 text-gray-500">Please see a staff member for assistance.</p>
              </>
            )}
          </div>
        )}

      </main>

      {scanResult?.success && <div id="kiosk-badge" className="hidden"><h1>TEDxAmman</h1><h2>{scanResult.ticket.full_name}</h2><p>{scanResult.ticket.ticket_type}</p><p>Checked in</p></div>}
      {/* Footer */}
      <footer className="p-8 text-center relative z-10">
        <p className="text-gray-600 font-mono text-sm">Need help? Look for a team member in a red shirt.</p>
      </footer>

      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #kiosk-badge, #kiosk-badge * { visibility: visible !important; }
          #kiosk-badge { display: block !important; position: absolute; left: 0; top: 0; width: 100%; padding: 20mm; text-align: center; color: #111; background: white; }
          #kiosk-badge h1 { color: #e62b1e; font-size: 24pt; }
          #kiosk-badge h2 { font-size: 28pt; margin: 10mm 0; }
        }
        /* Overrides for html5-qrcode UI */
        #kiosk-reader { border: none !important; }
        #kiosk-reader img[alt="Info icon"] { display: none !important; }
        #kiosk-reader__dashboard_section_csr span { color: white !important; font-family: 'Inter', sans-serif !important; }
        #kiosk-reader__dashboard_section_swaplink { color: #e62b1e !important; text-decoration: none !important; margin-top: 10px; display: inline-block; }
        #kiosk-reader button {
          background: #e62b1e !important;
          color: white !important;
          border: none !important;
          padding: 10px 20px !important;
          border-radius: 8px !important;
          font-weight: bold !important;
          cursor: pointer !important;
        }
      `}</style>
    </div>
  );
}
