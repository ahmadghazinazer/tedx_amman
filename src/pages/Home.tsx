import { ConferenceAnnouncement, ConferencePillars, ConferenceLegacyBridge } from '../components/conference/ConferenceAnnouncement';
import './HomeScreens.css';
import { motion, useMotionValue, useTransform, useScroll } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ParticleBackground from '../components/ParticleBackground';
import romanTheater from '../assets/RomanTheater.jpg?optimized';
import stringsImage from '../assets/art_guitarist-cloraa-t.jpg?optimized';
import crowdImage from '../assets/crowd_1.jpg?optimized';
import nightVibesImage from '../assets/romanethaeteratnight.jpg?optimized';
// Additional Event Images for Marquee
import audienceImage from '../../assets/audience-cq7cgpnr.jpg?optimized';
import stageSpeakerImage from '../../assets/stage_speaker-cxovhv26.jpg?optimized';
import stageWideImage from '../../assets/stage_wide-empswlzj.jpg?optimized';
import violinShowImage from '../../assets/violin_show-cgyyvnyb.jpg?optimized';
import droneShot from '../../assets/drone_shot-cajc_mji.jpg?optimized';
import drone2Image from '../../assets/drone_2-inpnhon9.jpg?optimized';
import heroVenueImage from '../../assets/hero_venue-dau8ht3h.jpg?optimized';
import venueNight1Image from '../../assets/venue_night_1-c4htbeqd.jpg?optimized';
import venueNight2Image from '../../assets/venue_night_2-bjbwthko.jpg?optimized';
import stageLightImage from '../../assets/stage_light-chgc-ovh.jpg?optimized';
import crowd3Image from '../../assets/crowd_3-cnmexq04.jpg?optimized';
import outdoorImage from '../../assets/outdoor_1-qtqsivu-.jpg?optimized';
import HomeSpeakersSection from '../components/home/HomeSpeakersSection';

import CommunitySection from '../components/home/CommunitySection';
import MilestonesSection from '../components/home/MilestonesSection';
import HistoricCollaborationSection from '../components/home/HistoricCollaborationSection';
import WhatToExpectSection from '../components/home/WhatToExpectSection';
import SchedulePreviewSection from '../components/home/SchedulePreviewSection';
import NewsletterSignup from '../components/home/NewsletterSignup';
import highlightVideo from '../assets/tedxamman_highlight.mp4';
import highlightVideoMobile from '../assets/tedxamman_highlight_mobile.mp4';

import { SEO } from '../components/SEO';
import { EventSchema } from '../components/EventSchema';
import { formatConferenceDate, getConferenceYear, is2027Edition, isPublishedSetting, isThemeAnnounced, useSiteSettings } from '../context/SiteSettingsContext';

const toEmbeddableVideoUrl = (value: string): string => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let videoId = '';

    if (host === 'youtu.be') videoId = url.pathname.slice(1).split('/')[0];
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      videoId = url.searchParams.get('v') || (url.pathname.startsWith('/embed/') ? url.pathname.split('/')[2] : '');
    }

    if (/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube-nocookie.com/embed/${videoId}`;
    }

    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
};

const MOMENT_IMAGE_SETS: string[][] = [
  [romanTheater, droneShot, drone2Image, heroVenueImage],
  [violinShowImage, stageSpeakerImage, stageLightImage, stringsImage],
  [crowdImage, crowd3Image, audienceImage, outdoorImage],
  [nightVibesImage, stageWideImage, venueNight1Image, venueNight2Image],
];

const useInView = (threshold = 0.2) => {
  const [isInView, setIsInView] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), { threshold });
    observer.observe(node);
    return () => observer.unobserve(node);
  }, [threshold]);

  return [ref, isInView] as const;
};

const Home = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings);
  const isVenuePublished = isPublishedSetting(settings.venueName);
  const isRomanTheatre = isVenuePublished && /roman\s+theat(?:re|er)/i.test(settings.venueName);
  const venueLabel = isVenuePublished ? settings.venueName : 'a venue to be announced in Amman';
  // Edition-awareness helpers
  const is2027 = is2027Edition(settings);
  const themeRevealed = isThemeAnnounced(settings);
  // Countdown is controlled centrally from the admin panel.
  const [countdown2026, setCountdown2026] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    if (settings.dateSurpriseMode || (is2027 && themeRevealed)) return;
    const target = new Date(settings.conferenceDate);
    const tick = () => {
      if (document.hidden) return;
      const now = new Date();
      const diff = Math.max(target.getTime() - now.getTime(), 0);
      setCountdown2026({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [settings.conferenceDate, settings.dateSurpriseMode, is2027, themeRevealed]);

  const location = useLocation();

  // Mouse Parallax for Hero
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const titleX = useTransform(mouseX, [-0.5, 0.5], [-20, 20]);
  const titleY = useTransform(mouseY, [-0.5, 0.5], [-20, 20]);

  // Scroll-based parallax for the ghost 2027 year
  const { scrollY } = useScroll();
  const year2027Y = useTransform(scrollY, [0, 800], [0, -160]);

  const handleHeroMouseMove = (e: React.MouseEvent) => {
    const { clientX, clientY } = e;
    const { innerWidth, innerHeight } = window;
    const x = clientX / innerWidth - 0.5;
    const y = clientY / innerHeight - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  // Moments slideshow indices
  const [momentSlides, setMomentSlides] = useState([0, 0, 0, 0]);

  useEffect(() => {
    const intervalIds: ReturnType<typeof setInterval>[] = [];
    const timeoutIds: ReturnType<typeof setTimeout>[] = [];

    MOMENT_IMAGE_SETS.forEach((set, cellIndex) => {
      const timeoutId = setTimeout(() => {
        const intervalId = setInterval(() => {
          if (document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          setMomentSlides(prev => {
            const next = [...prev];
            next[cellIndex] = (next[cellIndex] + 1) % set.length;
            return next;
          });
        }, 4000 + cellIndex * 500);
        intervalIds.push(intervalId);
      }, cellIndex * 1200);
      timeoutIds.push(timeoutId);
    });

    return () => {
      intervalIds.forEach(id => clearInterval(id));
      timeoutIds.forEach(id => clearTimeout(id));
    };
  }, []);

  // Old event date reference removed (was 2025-05-17)
  // The active 2026 countdown is in the countdown2026 state above

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
        delayChildren: 0.3,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: [0.4, 0, 0.2, 1],
      },
    },
  };

  const [locationRef, locationInView] = useInView();

  useEffect(() => {
    // Check if we should scroll to contact form
    if (location.state?.scrollToContact) {
      const contactForm = document.querySelector('form[name="contact"]');
      if (contactForm) {
        contactForm.scrollIntoView({ behavior: 'smooth' });
        // Clear the state
        window.history.replaceState({}, document.title);
      }
    }
  }, [location]);

  return (
    <>
      <SEO
        title={is2027 && themeRevealed
          ? `TEDxAmman ${conferenceYear} | ${settings.themeName}`
          : `TEDxAmman ${conferenceYear} Conference`}
        description={is2027 && themeRevealed
          ? `TEDxAmman ${conferenceYear}: ${settings.themeName}. ${settings.themeTagline} ${conferenceDateLabel} in ${venueLabel}.`
          : `TEDxAmman ${conferenceYear} takes place on ${conferenceDateLabel} at ${venueLabel}. The conference theme will be announced soon.`}
        path="/"
      />
      <EventSchema />
      <div className="home-page">
        {settings.livestreamEnabled && settings.livestreamUrl ? (
          <section className="relative w-full h-[100dvh] bg-black pt-16 flex flex-col">
            <div className="absolute inset-0 z-0">
              <iframe
                  loading="lazy"
                src={toEmbeddableVideoUrl(settings.livestreamUrl)}
                title="TEDxAmman live stream"
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            {/* Live indicator overlay */}
            <div className="absolute top-24 left-6 z-10 flex items-center gap-2 px-4 py-1.5 bg-red-600/90 text-white rounded-sm backdrop-blur-md text-sm font-bold tracking-widest uppercase  shadow-red-900/50">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              Live Now
            </div>
          </section>
        ) : (
          <>
        {/* ═══════════════════════════════════════════════════════════════════
            TEDxAmman 2026 - CINEMATIC ANNOUNCEMENT
            ═══════════════════════════════════════════════════════════════════ */}
        {is2027 && themeRevealed ? <ConferenceAnnouncement settings={settings} /> : (
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#030303] pt-16">
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 20%, rgba(230,43,30,0.09), transparent 65%)' }} />

          {/* === DECORATIVE HORIZONTAL LINES === */}
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-[22%] left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/[0.06] to-transparent origin-center z-10"
          />
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.5, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-[22%] left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/10 to-transparent origin-center z-10"
          />

          {/* === MAIN CONTENT === */}
          <div className="relative z-20 w-full max-w-5xl mx-auto px-6 flex flex-col items-center text-center">

            {/* Giant year - ghosted background with scroll parallax */}
            <motion.div
              initial={false}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              transition={{ duration: 1.4, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              style={{ y: year2027Y }}
              className="mb-2 relative"
            >
              <span className="text-[7rem] sm:text-[9rem] md:text-[12rem] lg:text-[15rem] font-black leading-none tracking-[-0.06em] text-transparent bg-clip-text bg-gradient-to-b from-white/[0.12] via-white/[0.06] to-transparent select-none">
                {conferenceYear}
              </span>
              {/* Red accent line under year */}
              <motion.div
                initial={false}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.8, delay: 1, ease: "easeOut" }}
                className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 w-20 sm:w-28 h-1 bg-gradient-to-r from-transparent via-ted-red to-transparent origin-center"
              />
            </motion.div>

            {/* TEDxAmman - overlapping the year */}
            <motion.div
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="-mt-14 sm:-mt-20 md:-mt-28 mb-5 relative z-10"
            >
              <h2 className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.5rem] font-black tracking-tight leading-none">
                <span className="text-ted-red drop-shadow-[0_0_40px_rgba(230,43,30,0.35)]" style={{ textShadow: '0 0 60px rgba(230,43,30,0.2)' }}>
                  TED<motion.span
                    animate={{
                      textShadow: [
                        '0 0 20px rgba(230,43,30,0.4)',
                        '0 0 70px rgba(230,43,30,1.0), 0 0 140px rgba(230,43,30,0.3)',
                        '0 0 20px rgba(230,43,30,0.4)',
                      ],
                    }}
                    transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 2.5 }}
                  >x</motion.span>
                </span>
                <span className="text-white drop-shadow-[0_2px_20px_rgba(0,0,0,0.5)]">Amman</span>
              </h2>
            </motion.div>

            {/* Tagline - word by word stagger */}
            <motion.div
              className="text-2xl sm:text-3xl md:text-4xl font-bold mb-5 leading-snug flex items-center justify-center gap-2 sm:gap-3 flex-wrap"
            >
              {(is2027 && themeRevealed ? ['Is', 'Going'] : ['Is', 'Coming']).map((word, i) => (
                <motion.span
                  key={word}
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.7 + i * 0.15 }}
                  className="text-white"
                >
                  {word}
                </motion.span>
              ))}
              <motion.span
                initial={false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.8, delay: 1.1, ease: [0.16, 1, 0.3, 1] }}
                className="text-ted-red font-black relative"
              >
                {is2027 && themeRevealed ? 'Beyond' : 'Back'}
                <motion.span
                  initial={false}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.5, delay: 1.6 }}
                  className="absolute -bottom-1 left-0 w-full h-[3px] bg-ted-red shadow-[0_0_12px_rgba(230,43,30,0.8)] origin-left"
                />
              </motion.span>
            </motion.div>

            {/* Description: staggered line-by-line slide-up reveal */}
            <div className="text-base sm:text-lg text-gray-400 max-w-xl mx-auto mb-10 font-light text-center">
              {(is2027 && themeRevealed ? [
                settings.themeTagline,
                isRomanTheatre
                  ? 'From the ancient stones of the Roman Theatre to a global stage'
                  : 'TEDxAmman is returning to the heart of Amman',
                'with talks, conversations,',
                'and new perspectives from our community.',
              ] : isRomanTheatre ? [
                'From the ancient stones of the Roman Theatre',
                'to a global stage - TEDxAmman is returning',
                'to the heart of Amman with talks,',
                'conversations, and new perspectives.',
              ] : [
                'TEDxAmman is returning to the heart of Amman',
                'with talks, conversations,',
                'and new perspectives from our community.',
              ]).map((line, i) => (
                <span key={i} className="block overflow-hidden leading-relaxed">
                  <motion.span
                    className="block"
                    initial={false}
                    animate={{ y: '0%' }}
                    transition={{ duration: 0.75, delay: 1.25 + i * 0.13, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </div>

            {/* Conference date announcement */}
            {settings.dateSurpriseMode ? (
              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.4, duration: 0.8 }}
                className="mb-14 w-full max-w-xl mx-auto px-6 sm:px-10 py-8 border-y border-white/10 text-center flex flex-col items-center justify-center"
              >
                {/* Content */}
                <div className="relative z-10 flex flex-col items-center">

                  <h3 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight mb-2 group-hover:text-red-50 transition-colors">
                    {settings.dateSurpriseText || '2027 · The Countdown Begins'}
                  </h3>

                  <p className="text-xs sm:text-sm text-gray-400 font-medium max-w-sm tracking-wide mt-1">
                    {isVenuePublished
                      ? `TEDxAmman returns at ${settings.venueName}. Stay tuned as the next chapter takes shape.`
                      : 'TEDxAmman returns to Amman. Venue and programme details will be announced through our official channels.'}
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.4, duration: 0.8 }}
                className="mb-14 flex flex-col items-center justify-center gap-5"
              >
                <div className="flex items-center justify-center gap-2.5 sm:gap-3 md:gap-4">
                  {[
                    { value: countdown2026.days, label: 'Days' },
                    { value: countdown2026.hours, label: 'Hours' },
                    { value: countdown2026.minutes, label: 'Min' },
                    { value: countdown2026.seconds, label: 'Sec' },
                  ].map((item, idx) => (
                    <div key={item.label} className="flex items-center gap-2.5 sm:gap-3 md:gap-4">
                      <div className="flex flex-col items-center group">
                        <div className="relative w-[4.2rem] h-[4.2rem] sm:w-[5.2rem] sm:h-[5.2rem] md:w-24 md:h-24">
                          {/* Glow layer for seconds */}
                          {idx === 3 && (
                            <motion.div
                              animate={{ opacity: [0.3, 0.6, 0.3] }}
                              transition={{ duration: 1, repeat: Infinity }}
                              className="absolute inset-0 rounded-2xl bg-ted-red/10 blur-md"
                            />
                          )}
                          <div className={`relative w-full h-full rounded-2xl border flex items-center justify-center transition-all duration-500 ${idx === 3
                            ? 'bg-ted-red/[0.06] border-ted-red/25 shadow-[0_0_25px_rgba(230,43,30,0.12)]'
                            : 'bg-white/[0.03] border-white/[0.07] group-hover:border-white/[0.12]'
                            }`}>
                            <span className={`text-2xl sm:text-3xl md:text-4xl font-black tabular-nums ${idx === 3 ? 'text-ted-red' : 'text-white'
                              }`}>
                              {String(item.value).padStart(2, '0')}
                            </span>
                          </div>
                        </div>
                        <span className="text-[9px] sm:text-[10px] text-gray-600 uppercase tracking-[0.2em] mt-2.5 font-semibold">{item.label}</span>
                      </div>
                      {idx < 3 && <span aria-hidden="true" className="-mt-5 text-xl text-gray-500">:</span>}
                    </div>
                  ))}
                </div>
                <p className="text-sm font-black uppercase tracking-[0.18em] text-white sm:text-base">
                  {conferenceDateLabel}
                </p>
              </motion.div>
            )}

            {/* Scroll indicator */}
            <motion.div
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.8, duration: 1 }}
              className="flex flex-col items-center gap-4"
            >
              <div className="flex items-center gap-3">
                <motion.div initial={false} animate={{ scaleX: 1 }} transition={{ delay: 2, duration: 0.8 }} className="w-8 h-px bg-gradient-to-r from-transparent to-white/20 origin-right" />
                <span className="text-gray-600 text-[10px] tracking-[0.35em] uppercase font-semibold">
                  Explore Our 2025 Journey Below
                </span>
                <motion.div initial={false} animate={{ scaleX: 1 }} transition={{ delay: 2, duration: 0.8 }} className="w-8 h-px bg-gradient-to-l from-transparent to-white/20 origin-left" />
              </div>
              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              >
                <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 14l-7 7m0 0l-7-7m7 7V3" /></svg>
              </motion.div>
            </motion.div>
          </div>
        </section>

        )}

        {/* ═══════════════════════════════════════════════════════════════════
            MARQUEE TICKER STRIP
            ═══════════════════════════════════════════════════════════════════ */}
        {!(is2027 && themeRevealed) && (
        <div className="relative overflow-hidden bg-ted-red select-none" aria-hidden="true">
          <motion.div
            animate={{ x: ['0%', '-50%'] }}
            transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
            className="flex whitespace-nowrap py-[10px]"
          >
            {[...Array(2)].map((_, rep) => (
              <span key={rep} className="inline-flex items-center flex-none">
                {[
                  'Ideas Change Everything',
                  'AMMAN 2027',
                  is2027 && themeRevealed ? 'BEYOND WHY' : 'THE ROMAN THEATRE',
                  is2027 && themeRevealed ? 'BEYOND YPS · BEYOND INTELLIGENCE · BEYOND SELF' : 'INSPIRING CHANGE',
                  'BOLDER VOICES',
                  'GLOBAL IDEAS',
                  'WHERE IDEAS MEET HISTORY',
                  'TEDxAmman IS BACK',
                ].map((word, i) => (
                  <span key={i} className="inline-flex items-center">
                    <span className="text-white/90 font-black text-[9px] sm:text-[10px] tracking-[0.3em] uppercase px-5 sm:px-7">{word}</span>
                    <span className="text-white/30 text-sm">✦</span>
                  </span>
                ))}
              </span>
            ))}
          </motion.div>
        </div>

        )}

        {/* ═══════════════════════════════════════════════════════════════════
            BEYOND WHY: 2025 → 2027 STORY SECTION
            Only shown when activeEdition=2027 and theme is announced
            ═══════════════════════════════════════════════════════════════════ */}
        {is2027 && themeRevealed && <ConferencePillars settings={settings} />}

        {/* ═══════════════════════════════════════════════════════════════════
            ORIGINAL 2025 HERO - "The Power of Why" (Preserved)
            ═══════════════════════════════════════════════════════════════════ */}
        {/* Hero Section */}
        {is2027 && themeRevealed ? <ConferenceLegacyBridge /> : (
        <section
          className="relative min-h-screen flex items-center justify-center overflow-hidden bg-ted-black pt-16"
          onMouseMove={handleHeroMouseMove}
          onMouseLeave={() => {
            mouseX.set(0);
            mouseY.set(0);
          }}
        >
          <div className="absolute inset-0 bg-black/30 z-10" />
          <ParticleBackground />

          {/* Cinematic radial vignette */}
          <div
            className="absolute inset-0 pointer-events-none z-10"
            style={{ background: 'radial-gradient(ellipse 80% 65% at 50% 50%, transparent 25%, rgba(0,0,0,0.78) 100%)' }}
          />
          {/* Top-left red corner accent */}
          <div className="absolute top-0 left-0 w-72 h-72 bg-gradient-to-br from-ted-red/8 to-transparent pointer-events-none z-10" />
          {/* Bottom-right red corner accent */}
          <div className="absolute bottom-0 right-0 w-72 h-72 bg-gradient-to-tl from-ted-red/6 to-transparent pointer-events-none z-10" />

          <div className="relative z-20 w-full container-padding flex flex-col items-center justify-center text-white text-center -translate-y-12 sm:-translate-y-20">
            {/* Center Red Ambient Glow Blob */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] sm:w-[500px] sm:h-[500px] rounded-full bg-[rgba(230,43,30,0.18)] blur-[140px] pointer-events-none" />

            {/* Main Brand with Parallax Tilt */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              style={{ x: titleX, y: titleY }}
              className="text-6xl sm:text-7xl md:text-[7rem] lg:text-[8rem] font-bold mb-4 tracking-tight relative leading-none"
            >
              <span
                className="text-ted-red"
                style={{ textShadow: "0 0 10px rgba(230,43,30,0.15)" }}
              >
                TEDx
              </span>
              <span className="text-[#FFFFFF]">Amman</span>
            </motion.h1>

            {/* Subtitle / Theme */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="text-4xl sm:text-5xl md:text-[4.5rem] font-bold mb-4 relative z-20 leading-tight"
            >
              <div className="text-white">
                <span
                  className="bg-clip-text text-transparent bg-gradient-to-r from-[#e5e7eb] via-white to-[#e5e7eb] animate-shimmer inline-block drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]"
                  style={{ backgroundSize: '200% auto' }}
                >
                  The Power of
                </span>{" "}
                <span
                  className="text-ted-red relative inline-block drop-shadow-[0_0_15px_rgba(230,43,30,0.8)]"
                >
                  Why
                  {/* Glowing Underline - Matches Screenshot Details */}
                  <span className="absolute left-0 -bottom-2 sm:-bottom-3 w-full h-[5px] bg-ted-red shadow-[0_0_15px_rgba(230,43,30,0.9),_0_0_30px_rgba(230,43,30,0.6)]"></span>
                </span>
              </div>
            </motion.div>

            {/* Slogan */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-lg sm:text-xl md:text-2xl text-[#9CA3AF] font-light"
            >
              Where Ideas Meet History
            </motion.p>
          </div>

          {/* Minimalistic Scroll Indicator (Attached to bottom of section) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 1 }}
            className="absolute bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 z-20"
          >
            <span className="text-[#9CA3AF] tracking-[0.3em] text-[10px] uppercase font-semibold">SCROLL</span>
            <div className="w-[1px] h-10 bg-gray-800 relative flex justify-center overflow-hidden">
              <motion.div
                animate={{ y: ["-100%", "100%"] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                className="w-full h-1/2 bg-ted-red absolute top-0"
              />
            </div>
          </motion.div>
        </section>
        )}
        </>
        )}

        {/* TED Global Idea Search Video */}
        {settings.tedGlobalIdeaSearchVideoUrl && (
          <section className="py-20 md:py-24 bg-black relative overflow-hidden border-t border-white/5">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,43,30,0.15),transparent_70%)] pointer-events-none" />
            <div className="max-w-6xl mx-auto px-4 relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center mb-10 md:mb-14"
              >
                <div className="inline-flex items-center gap-2 text-ted-red text-xs font-bold uppercase mb-4">

                  {settings.tedGlobalIdeaSearchLabel || (is2027 ? 'TEDxAmman 2025 Initiative' : 'Featured Initiative')}
                </div>
                <h2 className="text-3xl md:text-5xl font-extrabold text-white mb-4">
                  TED <span className="text-ted-red">Global Idea Search</span>
                </h2>
                <p className="text-gray-400 text-lg max-w-2xl mx-auto font-light">
                  {is2027
                    ? 'In 2025, TEDxAmman was one of only 9 TEDx communities selected worldwide to run a TED Global Idea Search, resulting in a speaker chosen for TED 2026 in Vancouver.'
                    : 'Watch the incredible ideas that spark global conversations.'}
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: 0.2 }}
                className="home-video-frame relative rounded-2xl md:rounded-[2rem] overflow-hidden shadow-[0_0_50px_rgba(230,43,30,0.15)] border border-white/10 mx-auto max-w-5xl"
              >
                <iframe
                  loading="lazy"
                  src={toEmbeddableVideoUrl(settings.tedGlobalIdeaSearchVideoUrl)}
                  title="TED Global Idea Search"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full aspect-video border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </motion.div>
            </div>
          </section>
        )}

        {/* Community Stats Section */}
        <CommunitySection />

        {/* Highlight Video Section */}
        <section className="py-20 md:py-24 bg-[#0a0a0a] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,43,30,0.1),transparent_70%)] pointer-events-none" />
          <div className="max-w-6xl mx-auto px-4 relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-10 md:mb-14"
            >
              <h2 className="text-3xl md:text-5xl font-extrabold text-white mb-4">
                Experience the <span className="text-ted-red">Highlight</span>
              </h2>
              <p className="text-gray-400 text-lg max-w-2xl mx-auto font-light">
                Relive the most breathtaking moments and powerful ideas from TEDxAmman. A journey of passion, inspiration, and community.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="home-video-frame relative rounded-2xl md:rounded-[2rem] overflow-hidden shadow-[0_0_50px_rgba(230,43,30,0.15)] border border-white/10 mx-auto max-w-5xl group"
            >
              <div className="absolute inset-0 bg-ted-red/20 opacity-0 group-hover:opacity-100 blur-3xl transition-opacity duration-1000 -z-10" />

              <video
                className="w-full h-auto aspect-video object-cover bg-black"
                controls
                playsInline
                preload="none"
                poster={stageWideImage}
              >
                <source media="(max-width: 640px)" src={highlightVideoMobile} type="video/mp4" />
                <source src={highlightVideo} type="video/mp4" />
                Your browser does not support embedded video.
              </video>
            </motion.div>
          </div>
        </section>

        {/* Moments Section */}
        <section className="home-moments py-24 md:py-32 bg-white overflow-hidden relative">
          <div className="text-center mb-16 px-4 space-y-4">
            <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
                Moments from <span className="text-ted-red">TEDxAmman</span>
              </h2>
              <p className="text-gray-500 text-lg font-light mt-3">A glimpse into the magic.</p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 max-w-6xl mx-auto px-4">
            {/* Left: Roman Theater - spans 5 cols */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-5 relative h-[300px] lg:h-auto rounded-2xl overflow-hidden group cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
            >
              {MOMENT_IMAGE_SETS[0].map((img, idx) => (
                <img
                  key={idx}
                  src={img}
                  alt="The Roman Theater"
                  loading="lazy"
                  decoding="async"
                  className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[0] === idx ? 'opacity-100' : 'opacity-0'}`}
                />
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-end p-6 md:p-8 pb-8 z-10">
                <h3 className="text-2xl font-bold text-white mb-1 drop-shadow-md">The Roman Theater</h3>
                <p className="text-gray-300 text-sm drop-shadow-md">History lit by ideas.</p>
              </div>
            </motion.div>

            {/* Right side - spans 7 cols */}
            <div className="lg:col-span-7 flex flex-col gap-4 sm:gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                {/* Live Arts */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.1 }}
                  className="home-moments__tile relative h-[250px] lg:h-[280px] rounded-2xl overflow-hidden group cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
                >
                  {MOMENT_IMAGE_SETS[1].map((img, idx) => (
                    <img
                      key={idx}
                      src={img}
                      alt="Live Arts"
                      loading="lazy"
                      decoding="async"
                      className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[1] === idx ? 'opacity-100' : 'opacity-0'}`}
                    />
                  ))}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-6 pb-6 z-10">
                    <h3 className="text-xl font-bold text-white mb-1 drop-shadow-md">Live Arts</h3>
                    <p className="text-gray-300 text-sm drop-shadow-md">Mesmerizing performances.</p>
                  </div>
                </motion.div>
                {/* Engagement */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.2 }}
                  className="home-moments__tile relative h-[250px] lg:h-[280px] rounded-2xl overflow-hidden group cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
                >
                  {MOMENT_IMAGE_SETS[2].map((img, idx) => (
                    <img
                      key={idx}
                      src={img}
                      alt="Engagement"
                      loading="lazy"
                      decoding="async"
                      className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[2] === idx ? 'opacity-100' : 'opacity-0'}`}
                    />
                  ))}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-6 pb-6 z-10">
                    <h3 className="text-xl font-bold text-white mb-1 drop-shadow-md">Engagement</h3>
                    <p className="text-gray-300 text-sm drop-shadow-md">Every moment counts.</p>
                  </div>
                </motion.div>
              </div>
              {/* Night Vibes */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="home-moments__tile relative h-[250px] lg:h-[240px] rounded-2xl overflow-hidden group cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
              >
                {MOMENT_IMAGE_SETS[3].map((img, idx) => (
                  <img
                    key={idx}
                    src={img}
                    alt="Night Vibes"
                    loading="lazy"
                    decoding="async"
                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[3] === idx ? 'opacity-100' : 'opacity-0'}`}
                  />
                ))}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-6 pb-6 z-10">
                  <h3 className="text-xl font-bold text-white mb-1 drop-shadow-md">Night Vibes</h3>
                  <p className="text-gray-300 text-sm drop-shadow-md">Under the stars.</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Upcoming conference venue. Historical Roman Theatre content remains on the 2025 legacy page. */}
        <motion.section
          ref={locationRef}
          initial="hidden"
          animate={locationInView ? "visible" : "hidden"}
          variants={containerVariants}
          className="home-venue relative min-h-[100svh] bg-ted-black text-white overflow-hidden py-16"
        >
          <div className="absolute inset-0">
            {isRomanTheatre && (
              <img
                src={romanTheater}
                alt={settings.venueName}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover opacity-40"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-ted-black via-ted-black/90 to-transparent" />
            {!isRomanTheatre && <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_40%,rgba(230,43,30,0.16),transparent_38%)]" />}
          </div>

          <div className="container-padding relative z-10 min-h-[calc(100svh-8rem)] flex items-center">
            <motion.div
              variants={itemVariants}
              className="max-w-2xl space-y-6"
            >
              <span className="inline-block text-ted-red text-sm font-semibold">
                {is2027 && themeRevealed ? '2027 Planned Venues' : isVenuePublished ? '2027 Conference Venue' : 'Venue Announcement'}
              </span>
              <h2 className="text-5xl md:text-6xl font-bold">
                {isVenuePublished ? settings.venueName : <>Venue <span className="text-ted-red">To Be Announced</span></>}
              </h2>
              <p className="text-xl md:text-2xl text-gray-300 font-light leading-relaxed">
                {is2027 && themeRevealed
                  ? 'The proposed setting connects the Roman Theatre, Odeon Theatre and Hashemite Square in downtown Amman. Arrival, access and programme details will follow as plans are confirmed.'
                  : isRomanTheatre
                  ? 'Join us at the iconic Roman Theatre, a magnificent 2nd-century landmark in the heart of downtown Amman.'
                  : isVenuePublished
                    ? 'The official venue is now part of the TEDxAmman 2027 conference story. Full arrival and accessibility information will be published here.'
                    : 'The TEDxAmman 2027 venue is being finalized. Only details published through this website and our official social channels should be treated as confirmed.'}
              </p>
              {isRomanTheatre && <div className="space-y-5 text-gray-300 mt-8">
                <div className="flex items-center space-x-4 group">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-ted-red flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  <span className="text-lg group-hover:text-white transition-colors">Downtown Amman, Jordan</span>
                </div>
                <div className="flex items-center space-x-4 group">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-ted-red flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                  <span className="text-lg group-hover:text-white transition-colors">6,000 seat capacity</span>
                </div>
                <div className="flex items-center space-x-4 group">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-ted-red flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <span className="text-lg group-hover:text-white transition-colors">Built in the 2nd century AD</span>
                </div>
              </div>}

              {/* CTA Buttons */}
              <div className="pt-8 flex flex-wrap gap-4">
                {isVenuePublished && settings.venueUrl && <motion.a
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  href={settings.venueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-3 bg-ted-red px-8 py-4 rounded-xl text-base font-bold hover:bg-red-700 transition-colors duration-300 text-white shadow-lg shadow-red-900/30"
                >
                  <span>Get Directions</span>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </motion.a>}
                <motion.div whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.97 }}>
                  <Link
                    to="/location"
                    className="inline-flex items-center space-x-3 bg-white/5 backdrop-blur-sm text-white px-8 py-4 rounded-xl text-base font-bold border border-white/20 hover:bg-white/10 transition-colors duration-300"
                  >
                    <span>Learn More</span>
                    <span>→</span>
                  </Link>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </motion.section>

        <HomeSpeakersSection />
        {/* Milestones & Final Flow Sections */}
        <MilestonesSection />
        <HistoricCollaborationSection />
        {!(is2027 && themeRevealed) && <WhatToExpectSection />}
        <SchedulePreviewSection />
        <NewsletterSignup />

      </div>
    </>
  );
};

export default Home;
