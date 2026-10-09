import { ConferencePillars } from '../components/conference/ConferenceAnnouncement';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, isPublishedSetting, isPlanned2027Conference, useSiteSettings } from '../context/SiteSettingsContext';
import { CONFERENCE_2027_PILLARS } from '../content/conference2027';
import './Theme.css';
import heroBg from '../assets/woow_stage.jpg?optimized';

export default function Theme() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const dateLabel = formatConferenceDate(settings);
  const isAnnounced = settings.themeName.trim().toLowerCase() !== 'to be announced';
  const venueLabel = isPublishedSetting(settings.venueName) ? settings.venueName : 'Venue To Be Announced';

  if (isPlanned2027Conference(settings)) return (
    <>
      <SEO title="BEYOND WHY — TEDxAmman 2027 Theme" description="Discover BEYOND WHY: Youth, Peace & Security, AI and the future, and people, identity and community. Planned for July 10, 2027 in downtown Amman." />
      <main className="theme-page">
        <section className="theme-hero">
          <span className="theme-hero__watermark" aria-hidden="true">WHY</span>
          <div className="theme-shell theme-hero__content">
            <p className="theme-eyebrow">TEDxAmman 2027 / The theme</p>
            <h1>Beyond <span>Why.</span></h1>
            <div className="theme-hero__story"><h2>We spent 2025 asking why.<br />In 2027, we explore what we do with the answer.</h2><p>How curiosity becomes action. How ideas shape our communities. How understanding changes who we become.</p></div>
            <a href="#pillars" className="theme-hero__cta ted-action"><span className="ted-action-label">Discover the three pillars</span></a>
            <nav className="theme-paths" aria-label="Explore the theme pillars">{CONFERENCE_2027_PILLARS.map((pillar,index) => <a key={pillar.id} href={`#pillar-${pillar.id}`}><span className="theme-paths__number">0{index+1}</span><div><span className="theme-paths__word">{pillar.editorialWord}</span><h3>{pillar.id === 'yps' ? 'Beyond YPS' : pillar.id === 'tech' ? 'Beyond Intelligence' : 'Beyond Self'}</h3><p>{pillar.id === 'yps' ? 'Youth, Peace & Security' : pillar.id === 'tech' ? 'AI, technology & the future' : 'People, identity & community'}</p></div></a>)}</nav>
          </div>
        </section>
        <ConferencePillars settings={settings} expanded />
        <section className="theme-context px-6 py-20 sm:py-28"><div className="max-w-7xl mx-auto grid gap-10 lg:grid-cols-2 lg:px-4">
          <div><p className="text-ted-red text-sm font-bold uppercase tracking-[0.15em]">Beyond YPS / The context</p><h2 className="mt-4 text-4xl font-bold tracking-tight">Young people shape peace.</h2><p className="mt-6 text-zinc-400 leading-relaxed">The UN Security Council adopted Resolution 2250 in December 2015, recognizing young people’s positive role in peace and security. Earlier that year, Jordan’s Crown Prince chaired an April Security Council debate on youth — a distinct milestone from the resolution’s adoption.</p><a href="https://peacekeeping.un.org/en/promoting-youth-peace-and-security" target="_blank" rel="noopener noreferrer" className="inline-block mt-6 underline underline-offset-4 text-sm hover:text-ted-red">Explore the UN Youth, Peace & Security framework ↗</a></div>
          <div><h3 className="text-xl font-bold">Five areas of the YPS framework</h3><ol className="mt-5 divide-y divide-white/20">{['Participation — young people in decision-making', 'Protection — safeguarding youth in conflict and crisis', 'Prevention — addressing violence and exclusion', 'Partnerships — working across institutions and generations', 'Disengagement & reintegration — supporting young people to rebuild'].map((area, index) => <li key={area} className="py-4 text-zinc-300 flex gap-4"><span className="text-ted-red tabular-nums">0{index + 1}</span><span>{area}</span></li>)}</ol></div>
        </div></section>
        <section className="theme-collaboration px-6 py-14 text-white"><div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-6 lg:px-4"><h2 className="text-3xl font-bold tracking-tight">Bring your perspective.</h2><Link to="/sponsors" className="rounded-full border border-white px-7 py-3.5 font-bold hover:bg-white hover:text-ted-red text-center transition-colors">Explore collaboration</Link></div></section>
      </main>
    </>
  );

  return (
    <>
      <SEO
        title={`${settings.themeName} - TEDxAmman ${conferenceYear} Theme`}
        description={settings.themeDetails}
      />
      <div className="min-h-screen bg-white text-gray-900 overflow-x-hidden">
        <section className="relative min-h-[88dvh] flex items-center justify-center overflow-hidden pt-16">
          <img src={heroBg} alt="TEDxAmman stage" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/70 to-[#050505]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(230,43,30,0.2),_transparent_52%)]" />

          <div className="relative z-10 max-w-5xl mx-auto px-6 text-center text-white">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold uppercase"
            >
               TEDxAmman {conferenceYear} Theme
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.75 }}
              className="mt-8 text-5xl sm:text-7xl lg:text-8xl font-black tracking-tight"
            >
              {settings.themeName}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.8 }}
              className="mt-6 max-w-2xl mx-auto text-lg sm:text-2xl text-gray-300 font-light"
            >
              {settings.themeTagline}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
              className="mt-9 text-sm font-bold uppercase tracking-[0.18em] text-gray-400"
            >
              {dateLabel} · {venueLabel}
            </motion.div>
          </div>
        </section>

        <section className="py-20 sm:py-28 px-6 bg-white">
          <div className="max-w-4xl mx-auto text-center">
            <span className="text-ted-red text-xs font-black uppercase tracking-[0.25em]">
              {isAnnounced ? 'The Conference Direction' : 'Announcement Pending'}
            </span>
            <h2 className="mt-4 text-4xl sm:text-5xl font-bold text-gray-900">
              {isAnnounced ? 'An idea ready to be explored' : 'The next chapter is taking shape'}
            </h2>
            <div className="w-16 h-1 bg-ted-red mx-auto my-8" />
            <p className="text-lg sm:text-xl text-gray-600 leading-relaxed whitespace-pre-line">
              {settings.themeDetails}
            </p>
            {!isAnnounced && (
              <p className="mt-6 text-gray-500 leading-relaxed">
                Until the official reveal, no placeholder conference theme will be presented as final.
              </p>
            )}
            <Link
              to="/"
              className="inline-flex mt-10 bg-ted-red text-white px-8 py-3 rounded-md font-bold hover:bg-red-700 transition-colors"
            >
              Return Home
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
