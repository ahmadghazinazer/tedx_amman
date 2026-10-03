import { adminFetch } from '../utils/admin-fetch';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { FaCheckCircle, FaTimesCircle, FaQrcode } from 'react-icons/fa';
import { Navigate } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import { AlertTriangle, MapPin, TrendingUp, ChevronDown, ChevronUp } from 'lucide-react';
import { SEO } from '../components/SEO';

interface ScanResult {
  success: boolean;
  message?: string;
  error?: string;
  ticket?: any;
}

const Scanner: React.FC = () => {
  const { token, user, isAuthenticated } = useAdminAuth();
  const officerName = user?.username || 'AdminScanner';
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isContinuousMode, setIsContinuousMode] = useState(false);
  const [stats, setStats] = useState<any>({ totalValid: 0, totalScanned: 0, scanPercentage: 0, typeBreakdown: {}, recentScans: [], arrivalRate: 0 });
  const [manualTicketId, setManualTicketId] = useState('');
  const [showTypeBreakdown, setShowTypeBreakdown] = useState(false);
  const [showRecentScans, setShowRecentScans] = useState(false);
  const [scanHistory, setScanHistory] = useState<any[]>([]);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const playBeep = (type: 'success' | 'error') => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.onended = () => { void audioCtx.close(); };
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      if (type === 'success') {
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
        gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.3);
      } else {
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(300, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.5);
        gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.5);
      }
    } catch (e) {
      console.error("Audio API error", e);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;

    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const initScanner = () => {
      if (cancelled) return;
      const element = document.getElementById("reader");
      if (element && !scannerRef.current) {
        try {
          scannerRef.current = new Html5Qrcode("reader");
        } catch (e) {
          console.error("Scanner init error:", e);
        }
      } else if (!element) {
        retry = setTimeout(initScanner, 100);
      }
    };

    initScanner();

    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, [isAuthenticated]);

  const startScanner = async () => {
    if (!scannerRef.current) return;
    try {
      await scannerRef.current.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        onScanSuccess,
        onScanFailure
      );
      setIsScanning(true);
      setScanResult(null);
    } catch (err) {
      console.error("Error starting scanner", err);
      setScanResult({
        success: false,
        error: "Camera access denied. Please allow camera permissions in your browser settings to scan tickets."
      });
    }
  };

  const stopScanner = async () => {
    if (!scannerRef.current || !scannerRef.current.isScanning) return;
    try {
      await scannerRef.current.stop();
      setIsScanning(false);
    } catch (err) {
      console.error("Error stopping scanner", err);
    }
  };

  const fetchStats = useCallback(async () => {
    try {
      if (!token) return;
      const res = await adminFetch('/.netlify/functions/scanner-stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const raw = await res.text();
      const data = raw ? (() => { try { return JSON.parse(raw); } catch { return null; } })() : null;
      if (res.ok && data) setStats(data);
    } catch (e) {
      console.error(e);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchStats();
      const interval = setInterval(() => { if (!document.hidden) void fetchStats(); }, 15000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, fetchStats]);

  const onScanSuccess = async (decodedText: string) => {
    if (isProcessing) return;

    if (scannerRef.current && scannerRef.current.isScanning) {
      scannerRef.current.pause();
    }

    setIsProcessing(true);

    try {
      if (!token) {
        setScanResult({ success: false, error: 'Your admin session has expired. Please sign in again.' });
        playBeep('error');
        return;
      }
      const response = await adminFetch('/.netlify/functions/verify-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ ticketId: decodedText, scannedByName: officerName })
      });

      const raw = await response.text();
      let data: ScanResult;
      try {
        data = raw ? JSON.parse(raw) : { success: false, error: 'The scanner received an empty response.' };
      } catch {
        data = {
          success: false,
          error: response.status === 401 || response.status === 403
            ? 'Your admin session is not authorized to scan tickets. Please sign in again.'
            : 'The scanner service returned an unexpected response. Please try again.'
        };
      }

      if (!response.ok && (response.status === 401 || response.status === 403) && !data.ticket) {
        data.error = 'Your admin session is not authorized to scan tickets. Please sign in again.';
      }
      setScanResult(data);

      if (data.success) {
        playBeep('success');
        fetchStats();
        // Add to local scan history
        setScanHistory(prev => [{
          name: data.ticket?.full_name || 'Unknown',
          type: data.ticket?.ticket_type || '',
          gate: getGateAssignment(data.ticket?.ticket_type),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          success: true,
        }, ...prev].slice(0, 20));
      } else {
        playBeep('error');
        setScanHistory(prev => [{
          name: data.ticket?.full_name || data.error || 'Invalid',
          type: data.ticket?.ticket_type || '',
          gate: '',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          success: false,
        }, ...prev].slice(0, 20));
      }

      if (isContinuousMode) {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
          resetScanner();
        }, 2000);
      }
    } catch (error) {
      console.error("Verification failed:", error);
      setScanResult({ success: false, error: 'Network error communicating with server.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const onScanFailure = (_error: unknown) => {
    // html5-qrcode calls this frequently when no QR code is found, safe to ignore
  };

  const resetScanner = () => {
    setScanResult(null);
    if (scannerRef.current && scannerRef.current.isScanning) {
      scannerRef.current.resume();
    } else {
      startScanner();
    }
  };

  const getGateAssignment = (type: string | undefined): string => {
    const t = (type || '').toLowerCase();
    if (t.includes('networking') || t.includes('dinner') || t.includes('orchestra') || t.includes('vip')) return 'VIP Entrance';
    return 'Main Gate';
  };

  // Protect scanner page
  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  const typeBreakdown = stats.typeBreakdown || {};
  const typeKeys = Object.keys(typeBreakdown);

  return (
    <>
      <SEO title="Ticket Scanner - TEDxAmman Admin" description="TEDxAmman QR code ticket scanner for event entry verification." />
      <div className="min-h-screen bg-black text-white flex flex-col items-center pt-6 px-4 pb-8">
        <div className="w-full max-w-md">
          {/* Header */}
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-xl font-bold flex items-center gap-2">
              <FaQrcode className="text-red-600" />
              <span><span className="text-ted-red">TEDx</span><span className="text-white">Amman</span> <span className="text-zinc-300">Scanner</span></span>
            </h1>
            <label className="flex items-center cursor-pointer">
              <span className="mr-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider">Continuous</span>
              <div className="relative">
                <input type="checkbox" className="sr-only" checked={isContinuousMode} onChange={(e) => setIsContinuousMode(e.target.checked)} />
                <div className={`block w-10 h-6 rounded-full transition-colors ${isContinuousMode ? 'bg-ted-red' : 'bg-gray-600'}`}></div>
                <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${isContinuousMode ? 'transform translate-x-4' : ''}`}></div>
              </div>
            </label>
          </div>

          {/* Stats */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 mb-4 relative overflow-hidden">
            <div className="flex justify-between items-center mb-3">
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Checked In</span>
                <div className="text-2xl font-black text-white">
                  {stats.totalScanned} <span className="text-sm text-gray-500 font-normal">/ {stats.totalValid}</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Remaining</span>
                <div className="text-xl font-black text-ted-red">{stats.totalValid - stats.totalScanned}</div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden mb-2">
              <div
                className="h-full bg-gradient-to-r from-ted-red to-red-400 rounded-full transition-all duration-1000"
                style={{ width: `${stats.scanPercentage || 0}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-gray-500">
              <span>{stats.scanPercentage || 0}% checked in</span>
              <button
                onClick={() => setShowTypeBreakdown(!showTypeBreakdown)}
                className="text-blue-400 hover:text-blue-300 uppercase tracking-wider font-bold"
              >
                {showTypeBreakdown ? 'Hide' : 'By Type'}
              </button>
            </div>

            {/* Type Breakdown */}
            {showTypeBreakdown && typeKeys.length > 0 && (
              <div className="mt-3 pt-3 border-t border-zinc-800 space-y-2">
                {typeKeys.map(type => {
                  const data = typeBreakdown[type];
                  const pct = data.total > 0 ? Math.round((data.scanned / data.total) * 100) : 0;
                  return (
                    <div key={type}>
                      <div className="flex justify-between text-[10px] mb-0.5">
                        <span className="text-gray-400 truncate max-w-[60%]">{type}</span>
                        <span className="text-white font-bold">{data.scanned}/{data.total} ({pct}%)</span>
                      </div>
                      <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Scanner Container */}
          <div className={`relative overflow-hidden rounded-2xl bg-zinc-900 border-2 transition-colors ${scanResult ? (scanResult.success ? 'border-green-500' : 'border-red-500') : 'border-zinc-800'}`}>
            <div id="reader" className={`w-full min-h-[280px] ${scanResult ? 'hidden' : 'block'}`}></div>

            {/* Results Overlay */}
            {scanResult && (
              <div className="w-full min-h-[280px] flex flex-col items-center justify-center p-6 text-center">
                {scanResult.success ? (
                  <>
                    <FaCheckCircle className="text-green-500 text-6xl mb-3" />
                    <h2 className="text-2xl font-bold text-green-500 mb-1">VALID</h2>
                  </>
                ) : (
                  <>
                    <FaTimesCircle className="text-red-600 text-6xl mb-3" />
                    <h2 className="text-2xl font-bold text-red-600 mb-1">INVALID</h2>
                    <p className="text-sm text-red-200">{scanResult.error}</p>
                  </>
                )}

                {scanResult.ticket && (
                  <div className="bg-zinc-800/80 rounded-xl p-4 w-full mt-4 text-left border border-zinc-700">
                    <p className="text-lg font-bold text-white mb-0.5">{scanResult.ticket.full_name}</p>
                    <p className="text-red-400 font-bold text-xs mb-2 uppercase tracking-wider">{scanResult.ticket.ticket_type}</p>

                    {/* Payment status warning - only for UNPAID/FAILED, not WAIVED */}
                    {scanResult.ticket.payment_status &&
                      scanResult.ticket.payment_status !== 'PAID' &&
                      scanResult.ticket.payment_status !== 'WAIVED' && (
                        <div className="bg-yellow-900/30 border border-yellow-900/50 rounded-lg p-2 mb-3 flex items-center gap-2">
                          <AlertTriangle size={16} className="text-yellow-400 shrink-0" />
                          <span className="text-yellow-300 text-[11px] font-bold">⚠️ UNPAID TICKET - Payment status: {scanResult.ticket.payment_status}</span>
                        </div>
                      )}
                    {scanResult.ticket.payment_status === 'WAIVED' && (
                      <div className="bg-purple-900/20 border border-purple-900/40 rounded-lg p-2 mb-3 flex items-center gap-2">
                        <span className="text-purple-300 text-[11px] font-bold">🎁 Complimentary / Gifted Ticket</span>
                      </div>
                    )}

                    {/* Gate Assignment */}
                    <div className="bg-ted-red/10 border border-ted-red/30 rounded-lg p-3 mb-3 flex items-center gap-3">
                      <MapPin size={20} className="text-ted-red shrink-0" />
                      <div>
                        <p className="text-[9px] text-red-300 uppercase tracking-wider font-bold">Gate Assignment</p>
                        <p className="text-lg font-black text-white">{getGateAssignment(scanResult.ticket.ticket_type)}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-y-2 gap-x-2 text-[11px] border-t border-zinc-700/50 pt-2">
                      <div>
                        <span className="text-zinc-500 text-[9px] uppercase tracking-wider">Email</span>
                        <span className="text-white block truncate" title={scanResult.ticket.email}>{scanResult.ticket.email}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 text-[9px] uppercase tracking-wider">Phone</span>
                        <span className="text-white block">{scanResult.ticket.phone_number}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 text-[9px] uppercase tracking-wider">Age</span>
                        <span className="text-white block">{scanResult.ticket.age}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 text-[9px] uppercase tracking-wider">Gender</span>
                        <span className="text-white block">{scanResult.ticket.sex}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="mt-6 flex justify-center gap-3">
            {scanResult ? (
              <button
                onClick={resetScanner}
                className="w-full bg-white text-black font-bold py-3.5 px-8 rounded-xl hover:bg-gray-200 transition-colors text-base"
              >
                Scan Next Ticket
              </button>
            ) : (
              isScanning ? (
                <button
                  onClick={stopScanner}
                  className="w-full bg-zinc-800 text-white font-bold py-3.5 px-8 rounded-xl hover:bg-zinc-700 transition-colors"
                >
                  Stop Camera
                </button>
              ) : (
                <button
                  onClick={startScanner}
                  className="w-full bg-red-600 text-white font-bold py-3.5 px-8 rounded-xl hover:bg-red-700 transition-colors text-base"
                >
                  Start Scanner
                </button>
              )
            )}
          </div>

          {/* Manual Entry */}
          {!scanResult && (
            <div className="mt-6 bg-zinc-900 border border-zinc-800 rounded-xl p-4">
              <h3 className="text-[10px] font-bold text-gray-400 mb-2 uppercase tracking-wider">Manual Entry</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter Ticket ID (UUID)"
                  value={manualTicketId}
                  onChange={(e) => setManualTicketId(e.target.value)}
                  className="flex-1 bg-black border border-zinc-700 rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:border-ted-red"
                />
                <button
                  onClick={() => { if (manualTicketId) onScanSuccess(manualTicketId); setManualTicketId(''); }}
                  className="bg-zinc-800 text-white font-bold px-5 py-2 rounded-lg hover:bg-zinc-700 transition-colors text-sm"
                >
                  Verify
                </button>
              </div>
            </div>
          )}

          {isContinuousMode && scanResult && (
            <div className="mt-3 text-center text-gray-500 text-xs animate-pulse">
              Auto-resuming in 2 seconds...
            </div>
          )}

          {/* Arrival Velocity + Recent Scans */}
          <div className="mt-4 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <button
              onClick={() => setShowRecentScans(!showRecentScans)}
              className="w-full flex items-center justify-between p-4 hover:bg-zinc-800/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <TrendingUp size={14} className="text-emerald-400" />
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Arrival Rate</span>
                </div>
                <span className="text-lg font-black text-white">
                  {stats.arrivalRate || 0} <span className="text-xs text-gray-500 font-normal">/ min</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-gray-500">{scanHistory.length} scans this session</span>
                {showRecentScans ? <ChevronUp size={14} className="text-gray-500" /> : <ChevronDown size={14} className="text-gray-500" />}
              </div>
            </button>

            {showRecentScans && scanHistory.length > 0 && (
              <div className="border-t border-zinc-800 max-h-[300px] overflow-y-auto">
                {scanHistory.map((scan, i) => (
                  <div key={i} className={`flex items-center justify-between px-4 py-2.5 border-b border-zinc-800/50 text-xs ${scan.success ? '' : 'bg-red-950/10'}`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-2 h-2 rounded-full shrink-0 ${scan.success ? 'bg-emerald-500' : 'bg-red-500'}`} />
                      <span className="text-white font-medium truncate">{scan.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {scan.gate && <span className="text-[9px] text-ted-red font-bold uppercase">{scan.gate}</span>}
                      <span className="text-gray-500 font-mono text-[10px]">{scan.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {showRecentScans && scanHistory.length === 0 && (
              <div className="border-t border-zinc-800 p-6 text-center text-gray-600 text-xs">
                No scans yet this session
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );

};

export default Scanner;
