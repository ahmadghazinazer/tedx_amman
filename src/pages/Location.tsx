import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FiGlobe, FiUsers, FiClock, FiMapPin, FiNavigation, FiPlus, FiMail, FiMessageCircle } from 'react-icons/fi';

import venueVideo from '../assets/ambient/venue-desktop.mp4';
import venueMobileVideo from '../assets/ambient/venue-mobile.mp4';
import venuePoster from '../assets/ambient/venue-desktop-poster.webp';
import venueMobilePoster from '../assets/ambient/venue-mobile-poster.webp';
import { AmbientVideo } from '../components/AmbientVideo';
import romanTheaterImage from '../assets/RomanTheater.jpg?optimized';
import { SEO } from '../components/SEO';
import { getConferenceYear, isPlanned2027Conference, isPublishedSetting, useSiteSettings } from '../context/SiteSettingsContext';
import { EVENT_2027 } from '../content/event2027';
import './Location.css';

export default function Location() {
  const { settings } = useSiteSettings();
  const reducedMotion = useReducedMotion();
  const conferenceYear = getConferenceYear(settings);
  const venuePublished = isPublishedSetting(settings.venueName);
  const isRomanTheatre = venuePublished && /roman\s+theat(?:re|er)/i.test(settings.venueName);

  const planned2027 = isPlanned2027Conference(settings);

  if (!isRomanTheatre) {
    const venueHeading = venuePublished ? settings.venueName : 'To Be Announced';
    return (
      <>
        <SEO
          title={`Venue - TEDxAmman ${conferenceYear}`}
          description={venuePublished
            ? `Official venue information for TEDxAmman ${conferenceYear}: ${settings.venueName}.`
            : `The official TEDxAmman ${conferenceYear} conference venue will be announced soon.`}
        />
        <div className="min-h-screen bg-[#050505] text-white overflow-hidden">
          <section className="relative min-h-[88dvh] flex items-center justify-center px-6 pt-20">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(230,43,30,0.2),transparent_38%)]" />
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75 }}
              className="relative z-10 max-w-4xl mx-auto text-center"
            >
              <div className="inline-flex items-center gap-2 text-xs font-black uppercase text-red-200">
                <FiMapPin className="text-ted-red" /> TEDxAmman {conferenceYear} Venue
              </div>
              <h1 className="mt-8 text-5xl sm:text-7xl lg:text-8xl font-black tracking-tight">
                {venuePublished ? venueHeading : <>Venue <span className="text-ted-red">{venueHeading}</span></>}
              </h1>
              <p className="mx-auto mt-7 max-w-2xl text-lg sm:text-2xl font-light leading-relaxed text-zinc-300">
                {venuePublished
                  ? 'Official arrival, access, parking, and accessibility details will be published here as they are confirmed.'
                  : 'We are finalizing the setting for TEDxAmman 2027. No venue should be treated as confirmed until it appears on this page.'}
              </p>
              {venuePublished && settings.venueUrl && (
                <a
                  href={settings.venueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-10 inline-flex items-center gap-3 rounded-full bg-ted-red px-8 py-4 text-base font-black text-white shadow-lg shadow-red-950/40 transition-colors hover:bg-red-700"
                >
                  <FiNavigation /> Open Official Location
                </a>
              )}
            </motion.div>
          </section>
          <section className="border-t border-white/10 bg-black px-6 py-16 text-center">
            <p className="mx-auto max-w-2xl text-zinc-400">
              Updates are controlled from the secure TEDxAmman admin panel and are reflected across the website. Follow the official social channels for the announcement.
            </p>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      <SEO title={`Venue & Location — TEDxAmman ${conferenceYear}`} description={planned2027
        ? `Explore the planned TEDxAmman ${conferenceYear} venues: ${settings.venueName}. Date and venues remain subject to confirmation.`
        : `TEDxAmman ${conferenceYear} takes place at the historic Roman Theater in Downtown Amman, Jordan. View directions, parking info, and venue details.`} />
      <div className="venue-page">

        {/* ─── 1. Venue Hero ─── */}
        <section className="venue-hero relative min-h-[100dvh] flex items-center justify-center overflow-hidden py-24">
          <AmbientVideo
              src={venueVideo}
              mobileSrc={venueMobileVideo}
              poster={venuePoster}
              mobilePoster={venueMobilePoster}
              description="A moving aerial view of the Roman Theatre, illuminated TEDxAmman stage and audience at the 2025 edition"
              className="venue-hero__film"
              interactiveHero
              priority
            />
          <div className="absolute inset-0 z-0 pointer-events-none">
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/65" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(0,0,0,0.3),transparent_70%)]" />
          </div>

          <div className="venue-hero-content relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center">
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="inline-flex flex-row items-center gap-2 text-white text-sm md:text-base font-semibold mb-6"
            >
              <FiMapPin className="text-ted-red w-4 h-4" />
              Downtown Amman, Jordan
            </motion.div>

            <motion.h1
              initial={reducedMotion ? false : { opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-5xl md:text-7xl font-bold text-white mb-6 drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)] tracking-tight"
            >
              Our <span className="text-ted-red">Venue</span>
            </motion.h1>

            <motion.p
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.4 }}
              className="text-lg md:text-2xl text-gray-300 font-light max-w-2xl leading-relaxed mb-10"
            >
              Where 2,000 Years of History Meet Modern Ideas
            </motion.p>

            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 }}
              className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-sm text-gray-200"
            >
              <div className="flex items-center gap-2">
                <FiGlobe className="text-ted-red w-4 h-4" />
                <span>Historic Amman Landmark</span>
              </div>
              <div className="flex items-center gap-2">
                <FiUsers className="text-ted-red w-4 h-4" />
                <span>6,000 Seat Capacity</span>
              </div>
              <div className="flex items-center gap-2">
                <FiClock className="text-ted-red w-4 h-4" />
                <span>2nd Century AD</span>
              </div>
            </motion.div>
            {planned2027 && <p className="venue-hero-note">The proposed home of {settings.themeName}. Venue arrangements remain subject to confirmation.</p>}
            <nav className="venue-hero-nav" aria-label="Explore the venue">
              <a href="#setting">The setting</a>
              {planned2027 && <a href="#spaces">The three spaces</a>}
              <a href="#directions">Getting here</a>
              <a href="#visit">Your visit</a>
            </nav>
          </div>
        </section>

        <section id="setting" className="venue-section venue-setting">
          <div className="venue-shell venue-story-grid">
            <motion.figure initial={reducedMotion ? false : { opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.6 }} className="venue-history-photo">
              <img src={romanTheaterImage} alt="The stone seating tiers and architecture of Amman’s Roman Theatre" loading="lazy" decoding="async" width={1200} height={900} />
              <figcaption>The Roman Theatre / Amman, Jordan</figcaption>
            </motion.figure>
            <div>
              <p className="venue-eyebrow">An extraordinary setting</p>
              <h2>Ancient stones.<br /><span>New perspectives.</span></h2>
              <p className="venue-prose">In the heart of downtown Amman, the Roman Theatre brings the city’s history into the present. Its hillside seating, open sky and remarkable scale create a setting that becomes part of the experience.</p>
              <p className="venue-prose">Dating to the second century AD, the theatre still hosts performances today. TEDxAmman’s 2025 edition brought this landmark to life with ideas, music and a shared curiosity.</p>
              <div className="venue-facts"><div><strong>2nd century</strong><span>A Roman-era landmark</span></div><div><strong>6,000</strong><span>Approximate historic seating capacity</span></div></div>
              <div className="venue-story-links"><Link to="/legacy">Relive TEDxAmman 2025</Link><a href="https://international.visitjordan.com/wheretogo/amman/" target="_blank" rel="noopener noreferrer">Explore Amman with Visit Jordan</a></div>
            </div>
          </div>
        </section>

        {planned2027 && <section id="spaces" className="venue-section venue-spaces">
          <div className="venue-shell">
            <div className="venue-section-heading"><div><p className="venue-eyebrow">Beyond Why / The proposed experience</p><h2>Three spaces.<br /><span>One shared curiosity.</span></h2></div><p className="venue-prose">From ideas on stage to discoveries in the square and conversations at the Odeon. A connected experience in the heart of Amman.</p></div>
            <div className="venue-space-grid">{EVENT_2027.venues.map((venue, index) => <motion.article key={venue.name} className={`venue-space-card${index === 0 ? ' venue-space-card--main' : ''}`} initial={reducedMotion ? false : { opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.5, delay: index * 0.08 }}>
              <div className="venue-space-top"><span>0{index + 1}</span><FiMapPin aria-hidden="true" /></div>
              <p className="venue-space-label">{['Ideas & performance', 'Discovery & connection', 'Hospitality & conversation'][index]}</p>
              <h3>{venue.name}</h3><p>{venue.description}</p>
            </motion.article>)}</div>
            <p className="venue-caption">Final entrances, sessions, access arrangements and activities will be shared with the confirmed venue plan.</p>
          </div>
        </section>}

        <section id="directions" className="venue-section venue-directions">
          <div className="venue-shell venue-directions-grid">
            <div><p className="venue-eyebrow">Find your way</p><h2>In the heart<br />of <span>Amman.</span></h2><p className="venue-prose">The Roman Theatre, Hashemite Square and the Odeon form a historic gathering place in downtown Amman.</p>
              <address className="venue-address"><FiMapPin aria-hidden="true" /><div><strong>Roman Theatre</strong><span>Al-Hashemi Street<br />Downtown Amman, Jordan</span></div></address>
              <a href={settings.venueUrl || 'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan'} target="_blank" rel="noopener noreferrer" className="venue-button"><FiNavigation aria-hidden="true" /> Open directions</a>
              <p className="venue-caption">This map marks the landmark. Event entrances and drop-off points will be published in the visitor guide.</p>
            </div>
            <div className="venue-map"><iframe src="https://www.openstreetmap.org/export/embed.html?bbox=35.9372%2C31.9504%2C35.9412%2C31.9544&layer=mapnik&marker=31.95165805%2C35.93939340" title="Map showing the Roman Theatre in downtown Amman" loading="lazy" referrerPolicy="no-referrer" /><div className="venue-map-caption"><span>Downtown Amman</span><a href="https://www.openstreetmap.org/?mlat=31.95165805&mlon=35.93939340#map=17/31.95165805/35.93939340" target="_blank" rel="noopener noreferrer">View larger map</a></div></div>
          </div>
        </section>

        <section id="visit" className="venue-section venue-visit">
          <div className="venue-shell venue-visit-grid">
            <div><p className="venue-eyebrow">A little preparation</p><h2>Make the most<br />of <span>your visit.</span></h2><p className="venue-prose">A historic setting deserves a thoughtful arrival. Here are the essentials as we prepare the event’s visitor guide.</p><a href={`mailto:${settings.contactEmail}`} className="venue-text-link">Speak to our team</a></div>
            <div className="venue-visitor-list">
              {[
                ['Arrival & admission', 'Event opening times, check-in instructions and entrance locations will be announced with the final programme. Keep your booking confirmation handy and follow the arrival instructions issued for your ticket.'],
                ['Transport & parking', 'Allow extra time to travel into downtown Amman. Confirm your route before leaving; event parking, drop-off arrangements and any shuttle information will be shared when available.'],
                ['Access & seating', 'The Roman Theatre is a historic site with stone steps and tiered seating. If you have mobility, seating or other access requirements, contact our team before booking so we can discuss the planned arrangements.'],
                ['Comfort in an open-air setting', 'Wear comfortable footwear suitable for stone surfaces and steps. Check the weather before your visit and plan for an outdoor venue. Event-specific guidance on permitted items will be published with the visitor guide.'],
                ['The three spaces & ticket access', 'The proposed programme includes activities across the Roman Theatre, Hashemite Square and Odeon Theatre. Access to individual spaces, hospitality and experiences will depend on the final programme and ticket inclusions.'],
              ].map(([title, description]) => <details key={title}><summary><span>{title}</span><FiPlus aria-hidden="true" /></summary><p>{description}</p>{title === 'Access & seating' && <a href={`mailto:${settings.contactEmail}`}>Discuss access requirements</a>}</details>)}
            </div>
          </div>
        </section>

        <section className="venue-support"><div className="venue-shell venue-support-layout"><div><p className="venue-eyebrow">Your next conversation</p><h2>Have a question<br />about <span>coming along?</span></h2></div><div className="venue-support-actions"><Link to="/about#contact" className="venue-button"><FiMail aria-hidden="true" /> Contact our team</Link><Link to="/ai-agent" className="venue-button venue-button--outline"><FiMessageCircle aria-hidden="true" /> Ask Nashmi</Link></div></div></section>

      </div>
    </>
  );

}
