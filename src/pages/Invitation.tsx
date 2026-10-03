import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

// Event photos for the gallery
import heroVenue from '../assets/hero_venue.jpg?optimized';
import droneShot from '../assets/drone_shot.jpg?optimized';
import stageWide from '../assets/stage_wide.jpg?optimized';
import crowd1 from '../assets/crowd_1.jpg?optimized';
import woowStage from '../assets/woow_stage.jpg?optimized';
import violinShow from '../assets/violin_show.jpg?optimized';
import stageSpeaker from '../assets/stage_speaker.jpg?optimized';
import venueNight from '../assets/venue_night_1.jpg?optimized';
import romanNight from '../assets/romanethaeteratnight.jpg?optimized';
import drone2 from '../assets/drone_2.jpg?optimized';
import tedxConference from '../assets/tedxamman-conference_54984123942_o.jpg?optimized';
import outdoor from '../assets/outdoor_1-qtqsivu-.jpg?optimized';

/* ─────────────── Gallery Photos ─────────────── */
const GALLERY_PHOTOS = [
  { src: droneShot, alt: 'Aerial view of TEDxAmman at the Roman Theatre' },
  { src: stageWide, alt: 'TEDxAmman main stage' },
  { src: crowd1, alt: 'TEDxAmman audience' },
  { src: woowStage, alt: 'Spectacular stage design' },
  { src: violinShow, alt: 'Live violin performance' },
  { src: stageSpeaker, alt: 'Speaker on the TEDxAmman stage' },
  { src: venueNight, alt: 'The Roman Theatre illuminated at night' },
  { src: romanNight, alt: 'Roman Theatre night panorama' },
  { src: drone2, alt: 'Drone shot of the packed venue' },
  { src: tedxConference, alt: 'TEDxAmman conference highlights' },
  { src: outdoor, alt: 'Outdoor gathering area' },
];

/* ─────────────── CSS Keyframes ─────────────── */
const INLINE_STYLES = `
  @keyframes inv-float {
    0% { transform: translateY(100vh) translateX(0) scale(0); opacity: 0; }
    10% { opacity: 0.6; transform: scale(1); }
    90% { opacity: 0.3; }
    100% { transform: translateY(-20vh) translateX(40px) scale(0.5); opacity: 0; }
  }
  @keyframes inv-shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-12px); }
    40% { transform: translateX(12px); }
    60% { transform: translateX(-8px); }
    80% { transform: translateX(8px); }
  }
  @keyframes inv-confetti {
    0% { transform: translateY(0) rotate(0deg); opacity: 1; }
    100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
  }
  @keyframes inv-pulse-line {
    0%, 100% { opacity: 0.3; transform: scaleX(0.5); }
    50% { opacity: 1; transform: scaleX(1); }
  }
  @keyframes inv-glow {
    0%, 100% { box-shadow: 0 0 20px rgba(230,43,30,0.2); }
    50% { box-shadow: 0 0 40px rgba(230,43,30,0.5), 0 0 80px rgba(230,43,30,0.2); }
  }
  @keyframes inv-scan-line {
    0% { top: -2px; }
    100% { top: calc(100% + 2px); }
  }
  .inv-shake { animation: inv-shake 0.5s ease-in-out; }
`;

/* ─────────────── Types ─────────────── */
type Phase = 'token' | 'reveal' | 'form' | 'success';
interface InvitationResult {
  ticketNumber?: string;
  ticketType?: string;
  emailQueued?: boolean;
  emailSent?: boolean;
  emailWarning?: string | null;
}

interface InvitationIdentity {
  firstName: string;
  lastName: string;
  email: string;
}

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════ */
export default function Invitation() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const [phase, setPhase] = useState<Phase>('token');
  const [accessCode, setAccessCode] = useState('');
  const [shake, setShake] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [invitationIdentity, setInvitationIdentity] = useState<InvitationIdentity>({ firstName: '', lastName: '', email: '' });
  const [isVerifying, setIsVerifying] = useState(false);
  const [formStatus, setFormStatus] = useState<'idle' | 'submitting' | 'error'>('idle');
  const [formError, setFormError] = useState('');
  const [invitationResult, setInvitationResult] = useState<InvitationResult | null>(null);
  const formSectionRef = useRef<HTMLDivElement>(null);

  // Scroll to top on phase change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [phase]);

  // Confetti pieces (memoized)
  const confettiPieces = useMemo(() =>
    Array.from({ length: 60 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 2,
      duration: 2.5 + Math.random() * 3,
      color: ['#e62b1e', '#ff6b6b', '#ffffff', '#ffd700', '#ff4757', '#ff3838', '#e84393'][Math.floor(Math.random() * 7)],
      size: 6 + Math.random() * 10,
      rotation: Math.random() * 360,
    }))
    , []);

  // Floating particles for token screen
  const particles = useMemo(() =>
    Array.from({ length: 18 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      size: 2 + Math.random() * 4,
      delay: Math.random() * 8,
      duration: 8 + Math.random() * 12,
      opacity: 0.2 + Math.random() * 0.4,
    }))
    , []);

  /* ─────────── Secure invitation access ─────────── */
  const handleCodeChange = (value: string) => {
    const normalized = value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
    setAccessCode(normalized);
    setTokenError('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      verifyToken();
    }
  };

  const verifyToken = async () => {
    const code = accessCode.replace(/-/g, '');
    if (code.length < 8) {
      setTokenError('Enter the complete invitation code shared with you.');
      setShake(true);
      setTimeout(() => setShake(false), 500);
      return;
    }

    setIsVerifying(true);
    try {
      const response = await fetch('/.netlify/functions/invitation-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: accessCode, invitationType: 'free_ticket' }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.accessToken) {
        throw new Error(payload.error || 'This invitation code is not available.');
      }
      const invitedName = String(payload.invitation?.inviteeName || '').trim();
      const nameParts = invitedName.split(/\s+/).filter(Boolean);
      setInvitationIdentity({
        firstName: nameParts.shift() || '',
        lastName: nameParts.join(' '),
        email: String(payload.invitation?.inviteeEmail || '').trim(),
      });
      setAccessToken(payload.accessToken);
      setPhase('reveal');
    } catch (error) {
      setTokenError(error instanceof Error ? error.message : 'Unable to verify this invitation code.');
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setIsVerifying(false);
    }
  };

  /* ─────────── Form Submit Handler ─────────── */
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormStatus('submitting');
    setFormError('');

    const myForm = event.currentTarget;
    const formData = new FormData(myForm);
    const fields = Object.fromEntries(formData.entries());

    try {
      const response = await fetch('/.netlify/functions/invitation-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, invitationAccessToken: accessToken }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to complete your registration.');
      const deliveryToken = String(payload.deliveryToken || '');
      setInvitationResult({
        ticketNumber: payload.ticketNumber,
        ticketType: payload.ticketType,
        emailQueued: Boolean(payload.emailQueued && deliveryToken),
        emailSent: Boolean(payload.emailSent),
      });
      setPhase('success');

      // The secure RSVP transaction is complete. Expensive QR, PDF and SMTP
      // work runs separately so attendees are not held on the form spinner.
      if (deliveryToken) {
        window.setTimeout(() => {
          void fetch('/.netlify/functions/invitation-ticket-delivery-background', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deliveryToken }),
            keepalive: true,
          }).catch(() => {
            setInvitationResult(current => current ? {
              ...current,
              emailQueued: false,
              emailWarning: 'Ticket email delivery could not be started automatically. The TEDxAmman team can resend it from the ticket dashboard.',
            } : current);
          });
        }, 0);
      }
    } catch (error) {
      console.error('Form submission error:', error);
      setFormError(error instanceof Error ? error.message : 'Unable to complete your registration right now.');
      setFormStatus('error');
    }
  };

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  /* ═══════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════ */
  return (
    <div className="min-h-screen bg-[#050505] text-white font-helvetica">
      <Helmet>
        <title>{`VIP Invitation | TEDxAmman ${conferenceYear}`}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="description" content={`Exclusive VIP invitation to TEDxAmman ${conferenceYear}`} />
      </Helmet>
      <style>{INLINE_STYLES}</style>

      <AnimatePresence mode="wait">
        {/* ═══════ PHASE 1: TOKEN ENTRY ═══════ */}
        {phase === 'token' && (
          <motion.div
            key="token-phase"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.6 }}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
          >
            {/* Background Image */}
            <div className="absolute inset-0">
              <img src={heroVenue} alt="TEDxAmman at the Roman Theater" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-b from-black/90 via-black/85 to-black/95" />
            </div>

            {/* Floating Particles */}
            {particles.map(p => (
              <div
                key={p.id}
                className="absolute rounded-full bg-ted-red"
                style={{
                  left: `${p.x}%`,
                  width: p.size,
                  height: p.size,
                  opacity: 0,
                  animation: `inv-float ${p.duration}s ${p.delay}s infinite ease-out`,
                }}
              />
            ))}

            {/* Content */}
            <div className="relative z-10 flex flex-col items-center px-6 max-w-lg w-full">
              {/* TEDx Branding */}
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.6 }}
                className="mb-8 text-center"
              >
                <div className="text-4xl md:text-5xl font-black tracking-tight mb-1">
                  <span className="text-ted-red">TEDx</span>
                  <span className="text-white">Amman</span>
                </div>
                <div className="text-[10px] md:text-xs tracking-[0.3em] uppercase text-gray-500 font-medium">
                  x = independently organized TED event
                </div>
              </motion.div>

              {/* Exclusive Badge */}
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4, duration: 0.5 }}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/5 backdrop-blur-md border border-white/10 mb-10"
              >
                <span className="w-2 h-2 rounded-full bg-ted-red animate-pulse" />
                <span className="text-xs md:text-sm font-semibold tracking-wider uppercase text-gray-300">
                  Exclusive Invitation Access
                </span>
              </motion.div>

              {/* Title */}
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.6 }}
                className="text-2xl md:text-3xl font-bold text-center mb-3 text-white"
              >
                Enter Your Invitation Code
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6, duration: 0.6 }}
                className="text-gray-400 text-center text-sm md:text-base mb-10 max-w-sm"
              >
                Enter the secure code that was shared with you. Codes are verified privately and are never stored in this page.
              </motion.p>

              {/* Token Input */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.6 }}
                className={`w-full max-w-md mb-4 ${shake ? 'inv-shake' : ''}`}
              >
                <div className="relative group">
                  <input
                    type="text"
                    inputMode="text"
                    maxLength={14}
                    value={accessCode}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-full h-16 md:h-[4.5rem] px-5 text-center text-xl md:text-2xl font-bold tracking-[0.18em] bg-white/5 backdrop-blur-sm border-2 border-white/10 rounded-xl text-white outline-none transition-all duration-300 focus:border-ted-red/70 focus:bg-white/10 focus:shadow-[0_0_30px_rgba(230,43,30,0.15)] placeholder:text-gray-700"
                    placeholder="XXXX-XXXX-XXXX"
                    autoComplete="one-time-code"
                    autoCapitalize="characters"
                    spellCheck={false}
                    id="invitation-access-code"
                    aria-label="Invitation access code"
                  />
                  <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none opacity-0 group-focus-within:opacity-100 transition-opacity">
                    <div className="absolute left-1 right-1 h-px bg-gradient-to-r from-transparent via-ted-red/60 to-transparent" style={{ animation: 'inv-scan-line 2s linear infinite' }} />
                  </div>
                </div>
              </motion.div>

              {/* Error Message */}
              <AnimatePresence>
                {tokenError && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-6 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center max-w-sm"
                  >
                    {tokenError}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Verify Button */}
              <motion.button
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8, duration: 0.6 }}
                onClick={verifyToken}
                disabled={isVerifying}
                className="mt-2 px-10 py-4 bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-red-800 text-white font-bold text-base rounded-xl transition-all duration-300 shadow-[0_8px_30px_rgba(230,43,30,0.3)] hover:shadow-[0_12px_40px_rgba(230,43,30,0.45)] hover:-translate-y-0.5 active:translate-y-0"
                id="verify-token-btn"
              >
                {isVerifying ? 'Verifying Securely...' : 'Verify Invitation'}
              </motion.button>

              {/* Subtle Footer */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1, duration: 0.6 }}
                className="mt-12 text-gray-600 text-xs text-center"
              >
                This is a private invitation page. If you received a code,<br />
                it was personally assigned to you.
              </motion.p>
            </div>
          </motion.div>
        )}

        {/* ═══════ PHASE 2: CINEMATIC REVEAL ═══════ */}
        {phase === 'reveal' && (
          <motion.div
            key="reveal-phase"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="min-h-screen"
          >
            {/* Full-screen Reveal */}
            <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden px-6">
              {/* Ambient Glow */}
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(230,43,30,0.08),transparent_60%)]" />

              {/* Animated Red Line */}
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.2, duration: 1.2, ease: 'easeInOut' }}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80vw] max-w-2xl h-[1px] bg-gradient-to-r from-transparent via-ted-red/60 to-transparent"
              />

              {/* Text Reveal Sequence */}
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.8 }}
                className="text-sm md:text-base tracking-[0.4em] uppercase text-gray-400 font-medium mb-4"
              >
                You Have Been
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, scale: 0.7, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay: 1.0, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                className="text-5xl md:text-7xl lg:text-8xl font-black text-center mb-4 leading-tight"
              >
                <span className="text-ted-red drop-shadow-[0_0_60px_rgba(230,43,30,0.4)]">
                  Personally Invited
                </span>
              </motion.h1>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.8, duration: 0.7 }}
                className="text-center mb-6"
              >
                <p className="text-lg md:text-xl text-gray-300 font-light mb-2">to</p>
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  <span className="text-white">TEDx</span>
                  <span className="text-ted-red">Amman</span>
                  <span className="text-white ml-3">{conferenceYear}</span>
                </h2>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2.5, duration: 0.8 }}
                className="flex flex-col items-center gap-4 mt-2"
              >
                <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm">
                  <span className="text-xs md:text-sm text-gray-400 font-medium tracking-wider uppercase">
                    The Largest TEDx Conference in the MENA Region
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-6 mt-4 text-gray-500 text-sm">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>The Roman Theatre, Amman</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064" />
                    </svg>
                    <span>Jordan</span>
                  </div>
                </div>
              </motion.div>

              {/* CTA Button */}
              <motion.button
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 3.2, duration: 0.7 }}
                onClick={() => setPhase('form')}
                className="mt-14 group relative inline-flex items-center gap-3 px-10 py-4 bg-ted-red hover:bg-red-600 text-white font-bold text-lg rounded-xl transition-all duration-300 shadow-[0_10px_40px_rgba(230,43,30,0.35)] hover:shadow-[0_16px_50px_rgba(230,43,30,0.5)] hover:-translate-y-1"
                id="claim-seat-btn"
                style={{ animation: 'inv-glow 3s ease-in-out infinite' }}
              >
                Claim Your Seat
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* ═══════ PHASE 3: FORM + GALLERY ═══════ */}
        {phase === 'form' && (
          <motion.div
            key="form-phase"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* Hero Section */}
            <section className="relative min-h-[70vh] flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0">
                <img src={romanNight} alt="TEDxAmman venue" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/70 to-[#050505]" />
              </div>
              <div className="relative z-10 text-center px-6 max-w-4xl mx-auto pt-20">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-ted-red/10 border border-ted-red/20 backdrop-blur-sm mb-8"
                >
                  <span className="w-2 h-2 rounded-full bg-ted-red animate-pulse" />
                  <span className="text-sm font-semibold tracking-wider uppercase text-ted-red">
                    VIP Registration
                  </span>
                </motion.div>

                <motion.h1
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3, duration: 0.7 }}
                  className="text-4xl md:text-6xl font-black mb-6"
                >
                  Welcome to{' '}
                  <span className="text-ted-red">TEDx</span>Amman {conferenceYear}
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="text-lg md:text-xl text-gray-300 font-light max-w-2xl mx-auto leading-relaxed mb-10"
                >
                  You've been personally selected to attend the largest TEDx conference in the MENA region.
                  Complete your registration below to secure your exclusive seat.
                </motion.p>

                <motion.button
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7 }}
                  onClick={scrollToForm}
                  className="inline-flex items-center gap-2 px-8 py-3.5 bg-white/10 hover:bg-white/15 border border-white/20 rounded-full text-white font-semibold transition-all duration-300 hover:-translate-y-0.5"
                >
                  Complete Registration
                  <svg className="w-4 h-4 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                  </svg>
                </motion.button>
              </div>
            </section>

            {/* Photo Gallery */}
            <section className="py-20 px-6 bg-[#050505] relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/30 to-transparent" />
              <div className="max-w-7xl mx-auto">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="text-center mb-12"
                >
                  <h2 className="text-2xl md:text-3xl font-bold mb-3">
                    Memorable <span className="text-ted-red">Moments</span>
                  </h2>
                  <p className="text-gray-500 text-sm md:text-base">
                    A glimpse into the extraordinary experiences that await you
                  </p>
                </motion.div>

                {/* Masonry-style Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
                  {GALLERY_PHOTOS.map((photo, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 30 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.08, duration: 0.5 }}
                      className={`relative overflow-hidden rounded-2xl group cursor-pointer ${i === 0 || i === 5 ? 'row-span-2' : ''
                        } ${i === 3 ? 'col-span-2' : ''}`}
                    >
                      <img
                        src={photo.src}
                        alt={photo.alt}
                        className="w-full h-full object-cover min-h-[180px] md:min-h-[220px] transition-transform duration-700 group-hover:scale-110"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      <div className="absolute bottom-0 left-0 right-0 p-3 md:p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-500">
                        <p className="text-white text-xs md:text-sm font-medium">{photo.alt}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </section>

            {/* Registration Form */}
            <section ref={formSectionRef} className="py-20 px-6 bg-[#050505] relative">
              <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/30 to-transparent" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,rgba(230,43,30,0.04),transparent_60%)]" />

              <div className="max-w-3xl mx-auto relative z-10">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="text-center mb-12"
                >
                  <h2 className="text-3xl md:text-4xl font-bold mb-4">
                    Secure Your <span className="text-ted-red">Seat</span>
                  </h2>
                  <p className="text-gray-400 text-base max-w-lg mx-auto">
                    Fill in your details below to complete your VIP registration.
                    All fields marked with <span className="text-ted-red">*</span> are required.
                  </p>
                </motion.div>

                {/* Form Card */}
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.1 }}
                  className="bg-white/[0.03] backdrop-blur-sm border border-white/10 rounded-3xl p-8 md:p-12 relative overflow-hidden"
                >
                  {/* Decorative Corner */}
                  <div className="absolute top-0 right-0 w-40 h-40 bg-ted-red/5 blur-[80px] rounded-full pointer-events-none" />

                  <form
                    name="vip-invitation"
                    method="POST"
                    data-netlify="true"
                    netlify-honeypot="bot-field"
                    onSubmit={handleSubmit}
                    className="space-y-8"
                    id="vip-invitation-form"
                  >
                    {/* Hidden Inputs */}
                    <input type="hidden" name="form-name" value="vip-invitation" />
                    <input type="hidden" name="bot-field" />
                    <input
                      type="hidden"
                      name="subject"
                      data-remove-prefix
                      value={`New VIP Invitation Registration - TEDxAmman ${conferenceYear}`}
                    />

                    {/* ── Section 1: Personal Information ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">1</div>
                        <h3 className="text-lg font-bold text-white">Personal Information</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="space-y-2">
                          <label htmlFor="inv-firstName" className="block text-sm font-semibold text-gray-300">
                            First Name <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="text" name="firstName" id="inv-firstName" required
                            value={invitationIdentity.firstName}
                            onChange={(event) => setInvitationIdentity(current => ({ ...current, firstName: event.target.value }))}
                            placeholder="Enter your first name"
                            className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]"
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="inv-lastName" className="block text-sm font-semibold text-gray-300">
                            Last Name <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="text" name="lastName" id="inv-lastName" required
                            value={invitationIdentity.lastName}
                            onChange={(event) => setInvitationIdentity(current => ({ ...current, lastName: event.target.value }))}
                            placeholder="Enter your family name"
                            className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]"
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="inv-email" className="block text-sm font-semibold text-gray-300">
                            Email Address <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="email" name="email" id="inv-email" required
                            value={invitationIdentity.email}
                            onChange={(event) => setInvitationIdentity(current => ({ ...current, email: event.target.value }))}
                            placeholder="Enter the email for your ticket"
                            className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]"
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="inv-phone" className="block text-sm font-semibold text-gray-300">
                            Phone Number <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="tel" name="phone" id="inv-phone" required
                            placeholder="Enter your mobile number"
                            className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]"
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="inv-gender" className="block text-sm font-semibold text-gray-300">
                            Gender <span className="text-ted-red">*</span>
                          </label>
                          <select
                            name="gender" id="inv-gender" required
                            className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] appearance-none cursor-pointer"
                            defaultValue=""
                          >
                            <option value="" disabled className="bg-[#1a1a1a]">Select gender</option>
                            <option value="Male" className="bg-[#1a1a1a]">Male</option>
                            <option value="Female" className="bg-[#1a1a1a]">Female</option>
                            <option value="Prefer not to say" className="bg-[#1a1a1a]">Prefer not to say</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="inv-age" className="block text-sm font-semibold text-gray-300">
                            Age <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="number" name="age" id="inv-age" required min={16} max={120}
                            placeholder="Enter your age"
                            className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 2: Professional Information ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">2</div>
                        <h3 className="text-lg font-bold text-white">Professional Information</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="space-y-2">
                          <label htmlFor="inv-company" className="block text-sm font-semibold text-gray-300">
                            Company / Organization
                          </label>
                          <input
                            type="text" name="company" id="inv-company"
                            placeholder="Organization name, if applicable"
                            className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]"
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="inv-jobTitle" className="block text-sm font-semibold text-gray-300">
                            Job Title / Position
                          </label>
                          <input
                            type="text" name="jobTitle" id="inv-jobTitle"
                            placeholder="Your current role, if applicable"
                            className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 3: Additional Notes ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">3</div>
                        <h3 className="text-lg font-bold text-white">Additional Notes</h3>
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="inv-notes" className="block text-sm font-semibold text-gray-300">
                          Anything you'd like us to know?
                        </label>
                        <textarea
                          name="notes" id="inv-notes" rows={4}
                          placeholder="Dietary restrictions, accessibility needs, or anything else you'd like to share..."
                          className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] resize-y focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]"
                        />
                      </div>
                    </div>

                    {/* Info Note */}
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/5">
                      <svg className="w-5 h-5 text-ted-red flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm text-gray-400 leading-relaxed">
                        Submit your RSVP to confirm your invitation and receive your named ticket and private QR entry pass by email.
                        <span className="text-gray-300 font-medium"> We are truly looking forward to welcoming you.</span>
                      </p>
                    </div>

                    {/* Submit */}
                    <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                      <button
                        type="submit"
                        disabled={formStatus === 'submitting'}
                        className={`inline-flex items-center justify-center gap-2 px-10 py-4 rounded-xl font-bold text-white text-base transition-all duration-300 ${formStatus === 'submitting'
                          ? 'bg-gray-600 cursor-not-allowed'
                          : 'bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-red-800 shadow-[0_8px_30px_rgba(230,43,30,0.3)] hover:shadow-[0_12px_40px_rgba(230,43,30,0.45)] hover:-translate-y-0.5'
                          }`}
                        id="submit-registration-btn"
                      >
                        {formStatus === 'submitting' ? (
                          <>
                            <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Registering...
                          </>
                        ) : (
                          <>
                            Confirm RSVP & Issue Ticket
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </>
                        )}
                      </button>

                      {formStatus === 'error' && (
                        <motion.p
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="text-red-400 text-sm font-medium"
                        >
                          {formError || 'Unable to complete your registration right now.'}
                        </motion.p>
                      )}
                    </div>
                  </form>
                </motion.div>
              </div>
            </section>

            {/* Bottom CTA Bar */}
            <section className="py-16 px-6 bg-gradient-to-b from-[#050505] to-[#0a0505] text-center relative">
              <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/20 to-transparent" />
              <p className="text-gray-600 text-sm">
                TEDxAmman {conferenceYear} · Where Ideas Meet History
              </p>
            </section>
          </motion.div>
        )}

        {/* ═══════ PHASE 4: SUCCESS ═══════ */}
        {phase === 'success' && (
          <motion.div
            key="success-phase"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#050505]"
          >
            {/* Confetti */}
            {confettiPieces.map(piece => (
              <div
                key={piece.id}
                className="absolute top-0 rounded-sm"
                style={{
                  left: `${piece.x}%`,
                  width: piece.size,
                  height: piece.size * 0.6,
                  backgroundColor: piece.color,
                  opacity: 0.9,
                  transform: `rotate(${piece.rotation}deg)`,
                  animation: `inv-confetti ${piece.duration}s ${piece.delay}s ease-in forwards`,
                }}
              />
            ))}

            {/* Ambient Glow */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(230,43,30,0.1),transparent_60%)]" />

            {/* Content */}
            <div className="relative z-10 text-center px-6 max-w-xl">
              {/* Animated Checkmark */}
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.3, duration: 0.8, type: 'spring', stiffness: 100 }}
                className="w-24 h-24 md:w-28 md:h-28 mx-auto mb-8 rounded-full bg-gradient-to-br from-ted-red to-red-700 flex items-center justify-center shadow-[0_10px_50px_rgba(230,43,30,0.4)]"
              >
                <motion.svg
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ delay: 0.8, duration: 0.6 }}
                  className="w-12 h-12 md:w-14 md:h-14 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={3}
                >
                  <motion.path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ delay: 0.8, duration: 0.6 }}
                  />
                </motion.svg>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6, duration: 0.6 }}
                className="text-3xl md:text-5xl font-black mb-4"
              >
                Your Ticket Is <span className="text-ted-red">Confirmed!</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8, duration: 0.6 }}
                className="text-gray-300 text-base md:text-lg leading-relaxed mb-4 max-w-md mx-auto"
              >
                Thank you for confirming your attendance at TEDxAmman {conferenceYear}. Your official ticket has been created.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.0, duration: 0.6 }}
                className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 mb-8"
              >
                <p className="text-gray-400 text-sm leading-relaxed">
                  <span className="text-white font-semibold">{invitationResult?.ticketType || 'Complimentary ticket'}</span>
                  {invitationResult?.ticketNumber ? <> · <span className="font-mono text-white">{invitationResult.ticketNumber}</span></> : null}
                </p>
                <p className={`mt-3 text-sm leading-relaxed ${invitationResult?.emailSent ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {invitationResult?.emailSent
                    ? 'Your official QR ticket has been sent to your registered email address.'
                    : invitationResult?.emailQueued
                      ? 'Your RSVP is securely confirmed. Your personalized QR ticket and PDF are now being prepared and will arrive by email shortly.'
                      : invitationResult?.emailWarning || 'Your ticket is securely recorded, but email delivery is pending. The TEDxAmman team can resend it from the ticket dashboard.'}
                </p>
                <div className="mt-4 flex items-center justify-center gap-2 text-ted-red text-sm font-semibold">
                  <span className="w-2 h-2 rounded-full bg-ted-red animate-pulse" />
                  We are truly looking forward to welcoming you!
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.3, duration: 0.6 }}
                className="flex flex-col items-center gap-4"
              >
                <div className="text-4xl font-black tracking-tight">
                  <span className="text-ted-red">TEDx</span>
                  <span className="text-white">Amman</span>
                  <span className="text-gray-500 ml-2 text-2xl">{conferenceYear}</span>
                </div>
                <p className="text-gray-600 text-xs tracking-widest uppercase">
                  Where Ideas Meet History
                </p>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
