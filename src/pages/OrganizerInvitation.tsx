import InvitationSupport from '../components/InvitationSupport';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';
import { ORGANIZER_CV_MAX_BYTES, ORGANIZER_CV_MAX_MB, ORGANIZER_TOTAL_MAX_BYTES, ORGANIZER_TOTAL_MAX_MB } from '../lib/organizer-upload-limits';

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
import autostradBand from '../assets/autostrad_band.jpg?optimized';
import audiencePanorama from '../assets/TEDxAmman_audience_panorama.webp';
import tedxEvent1 from '../assets/tedxamman_event_1.jpg?optimized';
import tedxEvent2 from '../assets/tedxamman_event_2.jpg?optimized';
import tedxConference2 from '../assets/tedxamman_conference_2.jpg?optimized';

/* ─────────────── Gallery Photos ─────────────── */
const GALLERY_PHOTOS = [
  { src: droneShot, alt: 'Aerial view of TEDxAmman at the Roman Theatre' },
  { src: stageWide, alt: 'TEDxAmman main stage' },
  { src: crowd1, alt: 'Over 4,000 attendees at TEDxAmman' },
  { src: autostradBand, alt: 'Autostrad live band performing at TEDxAmman' },
  { src: woowStage, alt: 'Spectacular stage design & lighting' },
  { src: violinShow, alt: 'Live violin performance' },
  { src: audiencePanorama, alt: 'Panoramic view of TEDxAmman audience' },
  { src: stageSpeaker, alt: 'World-class speaker on stage' },
  { src: venueNight, alt: 'The Roman Theatre illuminated at night' },
  { src: tedxEvent1, alt: 'TEDxAmman event highlights' },
  { src: romanNight, alt: 'Roman Theatre night panorama' },
  { src: drone2, alt: 'Drone shot of the packed venue' },
  { src: tedxEvent2, alt: 'TEDxAmman behind the scenes' },
  { src: tedxConference, alt: 'TEDxAmman conference highlights' },
  { src: tedxConference2, alt: 'TEDxAmman conference stage and audience' },
  { src: outdoor, alt: 'Outdoor networking & experiences' },
];

/* ─────────────── Benefits Data ─────────────── */
const BENEFITS = [
  {
    icon: '🏨',
    title: '5-Star Luxury Accommodation',
    description: 'Complimentary stays at Jordan\'s finest 5-star hotels during the event. Relax in world-class comfort as you lead one of the biggest TEDx events in the world.',
    applicable: true,
  },
  {
    icon: '🚗',
    title: 'Premium Branded Vehicle',
    description: 'Access to exclusive TEDxAmman-branded luxury vehicles, including Mercedes-Benz, Land Rover, and Range Rover, for transportation throughout the event.',
    applicable: true,
  },
  {
    icon: '🌍',
    title: 'Meet World Leaders & CEOs',
    description: 'Network face-to-face with global leaders, CEOs, innovators, and visionaries who attend TEDxAmman as speakers, partners, and distinguished guests.',
    applicable: true,
  },
  {
    icon: '🎓',
    title: 'TED International Certification',
    description: 'Receive official certification from TED International as a recognized TEDx organizer, a prestigious credential recognized worldwide.',
    applicable: false,
  },
  {
    icon: '🌐',
    title: 'Global Network & Connections',
    description: 'Build lifelong relationships with innovators, thought leaders, and changemakers from 50+ countries. Join one of the most powerful networks on the planet.',
    applicable: false,
  },
  {
    icon: '✈️',
    title: 'International Travel Opportunities',
    description: 'Potential complimentary travel to TED events and conferences in the USA, Europe, or Canada, expanding your horizons across the globe.',
    applicable: true,
  },
  {
    icon: '🎤',
    title: '4,000+ Attendee Experience',
    description: 'Be part of one of the world\'s largest independently organized TEDx events, with over 4,000 attendees at the iconic 2,000-year-old Roman Theatre in Amman.',
    applicable: false,
  },
  {
    icon: '🎶',
    title: 'World-Class Entertainment & Fun',
    description: 'Experience live bands, violin performances, spectacular stage shows, immersive art installations, and unforgettable after-parties with global artists.',
    applicable: false,
  },
  {
    icon: '📊',
    title: 'Access to Elite Networks & Databases',
    description: 'Gain exclusive access to TEDx\'s global organizer network and databases, connecting you with the strongest community of innovators, investors, and decision-makers worldwide.',
    applicable: false,
  },
  {
    icon: '🏛️',
    title: 'Legacy & Lasting Impact',
    description: 'Be part of shaping the largest TEDx vision in the MENA region, a legacy that inspires generations, puts Jordan on the global map, and drives real change.',
    applicable: false,
  },
];

/* ─────────────── Position Options ─────────────── */
const POSITION_OPTIONS = [
  { value: 'speaker-curation', label: '🎤 Speaker Curation', desc: 'Discover and select the voices that will inspire 4,000+ minds' },
  { value: 'creative-design', label: '🎨 Creative & Design', desc: 'Shape the visual identity that defines the TEDxAmman brand' },
  { value: 'digital-social', label: '📱 Digital & Social Media', desc: 'Amplify our message to millions across the digital world' },
  { value: 'production-stage', label: '🎬 Production & Stage', desc: 'Orchestrate the spectacle, from stage design to live production' },
  { value: 'partnerships', label: '🤝 Partnerships & Sponsorship', desc: 'Build the alliances that make the impossible possible' },
  { value: 'operations', label: '📋 Operations & Logistics', desc: 'The backbone that ensures every detail runs flawlessly' },
  { value: 'experience', label: '🎭 Experience & Entertainment', desc: 'Curate unforgettable moments beyond the main stage' },
  { value: 'media-content', label: '📸 Media & Content', desc: 'Capture and tell the story of TEDxAmman to the world' },
  { value: 'innovation-tech', label: '💡 Innovation & Technology', desc: 'Drive the tech that powers the future of TEDx events' },
  { value: 'volunteer-mgmt', label: '👥 Volunteer Coordination', desc: 'Inspire and coordinate our incredible team of changemakers' },
  { value: 'international', label: '🌍 International Relations', desc: 'Connect TEDxAmman with the global TED community' },
  { value: 'strategy', label: '📊 Strategy & Planning', desc: 'Architect the vision and roadmap for TEDxAmman' },
];

/* ─────────────── CSS Keyframes ─────────────── */
const INLINE_STYLES = `
  @keyframes org-float {
    0% { transform: translateY(100vh) translateX(0) scale(0); opacity: 0; }
    10% { opacity: 0.6; transform: scale(1); }
    90% { opacity: 0.3; }
    100% { transform: translateY(-20vh) translateX(40px) scale(0.5); opacity: 0; }
  }
  @keyframes org-shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-12px); }
    40% { transform: translateX(12px); }
    60% { transform: translateX(-8px); }
    80% { transform: translateX(8px); }
  }
  @keyframes org-confetti {
    0% { transform: translateY(0) rotate(0deg); opacity: 1; }
    100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
  }
  @keyframes org-pulse-line {
    0%, 100% { opacity: 0.3; transform: scaleX(0.5); }
    50% { opacity: 1; transform: scaleX(1); }
  }
  @keyframes org-glow {
    0%, 100% { box-shadow: 0 0 20px rgba(230,43,30,0.2); }
    50% { box-shadow: 0 0 40px rgba(230,43,30,0.5), 0 0 80px rgba(230,43,30,0.2); }
  }
  @keyframes org-scan-line {
    0% { top: -2px; }
    100% { top: calc(100% + 2px); }
  }
  @keyframes org-shimmer {
    0% { background-position: -200% center; }
    100% { background-position: 200% center; }
  }
  .org-shake { animation: org-shake 0.5s ease-in-out; }
`;

/* ─────────────── Types ─────────────── */
const organizerSections = [
  ['Personal Information', 'personal'],
  ['Sizing & Merchandise', 'sizing'],
  ['TEDx Experience', 'experience'],
  ['Preferred Position', 'position'],
  ['Photo & Documents', 'documents'],
  ['Your Motivation', 'motivation'],
  ['Your Official TED.com Profile', 'ted-profile'],
  ['Additional Notes', 'notes'],
  ['Terms & Conditions', 'terms'],
] as const;

type Phase = 'token' | 'reveal' | 'form' | 'success';

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════ */
export default function OrganizerInvitation() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const [phase, setPhase] = useState<Phase>('token');
  const [accessCode, setAccessCode] = useState('');
  const [shake, setShake] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [formStatus, setFormStatus] = useState<'idle' | 'submitting' | 'error'>('idle');
  const [formError, setFormError] = useState('');
  const [attendedTedx, setAttendedTedx] = useState('');
  const [organizedTedx, setOrganizedTedx] = useState('');
  const [namedInvitee, setNamedInvitee] = useState<{ firstName: string; lastName: string; email: string } | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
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

  /* ─────────── Secure invitation access ─────────── */
  const handleCodeChange = (value: string) => {
    setAccessCode(value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14));
    setTokenError('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      verifyToken();
    }
  };

  const verifyToken = async () => {
    if (accessCode.replace(/-/g, '').length < 8) {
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
        body: JSON.stringify({ code: accessCode, invitationType: 'organizer' }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.accessToken) {
        throw new Error(payload.error || 'This invitation code is not available.');
      }

      setAccessToken(payload.accessToken);
      const nameParts = String(payload.invitation?.inviteeName || '').trim().split(/\s+/).filter(Boolean);
      setNamedInvitee(nameParts.length ? {
        firstName: nameParts[0],
        lastName: nameParts.slice(1).join(' '),
        email: String(payload.invitation?.inviteeEmail || '').trim(),
      } : null);
      setPhase('reveal');
    } catch (error) {
      setTokenError(error instanceof Error ? error.message : 'Unable to verify this invitation code.');
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setIsVerifying(false);
    }
  };

  /* ─────────── Helper: Read file as base64 ─────────── */
  const readFileAsBase64 = (file: File): Promise<{ data: string; name: string; type: string }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Remove the data:mime;base64, prefix
        const base64 = result.split(',')[1] || '';
        resolve({ data: base64, name: file.name, type: file.type });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const validatePdfFile = async (file: File, label: string) => {
    if (file.type !== 'application/pdf' || file.size > 2 * 1024 * 1024 || file.size < 500) {
      throw new Error(`${label} must be a complete PDF smaller than 2 MB.`);
    }
    const signature = new TextDecoder('ascii').decode(await file.slice(0, 5).arrayBuffer());
    if (signature !== '%PDF-') throw new Error(`${label} is not a valid PDF file.`);
  };

  /* ─────────── Form Submit Handler ─────────── */
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormStatus('submitting');
    setFormError('');

    const myForm = event.currentTarget;
    const formData = new FormData(myForm);

    try {
      // Read file uploads as base64
      const photoInput = myForm.querySelector<HTMLInputElement>('input[name="formalPhoto"]');
      const cvInput = myForm.querySelector<HTMLInputElement>('input[name="cvResume"]');
      const ndaEnglishInput = myForm.querySelector<HTMLInputElement>('input[name="signedNdaEnglish"]');
      const ndaArabicInput = myForm.querySelector<HTMLInputElement>('input[name="signedNdaArabic"]');

      let formalPhoto: { data: string; name: string; type: string } | undefined;

      if (photoInput?.files?.[0]) {
        if (photoInput.files[0].size > 2 * 1024 * 1024) throw new Error('The formal photo must be smaller than 2 MB.');
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(photoInput.files[0].type)) {
          throw new Error('Upload the formal photo as a JPEG, PNG, or WebP file.');
        }
        formalPhoto = await readFileAsBase64(photoInput.files[0]);
      }
      const cvFile = cvInput?.files?.[0];
      if (!cvFile || cvFile.size === 0) throw new Error('Upload your CV or resume before submitting.');
      if (cvFile.size > ORGANIZER_CV_MAX_BYTES) throw new Error(`The CV must be ${ORGANIZER_CV_MAX_MB} MB or smaller.`);
      if (![
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ].includes(cvFile.type)) {
        throw new Error('Upload the CV as a PDF, DOC, or DOCX file.');
      }
      const cvResume = await readFileAsBase64(cvFile);
      const ndaEnglishFile = ndaEnglishInput?.files?.[0];
      const ndaArabicFile = ndaArabicInput?.files?.[0];
      if (!ndaEnglishFile || !ndaArabicFile) throw new Error('Upload both signed NDA files before submitting.');
      await validatePdfFile(ndaEnglishFile, 'The signed English NDA');
      await validatePdfFile(ndaArabicFile, 'The signed Arabic NDA');
      const totalUploadBytes = (photoInput?.files?.[0]?.size || 0) + (cvInput?.files?.[0]?.size || 0) + ndaEnglishFile.size + ndaArabicFile.size;
      if (totalUploadBytes > ORGANIZER_TOTAL_MAX_BYTES) throw new Error(`Your documents exceed ${ORGANIZER_TOTAL_MAX_MB} MB combined. Compress them and try again.`);
      const signedNdaEnglish = await readFileAsBase64(ndaEnglishFile);
      const signedNdaArabic = await readFileAsBase64(ndaArabicFile);

      // Build JSON payload
      const payload = {
        firstName: formData.get('firstName') as string,
        lastName: formData.get('lastName') as string,
        email: formData.get('email') as string,
        phone: formData.get('phone') as string,
        address: formData.get('address') as string,
        gender: formData.get('gender') as string,
        dateOfBirth: formData.get('dateOfBirth') as string,
        tshirtSize: formData.get('tshirtSize') as string,
        hoodieSize: formData.get('hoodieSize') as string,
        pantsSize: formData.get('pantsSize') as string,
        shoeSize: formData.get('shoeSize') as string,
        attendedTedx: formData.get('attendedTedx') as string,
        attendedDetails: formData.get('attendedDetails') as string || '',
        organizedTedx: formData.get('organizedTedx') as string,
        organizedEventName: formData.get('organizedEventName') as string || '',
        preferredPosition: formData.get('preferredPosition') as string,
        motivation: formData.get('motivation') as string,
        linkedin: formData.get('linkedin') as string || '',
        tedProfileName: formData.get('tedProfileName') as string,
        tedProfileUrl: formData.get('tedProfileUrl') as string,
        notes: formData.get('notes') as string || '',
        invitationAccessToken: accessToken,
        formalPhoto,
        cvResume,
        signedNdaEnglish,
        signedNdaArabic,
        ndaAccepted: formData.get('ndaAccepted') === 'yes',
      };

      // Send to serverless function (email + PDF + Excel)
      const response = await fetch('/.netlify/functions/organizer-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Server error');
      }

      setPhase('success');

    } catch (error) {
      console.error('Form submission error:', error);
      setFormError(error instanceof Error ? error.message : 'Unable to complete registration. Please try again.');
      setFormStatus('error');
    }
  };

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  /* ─────────── Reusable Input Class ─────────── */
  const inputClass = "w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-gray-600 outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] focus:shadow-[0_0_20px_rgba(230,43,30,0.08)]";
  const selectClass = "w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white outline-none transition-all duration-300 focus:border-ted-red/50 focus:bg-white/[0.07] appearance-none cursor-pointer";
  const labelClass = "block text-sm font-semibold text-gray-300";

  /* ═══════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════ */
  return (
    <div className="min-h-screen bg-[#050505] text-white font-helvetica">
      <Helmet>
        <title>{`Organizer Invitation | TEDxAmman Vision ${conferenceYear}`}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="description" content={`Exclusive organizer invitation to TEDxAmman Vision ${conferenceYear}`} />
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
                className="inline-flex items-center gap-2 mb-10"
              >

                <span className="text-xs md:text-sm font-semibold tracking-wider uppercase text-gray-300">
                  Organizing Team · Private Access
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
                Enter the secure code that was personally shared with you. It is verified privately by TEDxAmman.
              </motion.p>

              {/* Token Input */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.6 }}
                className={`w-full max-w-md mb-4 ${shake ? 'org-shake' : ''}`}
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
                    id="organizer-invitation-access-code"
                    aria-label="Organizer invitation access code"
                  />
                  <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none opacity-0 group-focus-within:opacity-100 transition-opacity">
                    <div className="absolute left-1 right-1 h-px bg-gradient-to-r from-transparent via-ted-red/60 to-transparent" style={{ animation: 'org-scan-line 2s linear infinite' }} />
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
                    <InvitationSupport />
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
                id="org-verify-token-btn"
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
                This is a private invitation page for the TEDxAmman Organizing Team.<br />
                If you received a code, it was personally assigned to you.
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
              {namedInvitee && (
                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3, duration: 0.8 }}
                  className="text-lg md:text-2xl tracking-wide text-gray-300 font-light mb-2"
                >
                  Welcome, <span className="text-white font-semibold">{namedInvitee.firstName} {namedInvitee.lastName}</span>
                </motion.p>
              )}

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: namedInvitee ? 0.7 : 0.5, duration: 0.8 }}
                className="text-sm md:text-base tracking-[0.4em] uppercase text-gray-400 font-medium mb-4"
              >
                You Have Been Invited
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, scale: 0.7, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay: namedInvitee ? 1.2 : 1.0, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                className="text-5xl md:text-7xl lg:text-8xl font-black text-center mb-4 leading-tight"
              >
                <span className="text-ted-red drop-shadow-[0_0_60px_rgba(230,43,30,0.4)]">
                  To Be Part Of
                </span>
              </motion.h1>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: namedInvitee ? 2.0 : 1.8, duration: 0.7 }}
                className="text-center mb-6"
              >
                <p className="text-lg md:text-xl text-gray-300 font-light mb-2">The TEDxAmman Organizing Team</p>
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
                  <span className="text-white">TEDx</span>
                  <span className="text-ted-red">Amman</span>
                  <span className="text-white ml-3">Vision {conferenceYear}</span>
                </h2>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2.5, duration: 0.8 }}
                className="flex flex-col items-center gap-4 mt-2"
              >
                <div className="inline-flex items-center gap-2">
                  <span className="text-xs md:text-sm text-gray-400 font-medium tracking-wider uppercase">
                    The Largest TEDx Event in the MENA Region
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
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <span>4,000+ Attendees</span>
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
                id="org-accept-role-btn"
                style={{ animation: 'org-glow 3s ease-in-out infinite' }}
              >
                Accept & Continue
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* ═══════ PHASE 3: BENEFITS + GALLERY + FORM ═══════ */}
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
                  className="inline-flex items-center gap-2 mb-8"
                >

                  <span className="text-sm font-semibold tracking-wider uppercase text-ted-red">
                    Organizing Team Registration
                  </span>
                </motion.div>

                <motion.h1
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3, duration: 0.7 }}
                  className="text-4xl md:text-6xl font-black mb-6"
                >
                  {namedInvitee ? (
                    <>
                      Welcome, <span className="text-ted-red">{namedInvitee.firstName}</span>!
                      <span className="block text-2xl md:text-3xl font-bold text-gray-300 mt-2">You're joining the TEDxAmman Organizing Team</span>
                    </>
                  ) : (
                    <>
                      Welcome to{' '}
                      <span className="text-ted-red">TEDx</span>Amman
                      <span className="block text-2xl md:text-3xl font-bold text-gray-300 mt-2">Vision {conferenceYear} Organizing Team</span>
                    </>
                  )}
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="text-lg md:text-xl text-gray-300 font-light max-w-2xl mx-auto leading-relaxed mb-10"
                >
                  You've been personally invited to be part of the TEDxAmman Organizing Team for the largest TEDx event in the MENA region.
                  Discover the extraordinary benefits awaiting you, then complete your registration below.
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

            {/* ═══════ BENEFITS SHOWCASE ═══════ */}
            <section className="py-24 px-6 bg-[#050505] relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/30 to-transparent" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(230,43,30,0.04),transparent_50%)]" />

              <div className="max-w-6xl mx-auto relative z-10">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="text-center mb-16"
                >
                  <div className="inline-flex items-center gap-2 mb-6">
                    <span className="text-xs font-semibold tracking-widest uppercase text-gray-400">Exclusive Privileges</span>
                  </div>
                  <h2 className="text-3xl md:text-5xl font-black mb-4">
                    Why <span className="text-ted-red">TEDx</span>Amman?
                  </h2>
                  <p className="text-gray-400 text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
                    As part of the Organizing Team, you'll unlock extraordinary privileges, world-class experiences,
                    and connections that last a lifetime. Here's what awaits you.
                  </p>
                </motion.div>

                {/* Benefits Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {BENEFITS.map((benefit, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 30 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.06, duration: 0.5 }}
                      className="group relative bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.06] hover:border-ted-red/20 rounded-2xl p-6 md:p-7 transition-all duration-500 overflow-hidden"
                    >
                      {/* Hover glow */}
                      <div className="absolute top-0 right-0 w-32 h-32 bg-ted-red/0 group-hover:bg-ted-red/5 blur-[60px] rounded-full transition-all duration-700 pointer-events-none" />

                      <div className="relative z-10 flex gap-4">
                        <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-ted-red/10 border border-ted-red/15 flex items-center justify-center text-2xl group-hover:scale-110 group-hover:bg-ted-red/15 transition-all duration-300">
                          {benefit.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <h3 className="text-base md:text-lg font-bold text-white group-hover:text-ted-red transition-colors duration-300">
                              {benefit.title}
                            </h3>
                            {benefit.applicable && (
                              <span className="inline-flex items-center text-[10px] font-medium text-gray-500 uppercase whitespace-nowrap">
                                where applicable
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-400 leading-relaxed">{benefit.description}</p>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>

                {/* Extra Stats Bar */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.3 }}
                  className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4"
                >
                  {[
                    { value: '4,000+', label: 'Attendees' },
                    { value: '#1', label: 'Largest TEDx in MENA' },
                    { value: '50+', label: 'Countries Represented' },
                    { value: '2,000yr', label: 'Historic Roman Theatre' },
                  ].map((stat, i) => (
                    <div key={i} className="text-center p-5 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                      <div className="text-2xl md:text-3xl font-black text-ted-red mb-1">{stat.value}</div>
                      <div className="text-xs md:text-sm text-gray-500 font-medium">{stat.label}</div>
                    </div>
                  ))}
                </motion.div>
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
                    From sold-out nights to world-class stages, a glimpse into the extraordinary experience you'll help create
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

            {/* ═══════ REGISTRATION FORM ═══════ */}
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
                    Join the <span className="text-ted-red">Team</span>
                  </h2>
                  <p className="text-gray-400 text-base max-w-lg mx-auto">
                    Fill in your details below to complete your organizer registration.
                    All fields marked with <span className="text-ted-red">*</span> are required.
                  </p>
                </motion.div>

                <aside aria-labelledby="org-prepare" className="mb-7 rounded-2xl border border-white/15 p-6">
                  <h3 id="org-prepare" className="font-bold text-xl">Before you start</h3>
                  <ul className="my-4 list-disc space-y-2 pl-5 text-sm text-gray-300">
                    <li>A clear portrait in JPEG, PNG or WebP, up to 2 MB</li>
                    <li>Your CV in PDF or Word, up to {ORGANIZER_CV_MAX_MB} MB</li>
                    <li>Signed copies of the <a href="/documents/TEDxAmman_Organizer_NDA_English.pdf" target="_blank" rel="noreferrer" className="underline">English agreement</a> and <a href="/documents/TEDxAmman_Organizer_NDA_Arabic.pdf" target="_blank" rel="noreferrer" className="underline">Arabic agreement</a>, both in PDF</li>
                    <li>Your public TED.com profile link and display name</li>
                  </ul>
                  <p className="text-sm text-gray-300">All files together must fit within {ORGANIZER_TOTAL_MAX_MB} MB.</p>
                  <nav aria-label="Registration sections" className="mt-5 flex flex-wrap gap-x-4 gap-y-3 text-sm">
                    {organizerSections.map(([label, id]) => <a key={id} href={'#org-section-' + id} className="underline underline-offset-4 text-white">{label}</a>)}
                  </nav>
                </aside>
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
                    name="organizer-invitation"
                    method="POST"
                    data-netlify="true"
                    netlify-honeypot="bot-field"
                    onSubmit={handleSubmit}
                    className="space-y-8"
                    id="organizer-invitation-form"
                  >
                    {/* Hidden Inputs */}
                    <input type="hidden" name="form-name" value="organizer-invitation" />
                    <input type="hidden" name="bot-field" />
                    <input
                      type="hidden"
                      name="subject"
                      data-remove-prefix
                      value={`New Organizer Registration - TEDxAmman Vision ${conferenceYear}`}
                    />

                    {/* ── Section 1: Personal Information ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">1</div>
                        <h3 id="org-section-personal" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">Personal Information</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="space-y-2">
                          <label htmlFor="org-firstName" className={labelClass}>
                            First Name <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="text" name="firstName" id="org-firstName" required
                            placeholder="Ahmad"
                            defaultValue={namedInvitee?.firstName || ''}
                            readOnly={!!namedInvitee}
                            className={`${inputClass} ${namedInvitee ? 'opacity-70 cursor-not-allowed' : ''}`}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-lastName" className={labelClass}>
                            Last Name <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="text" name="lastName" id="org-lastName" required
                            placeholder="Al-Nazer"
                            defaultValue={namedInvitee?.lastName || ''}
                            readOnly={!!namedInvitee}
                            className={`${inputClass} ${namedInvitee ? 'opacity-70 cursor-not-allowed' : ''}`}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-email" className={labelClass}>
                            Email Address <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="email" name="email" id="org-email" required
                            placeholder="your@email.com"
                            defaultValue={namedInvitee?.email || ''}
                            readOnly={!!namedInvitee?.email}
                            aria-describedby={namedInvitee?.email ? 'org-email-help' : undefined}
                            className={`${inputClass} ${namedInvitee?.email ? 'opacity-70 cursor-not-allowed' : ''}`}
                          />
                          {namedInvitee?.email && (
                            <p id="org-email-help" className="text-xs text-gray-500">
                              This registration is securely assigned to this email address.
                            </p>
                          )}
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-phone" className={labelClass}>
                            Phone Number <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="tel" name="phone" id="org-phone" required
                            placeholder="+962 7X XXX XXXX"
                            className={inputClass}
                          />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <label htmlFor="org-address" className={labelClass}>
                            Address <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="text" name="address" id="org-address" required
                            placeholder="City, Country"
                            className={inputClass}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-gender" className={labelClass}>
                            Sex <span className="text-ted-red">*</span>
                          </label>
                          <select
                            name="gender" id="org-gender" required
                            className={selectClass}
                            defaultValue=""
                          >
                            <option value="" disabled className="bg-[#1a1a1a]">Select</option>
                            <option value="Male" className="bg-[#1a1a1a]">Male</option>
                            <option value="Female" className="bg-[#1a1a1a]">Female</option>
                            <option value="Prefer not to say" className="bg-[#1a1a1a]">Prefer not to say</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-dob" className={labelClass}>
                            Date of Birth <span className="text-ted-red">*</span>
                          </label>
                          <input
                            type="date" name="dateOfBirth" id="org-dob" required
                            className={inputClass}
                          />
                        </div>
                      </div>

                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 2: Sizing & Merchandise ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">2</div>
                        <h3 id="org-section-sizing" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">Sizing & Merchandise</h3>
                      </div>
                      <p className="text-gray-500 text-sm mb-5 -mt-2">
                        We'll prepare exclusive TEDxAmman branded merchandise just for you.
                      </p>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
                        <div className="space-y-2">
                          <label htmlFor="org-tshirt" className={labelClass}>
                            T-Shirt Size <span className="text-ted-red">*</span>
                          </label>
                          <select name="tshirtSize" id="org-tshirt" required className={selectClass} defaultValue="">
                            <option value="" disabled className="bg-[#1a1a1a]">Select</option>
                            <option value="XS" className="bg-[#1a1a1a]">XS</option>
                            <option value="S" className="bg-[#1a1a1a]">S</option>
                            <option value="M" className="bg-[#1a1a1a]">M</option>
                            <option value="L" className="bg-[#1a1a1a]">L</option>
                            <option value="XL" className="bg-[#1a1a1a]">XL</option>
                            <option value="XXL" className="bg-[#1a1a1a]">XXL</option>
                            <option value="3XL" className="bg-[#1a1a1a]">3XL</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-hoodie" className={labelClass}>
                            Hoodie Size <span className="text-ted-red">*</span>
                          </label>
                          <select name="hoodieSize" id="org-hoodie" required className={selectClass} defaultValue="">
                            <option value="" disabled className="bg-[#1a1a1a]">Select</option>
                            <option value="XS" className="bg-[#1a1a1a]">XS</option>
                            <option value="S" className="bg-[#1a1a1a]">S</option>
                            <option value="M" className="bg-[#1a1a1a]">M</option>
                            <option value="L" className="bg-[#1a1a1a]">L</option>
                            <option value="XL" className="bg-[#1a1a1a]">XL</option>
                            <option value="XXL" className="bg-[#1a1a1a]">XXL</option>
                            <option value="3XL" className="bg-[#1a1a1a]">3XL</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-pants" className={labelClass}>
                            Pants Size <span className="text-ted-red">*</span>
                          </label>
                          <select name="pantsSize" id="org-pants" required className={selectClass} defaultValue="">
                            <option value="" disabled className="bg-[#1a1a1a]">Select</option>
                            <option value="XS" className="bg-[#1a1a1a]">XS</option>
                            <option value="S" className="bg-[#1a1a1a]">S</option>
                            <option value="M" className="bg-[#1a1a1a]">M</option>
                            <option value="L" className="bg-[#1a1a1a]">L</option>
                            <option value="XL" className="bg-[#1a1a1a]">XL</option>
                            <option value="XXL" className="bg-[#1a1a1a]">XXL</option>
                            <option value="3XL" className="bg-[#1a1a1a]">3XL</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-shoes" className={labelClass}>
                            Shoe Size (EU) <span className="text-ted-red">*</span>
                          </label>
                          <select name="shoeSize" id="org-shoes" required className={selectClass} defaultValue="">
                            <option value="" disabled className="bg-[#1a1a1a]">Select</option>
                            {Array.from({ length: 16 }, (_, i) => 36 + i).map(size => (
                              <option key={size} value={size} className="bg-[#1a1a1a]">{size}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 3: TEDx Experience ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">3</div>
                        <h3 id="org-section-experience" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">TEDx Experience</h3>
                      </div>

                      <div className="space-y-6">
                        <div className="space-y-3">
                          <label className={labelClass}>
                            Have you ever attended a TED or TEDx conference? <span className="text-ted-red">*</span>
                          </label>
                          <div className="flex gap-4">
                            {['Yes', 'No'].map(val => (
                              <label key={val} className="flex items-center gap-2 cursor-pointer group">
                                <input
                                  type="radio" name="attendedTedx" value={val} required
                                  onChange={(e) => setAttendedTedx(e.target.value)}
                                  className="w-4 h-4 accent-ted-red"
                                />
                                <span className="text-sm text-gray-300 group-hover:text-white transition-colors">{val}</span>
                              </label>
                            ))}
                          </div>
                          {attendedTedx === 'Yes' && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              className="mt-3 space-y-2"
                            >
                              <label htmlFor="org-attended-details" className={labelClass}>
                                Which TED/TEDx events did you attend?
                              </label>
                              <input
                                type="text" name="attendedDetails" id="org-attended-details"
                                placeholder="e.g., TEDxAmman 2024, TED2023, TEDxDubai..."
                                className={inputClass}
                              />
                            </motion.div>
                          )}
                        </div>

                        <div className="space-y-3">
                          <label className={labelClass}>
                            Have you ever volunteered or organized a TEDx event? <span className="text-ted-red">*</span>
                          </label>
                          <div className="flex gap-4">
                            {['Yes', 'No'].map(val => (
                              <label key={val} className="flex items-center gap-2 cursor-pointer group">
                                <input
                                  type="radio" name="organizedTedx" value={val} required
                                  onChange={(e) => setOrganizedTedx(e.target.value)}
                                  className="w-4 h-4 accent-ted-red"
                                />
                                <span className="text-sm text-gray-300 group-hover:text-white transition-colors">{val}</span>
                              </label>
                            ))}
                          </div>
                          {organizedTedx === 'Yes' && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              className="mt-3 space-y-4"
                            >
                              <div className="space-y-2">
                                <label htmlFor="org-organized-event" className={labelClass}>
                                  Event Name & Your Role
                                </label>
                                <input
                                  type="text" name="organizedEventName" id="org-organized-event"
                                  placeholder="e.g., TEDxPSUT, Logistics Coordinator"
                                  className={inputClass}
                                />
                              </div>
                            </motion.div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 4: Preferred Position ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">4</div>
                        <h3 id="org-section-position" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">Preferred Position</h3>
                      </div>
                      <p className="text-gray-500 text-sm mb-5 -mt-2">
                        Select the role that best suits your skills and passions. You may be assigned based on team needs.
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {POSITION_OPTIONS.map((pos) => (
                          <label
                            key={pos.value}
                            className="flex items-start gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:border-ted-red/20 hover:bg-white/[0.04] cursor-pointer transition-all duration-300 group"
                          >
                            <input
                              type="radio" name="preferredPosition" value={pos.value} required
                              className="w-4 h-4 accent-ted-red mt-0.5 flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white group-hover:text-ted-red transition-colors">{pos.label}</div>
                              <div className="text-xs text-gray-500 mt-0.5 leading-relaxed">{pos.desc}</div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 5: Uploads ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">5</div>
                        <h3 id="org-section-documents" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">Photo & Documents</h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="space-y-2">
                          <label htmlFor="org-photo" className={labelClass}>
                            Formal Photo <span className="text-ted-red">*</span>
                          </label>
                          <p className="text-xs text-gray-500 -mt-1 mb-1">
                            Please upload a professional headshot (JPEG, PNG, or WebP, max 2 MB).
                          </p>
                          <input
                            type="file" name="formalPhoto" id="org-photo" required
                            accept="image/jpeg,image/png,image/webp"
                            className="w-full text-sm text-gray-400 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border file:border-white/10 file:text-sm file:font-semibold file:bg-white/5 file:text-gray-300 hover:file:bg-white/10 file:transition-all file:duration-300 file:cursor-pointer cursor-pointer"
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-cv" className={labelClass}>
                            CV / Resume <span className="text-ted-red">*</span>
                          </label>
                          <p className="text-xs text-gray-500 -mt-1 mb-1">
                            Upload your CV or resume (PDF or Word, max {ORGANIZER_CV_MAX_MB} MB).
                          </p>
                          <input
                            type="file" name="cvResume" id="org-cv" required
                            accept=".pdf,.doc,.docx"
                            className="w-full text-sm text-gray-400 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border file:border-white/10 file:text-sm file:font-semibold file:bg-white/5 file:text-gray-300 hover:file:bg-white/10 file:transition-all file:duration-300 file:cursor-pointer cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="mt-7 rounded-2xl border border-ted-red/25 bg-ted-red/[0.04] p-5 md:p-6">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ted-red/10 text-xl" aria-hidden="true">✍️</div>
                          <div>
                            <h4 className="font-bold text-white">Confidentiality agreements</h4>
                            <p className="mt-1 text-sm leading-6 text-gray-400">
                              Download both official NDA files, review and complete them, add your signature, then upload the two signed PDFs below. Both versions are required.
                            </p>
                          </div>
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <a
                            href="/documents/TEDxAmman_Organizer_NDA_English.pdf"
                            download="TEDxAmman_Organizer_NDA_English.pdf"
                            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-center text-sm font-bold text-white transition hover:border-ted-red/40 hover:bg-white/[0.08]"
                          >
                            <span aria-hidden="true">↓</span> Download English NDA
                          </a>
                          <a
                            href="/documents/TEDxAmman_Organizer_NDA_Arabic.pdf"
                            download="TEDxAmman_Organizer_NDA_Arabic.pdf"
                            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-center text-sm font-bold text-white transition hover:border-ted-red/40 hover:bg-white/[0.08]"
                          >
                            <span aria-hidden="true">↓</span> Download Arabic NDA
                          </a>
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                          <div className="space-y-2">
                            <label htmlFor="org-nda-en" className={labelClass}>Signed English NDA <span className="text-ted-red">*</span></label>
                            <p className="text-xs text-gray-500">Completed and signed PDF, maximum 2 MB.</p>
                            <input
                              type="file" name="signedNdaEnglish" id="org-nda-en" required accept="application/pdf,.pdf"
                              className="w-full text-sm text-gray-400 file:mr-3 file:rounded-xl file:border file:border-white/10 file:bg-white/5 file:px-3 file:py-2.5 file:text-sm file:font-semibold file:text-gray-300 hover:file:bg-white/10"
                            />
                          </div>
                          <div className="space-y-2">
                            <label htmlFor="org-nda-ar" className={labelClass}>Signed Arabic NDA <span className="text-ted-red">*</span></label>
                            <p className="text-xs text-gray-500">Completed and signed PDF, maximum 2 MB.</p>
                            <input
                              type="file" name="signedNdaArabic" id="org-nda-ar" required accept="application/pdf,.pdf"
                              className="w-full text-sm text-gray-400 file:mr-3 file:rounded-xl file:border file:border-white/10 file:bg-white/5 file:px-3 file:py-2.5 file:text-sm file:font-semibold file:text-gray-300 hover:file:bg-white/10"
                            />
                          </div>
                        </div>

                        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-4">
                          <input type="checkbox" name="ndaAccepted" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-ted-red" />
                          <span className="text-sm leading-6 text-gray-300">
                            I confirm that I downloaded, reviewed, completed, and signed both NDA versions, and that the uploaded files are my final signed copies. <span className="text-ted-red">*</span>
                          </span>
                        </label>
                        <p className="mt-3 text-xs leading-5 text-gray-500">All selected files can total up to {ORGANIZER_TOTAL_MAX_MB} MB combined. The files are stored privately and are accessible only to authorized administrators.</p>
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 6: Motivation ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">6</div>
                        <h3 id="org-section-motivation" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">Your Motivation</h3>
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="org-motivation" className={labelClass}>
                          Why do you want to be part of TEDxAmman {conferenceYear}? <span className="text-ted-red">*</span>
                        </label>
                        <textarea
                          name="motivation" id="org-motivation" rows={4} required
                          placeholder={`Tell us what drives you, what impact you want to make, and how you envision your role in TEDxAmman ${conferenceYear}...`}
                          className={`${inputClass} resize-y`}
                        />
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 7: TED.com Profile ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">7</div>
                        <h3 id="org-section-ted-profile" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">Your Official TED.com Profile</h3>
                      </div>

                      <div className="mb-6 rounded-2xl border border-ted-red/25 bg-ted-red/[0.055] p-5 text-sm leading-7 text-gray-300">
                        <p className="font-bold text-white">Complete this before submitting your organizer registration.</p>
                        <p className="mt-2">Your public TED.com profile lets the TEDxAmman licensee find you in TED's Event Manager and connect your professional identity with your official TEDxAmman 2027 organizing role. It creates a lasting record of your contribution and may support role-based access to TEDx tools, including event management and media workflows.</p>
                        <ol className="mt-4 list-decimal space-y-2 pl-5">
                          <li>Create or sign in to your account at <a href="https://auth.ted.com/users/new?context=ted.www%2Fnav" target="_blank" rel="noreferrer" className="font-bold text-ted-red underline">TED.com</a>. If you already have an account, use it instead of creating a duplicate.</li>
                          <li>Use your full professional name exactly as you want it to appear publicly.</li>
                          <li>Add a clear professional headshot and a concise professional biography.</li>
                          <li>In your TED profile privacy settings, set visibility to <strong className="text-white">Everyone who visits TED</strong>.</li>
                          <li>Open <strong className="text-white">View Profile</strong> and copy the complete public URL. It should look like <span className="break-all text-gray-400">https://www.ted.com/profiles/12345678</span>.</li>
                        </ol>
                        <p className="mt-4 text-xs text-gray-500">A private profile, missing photo, incomplete name, or account-settings link can prevent us from locating you in TED's system.</p>
                      </div>

                      <div className="grid gap-5 md:grid-cols-2">
                        <div className="space-y-2">
                          <label htmlFor="org-ted-name" className={labelClass}>Full Name on TED.com <span className="text-ted-red">*</span></label>
                          <input type="text" name="tedProfileName" id="org-ted-name" required maxLength={160} placeholder="Your exact public TED profile name" className={inputClass} />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-ted-url" className={labelClass}>Public TED Profile URL <span className="text-ted-red">*</span></label>
                          <input type="url" name="tedProfileUrl" id="org-ted-url" required placeholder="https://www.ted.com/profiles/12345678" pattern="https://(www[.])?ted[.]com/profiles/[^?#]+.*" className={inputClass} />
                        </div>
                      </div>
                    </div>

                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Section 8: Additional Notes ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">9</div>
                        <h3 id="org-section-notes" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">Additional Notes</h3>
                      </div>

                      <div className="space-y-5">
                        <div className="space-y-2">
                          <label htmlFor="org-linkedin" className={labelClass}>
                            LinkedIn Profile URL <span className="text-gray-600 font-normal">(Optional)</span>
                          </label>
                          <input
                            type="url" name="linkedin" id="org-linkedin"
                            placeholder="https://linkedin.com/in/yourprofile"
                            className={inputClass}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="org-notes" className={labelClass}>
                            Anything else you'd like us to know?
                          </label>
                          <textarea
                            name="notes" id="org-notes" rows={3}
                            placeholder="Special skills, dietary restrictions, accessibility needs, or anything else you'd like to share..."
                            className={`${inputClass} resize-y`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Info Note */}
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/5">
                      <svg className="w-5 h-5 text-ted-red flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm text-gray-400 leading-relaxed">
                        After submitting your registration, the TEDxAmman team will review your application
                        and reach out to you with next steps and onboarding information.
                        <span className="text-gray-300 font-medium"> We are thrilled to have you on board!</span>
                      </p>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                    {/* ── Terms & Conditions ── */}
                    <div>
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-ted-red/10 border border-ted-red/20 flex items-center justify-center text-ted-red text-sm font-bold">8</div>
                        <h3 id="org-section-terms" tabIndex={-1} className="scroll-mt-6 text-lg font-bold text-white">Terms & Conditions</h3>
                      </div>

                      <div className="space-y-4 p-5 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                        <p className="text-sm text-gray-300 font-semibold mb-3">Please review the following terms before submitting your registration:</p>

                        <div className="space-y-3 text-sm text-gray-400 leading-relaxed">
                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">1.</span>
                            <p><span className="text-gray-300 font-medium">Voluntary Participation.</span> Your involvement as part of the TEDxAmman Organizing Team is entirely voluntary. TEDxAmman is an independently organized TED event operated by volunteers dedicated to spreading ideas worth sharing.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">2.</span>
                            <p><span className="text-gray-300 font-medium">No Guaranteed Compensation.</span> This is an unpaid, volunteer-based role. There is no salary, hourly wage, or guaranteed financial compensation associated with being part of the Organizing Team. Any payments, bonuses, reimbursements, or financial perks that may occur from time to time are entirely discretionary, non-binding, and do not establish an employment or contractual relationship.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">3.</span>
                            <p><span className="text-gray-300 font-medium">Benefits & Perks.</span> Certain benefits listed on this page (such as accommodation, transportation, merchandise, and travel opportunities) are provided where applicable and subject to availability, event logistics, sponsorship agreements, and the discretion of the TEDxAmman organizers. Benefits are not guaranteed and may vary.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">4.</span>
                            <p><span className="text-gray-300 font-medium">Confidentiality.</span> By accepting this invitation, you agree to keep all internal team communications, event plans, speaker information, partnership details, and proprietary materials confidential. Unauthorized disclosure may result in removal from the team.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">5.</span>
                            <p><span className="text-gray-300 font-medium">Commitment & Availability.</span> You are expected to commit reasonable time and effort to your designated responsibilities. If you are unable to fulfill your role, please communicate proactively with the team so responsibilities can be reassigned.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">6.</span>
                            <p><span className="text-gray-300 font-medium">Code of Conduct.</span> All team members are expected to uphold the highest standards of professionalism, respect, and integrity. Discrimination, harassment, or any behavior that violates the TEDx code of conduct will not be tolerated and may lead to immediate removal.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">7.</span>
                            <p><span className="text-gray-300 font-medium">Intellectual Property.</span> Any content, designs, materials, or creative work produced as part of your role with TEDxAmman remains the property of TEDxAmman and TED. You may reference your participation in your portfolio or resume with proper attribution.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">8.</span>
                            <p><span className="text-gray-300 font-medium">Photo & Media Release.</span> By joining the team, you consent to being photographed and filmed during TEDxAmman events and activities. These materials may be used for promotional, educational, and archival purposes.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">9.</span>
                            <p><span className="text-gray-300 font-medium">Right to Modify.</span> TEDxAmman reserves the right to modify these terms, team structure, or assigned roles at any time based on event needs and organizational requirements.</p>
                          </div>

                          <div className="flex gap-3">
                            <span className="text-ted-red font-bold mt-0.5">10.</span>
                            <p><span className="text-gray-300 font-medium">Data Privacy.</span> Your personal information will be used solely for TEDxAmman organizing purposes and will be handled in accordance with applicable data protection regulations. We will not share your data with unauthorized third parties.</p>
                          </div>
                        </div>

                        <div className="mt-6 pt-4 border-t border-white/5">
                          <label className="flex items-start gap-3 cursor-pointer group">
                            <input
                              type="checkbox"
                              required
                              checked={termsAccepted}
                              onChange={(e) => setTermsAccepted(e.target.checked)}
                              className="w-5 h-5 accent-ted-red mt-0.5 flex-shrink-0 cursor-pointer"
                            />
                            <span className="text-sm text-gray-300 leading-relaxed group-hover:text-white transition-colors">
                              I have read and agree to the above terms and conditions. I understand that my participation is voluntary and that no employment or contractual relationship is being established. <span className="text-ted-red">*</span>
                            </span>
                          </label>
                        </div>
                      </div>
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
                        id="org-submit-registration-btn"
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
                            Complete Registration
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
                          {formError || 'Unable to complete registration. Please try again.'}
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
                TEDxAmman Vision {conferenceYear}, Where Ideas Meet History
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
                  animation: `org-confetti ${piece.duration}s ${piece.delay}s ease-in forwards`,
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
                You're <span className="text-ted-red">In!</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8, duration: 0.6 }}
                className="text-gray-300 text-base md:text-lg leading-relaxed mb-4 max-w-md mx-auto"
              >
                {namedInvitee
                  ? <>{namedInvitee.firstName}, welcome to the TEDxAmman Vision {conferenceYear} Organizing Team!</>
                  : <>Welcome to the TEDxAmman Vision {conferenceYear} Organizing Team!</>
                }
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.0, duration: 0.6 }}
                className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 mb-8"
              >
                <p className="text-gray-400 text-sm leading-relaxed">
                  The TEDxAmman team will review your application and reach out with
                  your <span className="text-white font-semibold">onboarding details, team assignment, and next steps</span>.
                  You'll receive everything via email very soon.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2 text-ted-red text-sm font-semibold">

                  We are thrilled to have you on the team!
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
