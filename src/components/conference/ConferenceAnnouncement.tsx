import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FiArrowUpRight, FiCalendar, FiCpu, FiHeart, FiMapPin, FiUsers } from 'react-icons/fi';
import { formatConferenceDate, getActivePillars, type SiteSettings } from '../../context/SiteSettingsContext';
import { PILLAR_DETAILS } from '../../content/conference2027';
import { getConferenceCountdown } from '../../utils/conference-countdown';
import storyStage from '../../../assets/audience-cq7cgpnr.jpg?optimized';
import storyAudience from '../../../assets/stage_wide-empswlzj.jpg?optimized';
import storyPerformance from '../../../assets/violin_show-cgyyvnyb.jpg?optimized';
import './ConferenceHero.css';
import './ConferenceLegacyStory.css';

const linkStyle = 'inline-flex items-center justify-center gap-3 rounded-full px-7 py-3.5 text-sm sm:text-base font-bold transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ted-red';
const pillarIcons = { yps: FiUsers, tech: FiCpu, self: FiHeart };

function ConferenceCountdown({ date, active }: { date: string; active: boolean }) {
  const [remaining, setRemaining] = useState(() => getConferenceCountdown(date));
  useEffect(() => {
    setRemaining(getConferenceCountdown(date));
    if (!active) return;
    const timer = window.setInterval(() => setRemaining(getConferenceCountdown(date)), 1000);
    return () => window.clearInterval(timer);
  }, [date, active]);

  if (!remaining) return null;
  if (remaining.reached) return <p className="conference-countdown__heading">The next chapter is here.</p>;
  return (
    <div className="conference-countdown" role="group" aria-label="Countdown to the planned conference date">
      <p className="conference-countdown__heading">The next chapter begins in</p>
      <dl className="conference-countdown__digits">
        {(['days', 'hours', 'minutes', 'seconds'] as const).map(unit => (
          <div key={unit} className="conference-countdown__unit">
            <dt>{unit}</dt>
            <dd>{String(remaining[unit]).padStart(2, '0')}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function ConferenceFacts({ settings, showVenue = true }: { settings: SiteSettings; showVenue?: boolean }) {
  return (
    <dl className={`grid gap-7 rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.05] to-white/[0.015] px-6 py-7 text-left shadow-[0_16px_60px_rgba(0,0,0,0.2)] md:gap-0 sm:px-8 sm:py-8 ${showVenue ? 'md:grid-cols-[1fr_1.8fr_0.9fr]' : 'md:grid-cols-2'}`}>
      <div className="md:pr-7">
        <dt className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400"><FiCalendar aria-hidden="true" className="text-ted-red text-base" />Planned date</dt>
        <dd className="mt-3 text-xl font-bold sm:text-2xl"><time dateTime={settings.conferenceDate.slice(0, 10)}>{formatConferenceDate(settings, { month: 'long', day: 'numeric', year: 'numeric' }, true)}</time></dd>
      </div>
      {showVenue && <div className="border-y border-white/10 py-6 md:border-y-0 md:border-x md:px-7 md:py-0">
        <dt className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400"><FiMapPin aria-hidden="true" className="text-ted-red text-base" />Planned venues</dt>
        <dd className="mt-3 text-base leading-relaxed text-gray-200 sm:text-lg">{settings.venueName}</dd>
      </div>}
      <div className={`md:pl-7 ${showVenue ? '' : 'border-t border-white/10 pt-6 md:border-t-0 md:border-l md:pt-0'}`}>
        <dt className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400"><FiUsers aria-hidden="true" className="text-ted-red text-base" />Expected attendance</dt>
        <dd className="mt-2 text-4xl font-bold tracking-tight">4,000<span className="text-ted-red">+</span></dd>
      </div>
    </dl>
  );
}

export function ConferenceAnnouncement({ settings }: { settings: SiteSettings }) {
  const reducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef);
  const [pageVisible, setPageVisible] = useState(!document.hidden);

  useEffect(() => {
    const updateVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  return (
    <section ref={sectionRef} aria-label="TEDxAmman 2027" className="conference-hero">
      <div aria-hidden="true" className="conference-hero__backdrop" data-animated={!reducedMotion && pageVisible && inView}>
        <div className="conference-hero__light conference-hero__light--left" />
        <div className="conference-hero__light conference-hero__light--right" />
        <div className="conference-hero__arcs conference-hero__arcs--left"><i /><i /><i /></div>
        <div className="conference-hero__arcs conference-hero__arcs--right"><i /><i /><i /></div>
        <div className="conference-hero__ribbon conference-hero__ribbon--one" />
        <div className="conference-hero__ribbon conference-hero__ribbon--two" />
        <div className="conference-hero__horizon" />
      </div>
      <div className="conference-hero__content">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="conference-hero__intro"
        >
          <p className="conference-hero__eyebrow">TEDxAmman 2027 <span aria-hidden="true">/</span> <span>Where ideas meet history</span></p>
          <div className="conference-hero__brand">
            <span aria-hidden="true" className="conference-hero__year">2027</span>
            <h1 className="conference-hero__wordmark"><span className="text-ted-red">TEDx</span><span className="text-white">Amman</span><span className="sr-only"> 2027 — {settings.themeName}</span></h1>
          </div>
          <h2 className="conference-hero__theme">
            {settings.themeName === 'BEYOND WHY' ? <><span>Beyond </span><span className="conference-hero__why">Why</span></> : settings.themeName}
          </h2>
          <p className="conference-hero__tagline">{settings.themeTagline}</p>
          <p className="conference-hero__description">From asking why to exploring what comes next. Youth, technology and the human experience meet in the heart of Amman.</p>
          <a href="#pillars" className={`${linkStyle} conference-hero__cta ted-action`}><span className="ted-action-label">Get to know the theme</span></a>
        </motion.div>
        {!settings.dateSurpriseMode && <ConferenceCountdown date={settings.conferenceDate} active={pageVisible && inView} />}
      </div>
    </section>
  );
}

export function ConferencePillars({ settings, expanded = false }: { settings: SiteSettings; expanded?: boolean }) {
  const pillars = getActivePillars(settings);
  return (
    <section id="pillars" aria-labelledby="conference-pillars-heading" className={`relative bg-[#0a0a0a] text-white py-16 sm:py-24 scroll-mt-24 overflow-hidden ${expanded ? '' : 'conference-theme'}`}>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
      <div className="container-padding relative">
        {expanded ? <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <p className="text-ted-red font-semibold text-xs sm:text-sm uppercase tracking-[0.2em]">The conversations ahead</p>
          <h2 id="conference-pillars-heading" className="mt-4 text-3xl sm:text-5xl font-bold tracking-tight leading-tight">Three pillars.<br className="sm:hidden" /> <span className="text-ted-red">A shared future.</span></h2>
          <p className="mt-5 text-base sm:text-lg text-gray-400 font-light leading-relaxed">BEYOND WHY connects the choices we make as a generation, the technologies we build, and the people we become. Youth, Peace & Security leads this conversation.</p>
        </div> : <div className="conference-theme__introduction">
          <div>
            <p className="conference-theme__eyebrow"><span aria-hidden="true" />Get to know the theme</p>
            <h2 id="conference-pillars-heading" className="conference-theme__heading">From curiosity<br />to <span>action.</span></h2>
          </div>
          <div className="conference-theme__story">
            <p className="conference-theme__lead">We spent 2025 asking why.<br />In 2027, we explore what we do with the answer.</p>
            <p>Beyond Why explores how curiosity becomes action, how ideas shape our communities, and how understanding changes who we become.</p>
            <p className="conference-theme__caption">Three pillars. A shared future.</p>
          </div>
        </div>}
        <div className={expanded ? 'space-y-8' : 'grid gap-5 lg:grid-cols-3 lg:gap-6'}>
          {pillars.map((pillar, index) => {
            const detail = PILLAR_DETAILS[pillar.id];
            const Icon = pillarIcons[pillar.id];
            return (
              <article key={pillar.id} id={`pillar-${pillar.id}`} className={`relative rounded-[1.75rem] border bg-gradient-to-br from-white/[0.045] to-white/[0.015] p-6 sm:p-8 scroll-mt-24 transition-[border-color,transform] duration-300 ${pillar.id === 'yps' ? 'border-ted-red/30' : 'border-white/10'} ${expanded ? 'grid gap-8 lg:grid-cols-[1fr_1fr]' : 'conference-theme__pillar hover:border-ted-red/35'}`}>
                <div className="flex flex-col min-w-0 h-full">
                  <div className="flex items-center justify-between gap-4">
                    <Icon aria-hidden="true" className="text-ted-red w-7 h-7" />
                    <span className="text-gray-500 font-semibold text-xs tracking-[0.16em]">{String(index + 1).padStart(2, '0')} / {pillar.editorialWord}</span>
                  </div>
                  <div className="mt-7">
                    <p className={`text-[10px] font-semibold tracking-[0.16em] uppercase mb-3 ${pillar.id === 'yps' ? 'text-ted-red' : 'text-gray-500'}`}>{pillar.id === 'yps' ? 'Primary pillar' : 'Conference pillar'}</p>
                    <h3 className="text-2xl sm:text-[1.7rem] font-bold tracking-tight leading-tight">{pillar.title}</h3>
                    <p className="mt-2 text-sm text-gray-400">{detail.focus}</p>
                  </div>
                  <p className="mt-6 text-base font-medium text-gray-200 leading-relaxed">{pillar.question}</p>
                  <p className="mt-4 text-sm text-gray-400 leading-relaxed font-light">{pillar.description}</p>
                  {!expanded && <Link className="inline-flex items-center justify-between gap-5 mt-auto pt-7 text-sm font-semibold text-white hover:text-ted-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-ted-red" to={`/theme#pillar-${pillar.id}`}>Explore this pillar <FiArrowUpRight aria-hidden="true" className="text-ted-red text-lg" /></Link>}
                </div>
                {expanded && <div className="border-t border-white/10 pt-6 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
                  <h4 className="font-semibold text-gray-200">What we’re exploring</h4>
                  <ul className="mt-4 space-y-3">{detail.topics.map(topic => <li key={topic} className="border-b border-white/10 pb-3 text-sm text-gray-400">{topic}</li>)}</ul>
                  <h4 className="mt-6 font-semibold text-gray-200">Proposed experiences</h4>
                  <p className="mt-2 text-sm text-gray-400 leading-relaxed">{detail.format}</p>
                  <h4 className="mt-6 font-semibold text-gray-200">Potential collaborators</h4>
                  <p className="mt-2 text-sm text-gray-400 leading-relaxed">{detail.partners}. These are areas for collaboration, not confirmed partnerships.</p>
                </div>}
              </article>
            );
          })}
        </div>
        {expanded && <p className="max-w-4xl mx-auto mt-8 text-xs sm:text-sm text-gray-400 text-center leading-relaxed">These pillars guide the developing programme. Formats, activations and the Partner Village remain proposed; the final programme will be announced separately.</p>}
      </div>
    </section>
  );
}

export function ConferenceLegacyBridge() {
  const moments = [
    { image: storyStage, alt: 'The illuminated Roman Theatre and audience at TEDxAmman 2025', label: 'The setting', position: '55% 50%' },
    { image: storyAudience, alt: 'The TEDxAmman 2025 audience overlooking the stage in downtown Amman', label: 'The connection', position: '60% 55%' },
    { image: storyPerformance, alt: 'A violinist performing before the Roman Theatre audience at TEDxAmman 2025', label: 'The artistry', position: '48% 55%' },
  ];

  return (
    <section id="our-story" aria-labelledby="legacy-story-heading" className="conference-legacy-story bg-[#050505] text-white py-14 sm:py-20 border-t border-white/5">
      <div className="container-padding">
        <div className="grid gap-7 md:grid-cols-[1.4fr_1fr] md:items-center">
          <div><p className="text-ted-red text-xs font-semibold uppercase tracking-[0.2em]">Our 2025 story</p><h2 id="legacy-story-heading" className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight">We asked why.<br />Now we look <span className="text-ted-red">beyond.</span></h2></div>
          <div><p className="text-gray-400 font-light leading-relaxed">The Power of Why brought ideas and audiences together in Amman. Explore the moments, performances and TED Global Idea Search that shaped our previous edition.</p><Link to="/legacy" className="conference-legacy-story__link mt-6 inline-flex items-center gap-3 text-sm font-bold hover:text-ted-red focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ted-red">Revisit TEDxAmman 2025 <FiArrowUpRight aria-hidden="true" className="text-ted-red" /></Link></div>
        </div>
        <div className="conference-legacy-story__gallery">
          {moments.map((moment, index) => (
            <figure
              key={moment.label}
              className="conference-legacy-story__frame"
            >
              <img src={moment.image} alt={moment.alt} loading="lazy" decoding="async" width="2048" height="1365" style={{ objectPosition: moment.position }} />
              <figcaption><span className="conference-legacy-story__number" aria-hidden="true">0{index + 1}</span><span>{moment.label}</span></figcaption>
            </figure>
          ))}
        </div>
        <p className="conference-legacy-story__caption">Moments from TEDxAmman 2025 <span aria-hidden="true">/</span> Roman Theatre, Amman</p>
      </div>
    </section>
  );
}
