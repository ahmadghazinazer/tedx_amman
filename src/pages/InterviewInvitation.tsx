import InvitationSupport from '../components/InvitationSupport';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

import heroVenue from '../assets/hero_venue.jpg?optimized';

/* ─── CSS Keyframes ─── */
const INLINE_STYLES = `
  @keyframes iv-float {
    0% { transform: translateY(100vh) scale(0); opacity: 0; }
    10% { opacity: 0.5; transform: scale(1); }
    90% { opacity: 0.2; }
    100% { transform: translateY(-20vh) translateX(30px) scale(0.5); opacity: 0; }
  }
  @keyframes iv-shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-12px); }
    40% { transform: translateX(12px); }
    60% { transform: translateX(-8px); }
    80% { transform: translateX(8px); }
  }
  @keyframes iv-confetti {
    0% { transform: translateY(0) rotate(0deg); opacity: 1; }
    100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
  }
  @keyframes iv-scan-line {
    0% { top: -2px; }
    100% { top: calc(100% + 2px); }
  }
  @keyframes iv-pulse-ring {
    0% { transform: scale(1); opacity: 0.6; }
    100% { transform: scale(1.6); opacity: 0; }
  }
  .iv-shake { animation: iv-shake 0.5s ease-in-out; }
`;

type Phase = 'token' | 'reveal' | 'slots' | 'success';

interface InterviewSlot {
  id: string;
  datetime: string;
  duration_minutes: number;
  label?: string | null;
  status: string;
}

interface BookingResult {
  slotDateLabel: string;
  slotTimeLabel: string;
  durationMinutes: number;
  meetLink: string;
  candidateEmailSent?: boolean;
}

export default function InterviewInvitation() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);

  /* ── State ── */
  const [phase, setPhase] = useState<Phase>('token');
  const [accessCode, setAccessCode] = useState('');
  const [shake, setShake] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [namedInvitee, setNamedInvitee] = useState<{ firstName: string; lastName: string } | null>(null);

  /* ── Slots state ── */
  const [slots, setSlots] = useState<InterviewSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsFailed, setSlotsFailed] = useState(false);
  const slotRequest = useRef<AbortController | null>(null);
  useEffect(() => () => {
    slotRequest.current?.abort();
    slotRequest.current = null;
  }, []);
  const [selectedSlotId, setSelectedSlotId] = useState('');

  /* ── Form state ── */
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [formStatus, setFormStatus] = useState<'idle' | 'submitting' | 'error'>('idle');
  const [formError, setFormError] = useState('');

  /* ── Success state ── */
  const [booking, setBooking] = useState<BookingResult | null>(null);

  const formRef = useRef<HTMLDivElement>(null);
  const bookingAbortRef = useRef<AbortController | null>(null);

  /* Reset formStatus to idle when the user edits any input after an error */
  const clearFormError = () => {
    if (formStatus === 'error') {
      setFormStatus('idle');
      setFormError('');
    }
  };

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'auto' }); }, [phase]);

  /* Pre-fill invitation code from URL query (?code=... or ?token=...) */
  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const codeFromUrl = searchParams.get('code') || searchParams.get('token');
      if (codeFromUrl) {
        const cleaned = codeFromUrl.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
        if (cleaned) {
          setAccessCode(cleaned);
        }
      }
    } catch {
      // ignore url parse error
    }
  }, []);

  /* ── Particles ── */
  const effectsAreLimited = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(max-width: 640px), (prefers-reduced-motion: reduce)').matches;
  }, []);

  const particles = useMemo(() => Array.from({ length: effectsAreLimited ? 8 : 18 }, (_, i) => ({
    id: i, x: Math.random() * 100, size: 2 + Math.random() * 4,
    delay: Math.random() * 8, duration: 8 + Math.random() * 12, opacity: 0.2 + Math.random() * 0.4,
  })), [effectsAreLimited]);

  const confetti = useMemo(() => Array.from({ length: effectsAreLimited ? 20 : 60 }, (_, i) => ({
    id: i, x: Math.random() * 100, delay: Math.random() * 2,
    duration: 2.5 + Math.random() * 3,
    color: ['#e62b1e', '#ff6b6b', '#ffffff', '#ffd700', '#ff4757', '#ff3838'][Math.floor(Math.random() * 6)],
    size: 6 + Math.random() * 10, rotation: Math.random() * 360,
  })), [effectsAreLimited]);

  /* ── Fetch available slots ── */
  const fetchSlots = async () => {
    slotRequest.current?.abort();
    const controller = new AbortController();
    slotRequest.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setSlotsLoading(true);
    setSlotsFailed(false);
    try {
      const res = await fetch('/.netlify/functions/interview-slots', { signal: controller.signal, cache: 'no-store' });
      if (!res.ok) throw new Error('Slots unavailable');
      const data = await res.json();
      if (!Array.isArray(data.slots) || !data.slots.every((slot: InterviewSlot) =>
        slot && typeof slot.id === 'string' && typeof slot.status === 'string' &&
        Number.isFinite(Date.parse(slot.datetime)) && Number.isFinite(slot.duration_minutes))) throw new Error('Invalid slots');
      if (slotRequest.current !== controller) return;
      const available = (data.slots as InterviewSlot[]).filter(slot => slot.status === 'available' && Date.parse(slot.datetime) > Date.now());
      setSlots(available);
      setSelectedSlotId(previous => available.some(slot => slot.id === previous) ? previous : '');
    } catch {
      if (slotRequest.current !== controller) return;
      setSlots([]);
      setSelectedSlotId('');
      setSlotsFailed(true);
    } finally {
      window.clearTimeout(timeout);
      if (slotRequest.current === controller) setSlotsLoading(false);
    }
  };

  /* ── Token verify ── */
  const verifyToken = async () => {
    if (accessCode.replace(/-/g, '').length < 8) {
      setTokenError('Enter the complete invitation code shared with you.');
      setShake(true); setTimeout(() => setShake(false), 500); return;
    }
    setIsVerifying(true);
    try {
      const res = await fetch('/.netlify/functions/invitation-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: accessCode, invitationType: 'interview' }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.accessToken) throw new Error(payload.error || 'This invitation code is not available.');
      setAccessToken(payload.accessToken);
      const nameParts = String(payload.invitation?.inviteeName || '').trim().split(/\s+/).filter(Boolean);
      if (nameParts.length) {
        setNamedInvitee({ firstName: nameParts[0], lastName: nameParts.slice(1).join(' ') });
        setFirstName(nameParts[0]);
        setLastName(nameParts.slice(1).join(' '));
      }
      if (payload.invitation?.inviteeEmail) setEmail(payload.invitation.inviteeEmail);
      setPhase('reveal');
    } catch (error) {
      setTokenError(error instanceof Error ? error.message : 'Unable to verify this invitation code.');
      setShake(true); setTimeout(() => setShake(false), 500);
    } finally {
      setIsVerifying(false);
    }
  };

  const proceedToSlots = () => {
    setPhase('slots');
    fetchSlots();
  };

  /* ── Booking submit ── */
  const handleBooking = async () => {
    if (!selectedSlotId) { setFormError('Please select an interview time slot.'); return; }
    if (!firstName.trim()) { setFormError('First name is required.'); return; }
    if (!lastName.trim()) { setFormError('Last name is required.'); return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setFormError('A valid email address is required.'); return; }
    if (!/^\+?[\d\s\-().]{6,30}$/.test(phone.trim())) { setFormError('A valid phone number is required.'); return; }
    if (!termsAccepted) { setFormError('Please accept the terms to continue.'); return; }
    setFormError('');
    setFormStatus('submitting');

    // Cancel any previous in-flight request
    bookingAbortRef.current?.abort();
    const controller = new AbortController();
    bookingAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 25_000);

    try {
      const res = await fetch('/.netlify/functions/interview-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitationAccessToken: accessToken, slotId: selectedSlotId, firstName, lastName, email, phone, notes }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Booking failed.');
      setBooking({ slotDateLabel: data.slotDateLabel, slotTimeLabel: data.slotTimeLabel, durationMinutes: data.durationMinutes, meetLink: data.meetLink, candidateEmailSent: data.candidateEmailSent });
      setPhase('success');
    } catch (error) {
      clearTimeout(timeoutId);
      const isTimeout = error instanceof Error && (error.name === 'AbortError' || error.message.includes('aborted'));
      setFormError(
        isTimeout
          ? 'The request is taking longer than expected. Your slot may still be reserved — check your email. If not, please try again.'
          : (error instanceof Error ? error.message : 'Unable to complete booking. Please try again.')
      );
      setFormStatus('error');
    }
  };

  /* ── Slot grouping by date ── */
  const slotsByDate = useMemo(() => {
    const groups = new Map<string, InterviewSlot[]>();
    for (const slot of slots) {
      const dateKey = new Date(slot.datetime).toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Amman',
      });
      if (!groups.has(dateKey)) groups.set(dateKey, []);
      groups.get(dateKey)!.push(slot);
    }
    return groups;
  }, [slots]);

  const inputClass = 'w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]';

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <Helmet>
        <title>{`Interview Invitation | TEDxAmman ${conferenceYear}`}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="description" content="Private TEDxAmman interview invitation — Phase 2 selection." />
      </Helmet>
      <style>{INLINE_STYLES}</style>

      <AnimatePresence mode="wait">

        {/* ══════════════════ PHASE 1: TOKEN ══════════════════ */}
        {phase === 'token' && (
          <motion.div key="iv-token" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.6 }}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-x-hidden overflow-y-auto py-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
            {/* BG */}
            <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
              <img src={heroVenue} alt="TEDxAmman" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-b from-black/92 via-black/87 to-black/96" />
            </div>
            {/* Particles */}
            {particles.map(p => (
              <div key={p.id} aria-hidden="true" className="absolute rounded-full bg-ted-red pointer-events-none"
                style={{ left: `${p.x}%`, width: p.size, height: p.size, opacity: 0, animation: `iv-float ${p.duration}s ${p.delay}s infinite ease-out` }} />
            ))}
            {/* Content */}
            <div className="relative z-10 flex flex-col items-center px-4 sm:px-6 max-w-lg w-full">
              <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }} className="mb-5 sm:mb-8 text-center">
                <div className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight mb-1">
                  <span className="text-ted-red">TEDx</span><span className="text-white">Amman</span>
                </div>
                <div className="text-[10px] md:text-xs tracking-[0.3em] uppercase text-gray-500 font-medium">x = independently organized TED event</div>
              </motion.div>

              <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4, duration: 0.5 }}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full bg-white/5 backdrop-blur-md border border-white/10 mb-7 sm:mb-10 text-center">

                <span className="text-xs md:text-sm font-semibold tracking-wider uppercase text-gray-300">Interview Invitation · Phase 2</span>
              </motion.div>

              <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.6 }}
                className="text-2xl md:text-3xl font-bold text-center mb-3 text-white">
                Enter Your Invitation Code
              </motion.h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.6 }}
                className="text-gray-400 text-center text-sm md:text-base mb-7 sm:mb-10 max-w-sm">
                Enter the secure code from your Phase 2 invitation email to access the interview scheduler.
              </motion.p>

              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.6 }}
                className={`w-full max-w-md mb-4 ${shake ? 'iv-shake' : ''}`}>
                <div className="relative group">
                  <input type="text" inputMode="text" maxLength={14}
                    value={accessCode}
                    onChange={e => { setAccessCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14)); setTokenError(''); }}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); verifyToken(); } }}
                    className="w-full h-16 md:h-[4.5rem] px-3 sm:px-5 text-center text-lg sm:text-xl md:text-2xl font-bold tracking-[0.11em] sm:tracking-[0.18em] bg-white/5 backdrop-blur-sm border-2 border-white/10 rounded-xl text-white outline-none transition-all duration-300 focus:border-ted-red/70 focus:bg-white/10 focus:shadow-[0_0_30px_rgba(230,43,30,0.15)] placeholder:text-gray-700"
                    placeholder="XXXX-XXXX-XXXX"
                    autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false}
                    id="interview-access-code" aria-label="Interview invitation code" />
                  <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none opacity-0 group-focus-within:opacity-100 transition-opacity">
                    <div className="absolute left-1 right-1 h-px bg-gradient-to-r from-transparent via-ted-red/60 to-transparent" style={{ animation: 'iv-scan-line 2s linear infinite' }} />
                  </div>
                </div>
              </motion.div>

              <AnimatePresence>
                {tokenError && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                    className="mb-6 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center max-w-sm">
                    {tokenError}
                    <InvitationSupport />
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 0.6 }}
                onClick={verifyToken} disabled={isVerifying}
                className="mt-2 px-10 py-4 bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-red-800 text-white font-bold text-base rounded-xl transition-all duration-300 shadow-[0_8px_30px_rgba(230,43,30,0.3)] hover:shadow-[0_12px_40px_rgba(230,43,30,0.45)] hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed"
                id="iv-verify-btn">
                {isVerifying ? 'Verifying Securely...' : 'Verify Invitation'}
              </motion.button>

              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 0.6 }}
                className="mt-8 sm:mt-12 text-gray-600 text-xs text-center">
                This is a private Phase 2 interview scheduling page.<br />If you received a code, it was personally assigned to you.
              </motion.p>
            </div>
          </motion.div>
        )}

        {/* ══════════════════ PHASE 2: REVEAL ══════════════════ */}
        {phase === 'reveal' && (
          <motion.div key="iv-reveal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}
            className="min-h-[100svh] flex flex-col items-center justify-center relative overflow-hidden px-4 sm:px-6 py-10">
            {/* Decorations must never intercept the scheduler button after its animation finishes. */}
            <div aria-hidden="true" className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_50%_40%,rgba(230,43,30,0.1),transparent_60%)]" />
            <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.2, duration: 1.2, ease: 'easeInOut' }}
              aria-hidden="true" className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vw] max-w-2xl h-[1px] pointer-events-none bg-gradient-to-r from-transparent via-ted-red/60 to-transparent" />

            {namedInvitee && (
              <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.8 }}
                className="text-lg md:text-2xl tracking-wide text-gray-300 font-light mb-2">
                Welcome, <span className="text-white font-semibold">{namedInvitee.firstName} {namedInvitee.lastName}</span>
              </motion.p>
            )}

            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: namedInvitee ? 0.7 : 0.5, duration: 0.8 }}
                className="text-xs sm:text-sm md:text-base tracking-[0.2em] sm:tracking-[0.4em] uppercase text-gray-400 font-medium mb-4 text-center">
              Phase 2 · Selected
            </motion.p>

            <motion.h1 initial={{ opacity: 0, scale: 0.7, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: namedInvitee ? 1.2 : 1.0, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-black text-center mb-6 leading-tight">
              <span className="text-ted-red drop-shadow-[0_0_60px_rgba(230,43,30,0.4)]">You Have Been<br />Selected</span>
            </motion.h1>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: namedInvitee ? 2.0 : 1.8, duration: 0.7 }}
              className="text-center mb-6">
              <p className="text-lg md:text-xl text-gray-300 font-light mb-2">For a private interview with</p>
                <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold tracking-tight">
                <span className="text-white">TEDx</span><span className="text-ted-red">Amman</span>
                <span className="text-white ml-3">Vision {conferenceYear}</span>
              </h2>
            </motion.div>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.5, duration: 0.8 }}
              className="flex flex-col items-center gap-4 mt-2 w-full">
              <div className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm text-center">
                <span className="text-xs md:text-sm text-gray-400 font-medium tracking-wider uppercase">The Largest TEDx Event in the MENA Region</span>
              </div>
              <button onClick={proceedToSlots}
                className="mt-4 w-full sm:w-auto px-6 sm:px-10 py-4 bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-red-800 text-white font-bold text-base rounded-xl transition-all duration-300 shadow-[0_8px_30px_rgba(230,43,30,0.35)] hover:shadow-[0_12px_40px_rgba(230,43,30,0.5)] hover:-translate-y-0.5 active:translate-y-0"
                id="iv-proceed-btn">
                Schedule My Interview →
              </button>
            </motion.div>
          </motion.div>
        )}

        {/* ══════════════════ PHASE 3: SLOT PICKER ══════════════════ */}
        {phase === 'slots' && (
          <motion.div key="iv-slots" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}
            className="min-h-[100svh] py-10 sm:py-16 px-3 sm:px-4">
            <div className="max-w-2xl mx-auto">
              {/* Header */}
              <div className="text-center mb-9 sm:mb-12">
                <div className="text-3xl sm:text-4xl font-black tracking-tight mb-2">
                  <span className="text-ted-red">TEDx</span><span className="text-white">Amman</span>
                </div>
                <div className="inline-flex items-center gap-2 mb-6">

                  <span className="text-xs font-semibold tracking-wider uppercase text-gray-400">Schedule Your Interview</span>
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-white mb-3">Choose Your Interview Time</h1>
                <p className="text-gray-400 text-sm md:text-base max-w-md mx-auto">
                  Choose an interview time below. Times are shown in Amman time.
                </p>
              </div>

              {/* Slot Picker */}
              <div className="mb-10">
                {slotsLoading ? (
                  <div className="flex items-center justify-center py-16 gap-3 text-gray-500">
                    <div className="w-6 h-6 border-2 border-gray-700 border-t-ted-red rounded-full animate-spin" />
                    <span className="text-sm">Loading available slots...</span>
                  </div>
                ) : slotsFailed ? (
                  <div role="alert" className="text-center py-10 px-6 rounded-2xl border border-white/15">
                    <h3 className="font-medium">We couldn’t load the interview times.</h3>
                    <p className="mt-2 text-sm text-gray-300">Your invitation is still open. Try loading the calendar again.</p>
                    <button type="button" onClick={() => void fetchSlots()} className="mt-4 rounded-lg bg-white px-4 py-2 text-black font-semibold">Try again</button>
                    <InvitationSupport />
                  </div>
                ) : slots.length === 0 ? (
                  <div className="text-center py-16 px-6 rounded-2xl border border-white/8 bg-white/[0.02]">
                    <div className="text-4xl mb-4">📅</div>
                    <p className="text-gray-400 font-medium mb-2">No slots currently available</p>
                    <p className="text-gray-600 text-sm">All current interview times are booked or have passed.</p>
                    <button type="button" onClick={() => void fetchSlots()} className="mt-4 underline text-white">Check again</button>
                    <InvitationSupport />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {Array.from(slotsByDate.entries()).map(([date, daySlots]) => (
                      <div key={date}>
                        <div className="flex items-center gap-3 mb-3">
                          <div className="h-px flex-1 bg-white/8" />
                          <span className="text-xs font-bold tracking-widest uppercase text-gray-500 px-2">{date}</span>
                          <div className="h-px flex-1 bg-white/8" />
                        </div>
                        <div className="space-y-2">
                          {daySlots.map(slot => {
                            const start = new Date(slot.datetime);
                            const end = new Date(start.getTime() + slot.duration_minutes * 60 * 1000);
                            const startLabel = start.toLocaleTimeString('en-US', {
                              hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Amman',
                            });
                            const endLabel = end.toLocaleTimeString('en-US', {
                              hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Amman',
                            });
                            const rangeLabel = `${startLabel} – ${endLabel}`;
                            const isSelected = selectedSlotId === slot.id;
                            return (
                              <button key={slot.id} onClick={() => { setSelectedSlotId(slot.id); setFormError(''); clearFormError(); }}
                                className={`w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 rounded-xl border transition-all duration-200 text-left group ${isSelected
                                  ? 'border-ted-red bg-ted-red/10 shadow-[0_0_20px_rgba(230,43,30,0.2)]'
                                  : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'}`}
                                id={`iv-slot-${slot.id}`}>
                                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? 'border-ted-red bg-ted-red' : 'border-gray-600 group-hover:border-gray-400'}`}>
                                    {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                                  </div>
                                  <div className="min-w-0">
                                    <div className={`font-bold text-sm sm:text-base transition-colors ${isSelected ? 'text-white' : 'text-gray-200'}`}>
                                      {rangeLabel}
                                    </div>
                                    <div className="text-xs text-gray-500 mt-0.5 break-words">
                                      {slot.duration_minutes} minutes · Amman Time (UTC+3){slot.label ? ` · ${slot.label}` : ''}
                                    </div>
                                  </div>
                                </div>
                                {isSelected && (
                                  <span className="hidden sm:inline-flex text-xs font-bold text-ted-red uppercase tracking-wider bg-ted-red/10 px-3 py-1 rounded-full border border-ted-red/20">Selected</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Personal Details Form */}
              <div ref={formRef} className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-6 md:p-8 space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-white mb-1">Your Details</h2>
                  <p className="text-gray-500 text-sm">These will appear on your calendar invitation and confirmation email.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-1.5">First Name <span className="text-ted-red">*</span></label>
                    <input type="text" value={firstName} onChange={e => { setFirstName(e.target.value); clearFormError(); }} placeholder="Ahmad" className={inputClass} id="iv-first-name" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-300 mb-1.5">Last Name <span className="text-ted-red">*</span></label>
                    <input type="text" value={lastName} onChange={e => { setLastName(e.target.value); clearFormError(); }} placeholder="Al-Nazer" className={inputClass} id="iv-last-name" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-1.5">Email Address <span className="text-ted-red">*</span></label>
                  <input type="email" value={email} onChange={e => { setEmail(e.target.value); clearFormError(); }} placeholder="you@example.com" className={inputClass} id="iv-email" />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-1.5">Phone Number <span className="text-ted-red">*</span></label>
                  <input type="tel" value={phone} onChange={e => { setPhone(e.target.value); clearFormError(); }} placeholder="+962 7X XXX XXXX" className={inputClass} id="iv-phone" />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-300 mb-1.5">Notes <span className="text-gray-600 font-normal">(optional)</span></label>
                  <textarea value={notes} onChange={e => { setNotes(e.target.value); clearFormError(); }} placeholder="Anything you'd like the team to know before the interview..." rows={3}
                    className={`${inputClass} resize-none`} id="iv-notes" />
                </div>

                <label className="flex items-start gap-3 cursor-pointer group" id="iv-terms-label">
                  <div className="relative mt-0.5">
                    <input type="checkbox" checked={termsAccepted} onChange={e => { setTermsAccepted(e.target.checked); clearFormError(); }}
                      className="sr-only" id="iv-terms-check" />
                    <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all duration-200 ${termsAccepted ? 'bg-ted-red border-ted-red' : 'border-white/20 bg-white/5 group-hover:border-white/40'}`}>
                      {termsAccepted && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                    </div>
                  </div>
                  <span className="text-sm text-gray-400 leading-relaxed">
                    I confirm that I have been personally invited for a TEDxAmman interview and that the details I provided are accurate.
                  </span>
                </label>

                {/* Error */}
                <AnimatePresence>
                  {formError && (
                    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                      className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                      {formError}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Submit */}
                <button onClick={handleBooking} disabled={formStatus === 'submitting' || slots.length === 0}
                  className="w-full py-4 bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-red-800 text-white font-bold text-base rounded-xl transition-all duration-300 shadow-[0_8px_30px_rgba(230,43,30,0.3)] hover:shadow-[0_12px_40px_rgba(230,43,30,0.45)] hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  id="iv-submit-btn">
                  {formStatus === 'submitting' ? (
                    <span className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Confirming Your Interview...
                    </span>
                  ) : 'Confirm Interview Slot'}
                </button>

                <p className="text-center text-gray-600 text-xs">
                  After booking, save your interview details. Contact the organizing team if you do not receive a confirmation email.
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {/* ══════════════════ PHASE 4: SUCCESS ══════════════════ */}
        {phase === 'success' && booking && (
          <motion.div key="iv-success" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}
            className="min-h-[100svh] flex flex-col items-center justify-center relative overflow-hidden px-4 sm:px-6 py-12 sm:py-16">

            {/* Confetti */}
            {confetti.map(p => (
              <div key={p.id} className="fixed pointer-events-none z-0"
                style={{ left: `${p.x}%`, top: '-20px', width: p.size, height: p.size * 0.6,
                  background: p.color, borderRadius: '2px', transform: `rotate(${p.rotation}deg)`,
                  animation: `iv-confetti ${p.duration}s ${p.delay}s ease-in forwards` }} />
            ))}

            <div className="relative z-10 flex flex-col items-center max-w-lg w-full text-center">
              <div className="relative mb-8">
                <div className="absolute inset-0 rounded-full bg-green-500/20" style={{ animation: 'iv-pulse-ring 2s ease-out infinite' }} />
                <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-green-500/20 to-green-600/10 border border-green-500/30 flex items-center justify-center">
                  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                    <path d="M8 20l8 9L32 11" stroke="#4ade80" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </div>

              <div className="mb-3 inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                <span className="text-green-400 text-xs font-bold tracking-wider uppercase">Interview Confirmed</span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-4 leading-tight">
                You're scheduled.<br /><span className="text-ted-red">See you there.</span>
              </h1>

              <p className="text-gray-400 text-base mb-10 leading-relaxed">
                Your interview time is reserved. Save the details below. If your confirmation email or meeting link has not arrived, contact the organizing team.
              </p>

              {/* Booking card */}
              <div className="w-full bg-white/[0.04] border border-white/10 rounded-2xl overflow-hidden mb-10">
                <div className="bg-ted-red/10 border-b border-white/10 px-6 py-3">
                  <span className="text-ted-red text-xs font-bold tracking-widest uppercase">Interview Details</span>
                </div>
                <div className="divide-y divide-white/8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 sm:px-6 py-4 text-left">
                    <span className="text-gray-500 text-sm">Date</span>
                    <span className="text-white font-bold text-sm">{booking.slotDateLabel}</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 sm:px-6 py-4 text-left">
                    <span className="text-gray-500 text-sm">Time</span>
                    <span className="text-white font-bold text-sm">{booking.slotTimeLabel} (Amman Time)</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 sm:px-6 py-4 text-left">
                    <span className="text-gray-500 text-sm">Duration</span>
                    <span className="text-white font-bold text-sm">{booking.durationMinutes} minutes</span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-4 sm:px-6 py-4 text-left">
                    <span className="text-gray-500 text-sm">Format</span>
                    <span className="text-white font-bold text-sm">Google Meet</span>
                  </div>
                </div>
              </div>

              <div className="bg-green-500/5 border border-green-500/15 rounded-xl px-5 py-4 mb-8 text-sm text-gray-400 text-left space-y-2">
                <p>{booking.candidateEmailSent ? 'Your confirmation email has been sent.' : 'Your booking is saved. If the confirmation email has not arrived, contact the organizing team.'}</p>
                {/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(booking.meetLink || '') && <a href={booking.meetLink} target="_blank" rel="noopener noreferrer" className="block text-white underline underline-offset-4">Open your Google Meet link</a>}
                <p>📅 Download the <strong className="text-white">.ics file</strong> from the email to add this event directly to your calendar.</p>
                <p>⏰ Join the Google Meet a few minutes before your scheduled time.</p>
              </div>

              <div className="text-4xl font-black tracking-tight">
                <span className="text-ted-red">TEDx</span><span className="text-white">Amman</span>
              </div>
              <p className="mt-2 text-gray-600 text-xs">The Largest TEDx Event in the MENA Region</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
