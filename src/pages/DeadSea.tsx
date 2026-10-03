import { motion, useScroll, useTransform } from 'framer-motion';
import {
  FiMapPin, FiGlobe, FiUsers, FiAward, FiArrowRight, FiMail, FiStar,
  FiSun, FiMoon, FiMic, FiTrendingUp, FiBriefcase, FiCamera, FiHome
} from 'react-icons/fi';
import { useRef } from 'react';

// Dead Sea Imagery
import deadSeaHeroImg from '../assets/dead_sea_hero_v2.png?optimized';
import deadSeaLandscapeImg from '../assets/dead_sea_landscape.png?optimized';
import deadSeaNightImg from '../assets/dead_sea_night.png?optimized';
import deadSeaSaltImg from '../assets/dead_sea_salt.png?optimized';

// Slideshow - best 10 picks from the TEDxAmman raw archives
import slide1 from '../assets/slideshow/slide1.jpg?optimized';
import slide2 from '../assets/slideshow/slide2.jpg?optimized';
import slide3 from '../assets/slideshow/slide3.jpg?optimized';
import slide4 from '../assets/slideshow/slide4.jpg?optimized';
import slide5 from '../assets/slideshow/slide5.jpg?optimized';
import slide6 from '../assets/slideshow/slide6.jpg?optimized';
import slide7 from '../assets/slideshow/slide7.jpg?optimized';
import slide8 from '../assets/slideshow/slide8.jpg?optimized';
import slide9 from '../assets/slideshow/slide9.jpg?optimized';
import slide10 from '../assets/slideshow/slide10.jpg?optimized';
import { SEO } from '../components/SEO';

const slides = [slide1, slide2, slide3, slide4, slide5, slide6, slide7, slide8, slide9, slide10];

/* ─── Animation presets ──────────────────────────────────────────────────── */
const fadeUp = {
  hidden: { opacity: 0, y: 50 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.95, ease: [0.25, 0.8, 0.25, 1] } },
};

const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.12 } },
};

/* ─── Inline ticker component ────────────────────────────────────────────── */
const TICKER_ITEMS = ['INNOVATION', 'TRANSFORMATION', 'INSPIRATION', 'GLOBAL IMPACT', 'VISION', 'EXCELLENCE'];

const Ticker = () => (
  <div className="absolute bottom-0 left-0 right-0 overflow-hidden border-y border-white/10 bg-black/60 backdrop-blur-md z-30">
    <motion.div
      className="flex whitespace-nowrap py-4 md:py-5"
      animate={{ x: ['0%', '-50%'] }}
      transition={{ duration: 36, ease: 'linear', repeat: Infinity }}
    >
      {/* Duplicate twice so the loop is truly seamless on all widths */}
      {[...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS, ...TICKER_ITEMS].map((word, i) => (
        <span key={i} className="flex items-center text-white/60 text-[10px] md:text-xs font-black tracking-[0.4em] uppercase mx-6 md:mx-10">
          {word}
          <span className="text-ted-red ml-6 md:ml-10 text-xs">★</span>
        </span>
      ))}
    </motion.div>
  </div>
);

/* ─── Label component for section eyebrows ───────────────────────────────── */
const Eyebrow = ({ light = false, children }: { light?: boolean; children: React.ReactNode }) => (
  <div className={`flex items-center gap-4 mb-8 ${light ? '' : 'justify-center'}`}>
    <div className={`h-px flex-shrink-0 ${light ? 'w-10 bg-ted-red' : 'w-10 bg-white/20'}`} />
    <span className={`text-xs md:text-sm font-black tracking-[0.28em] uppercase ${light ? 'text-ted-red' : 'text-gray-400'}`}>
      {children}
    </span>
    {!light && <div className="w-10 h-px bg-white/20 flex-shrink-0" />}
  </div>
);

/* ─── Main Page ──────────────────────────────────────────────────────────── */
const DeadSea = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ['start start', 'end end'] });

  const heroY = useTransform(scrollYProgress, [0, 0.18], ['0%', '28%']);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.14], [1, 0]);

  return (
    <>
      <SEO title="Dead Sea Retreat - TEDxAmman" description="Experience the exclusive TEDxAmman Dead Sea Retreat. A premium networking event at the lowest point on earth." />
      <div
        ref={containerRef}
        className="bg-[#050505] text-white overflow-hidden selection:bg-ted-red selection:text-white"
      >

        {/* ══════════════════════════════════════════════
          1 · HERO
      ══════════════════════════════════════════════ */}
        <section className="relative flex flex-col items-center justify-center text-center overflow-hidden h-[100dvh]">

          {/* Parallax image layer */}
          <motion.div style={{ y: heroY }} className="absolute inset-0 w-full h-[120%]">
            <motion.div
              className="absolute inset-0 bg-cover bg-center will-change-transform"
              style={{ backgroundImage: `url(${deadSeaHeroImg})` }}
              initial={{ scale: 1.14 }}
              animate={{ scale: 1 }}
              transition={{ duration: 4.5, ease: 'easeOut' }}
            />
          </motion.div>

          {/* Graduated overlays - keep sun glowing but text readable */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/65 via-[#050505]/15 to-[#050505]  pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050505]/90 via-transparent to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#050505] to-transparent pointer-events-none" />

          {/* Content */}
          <motion.div
            style={{ opacity: heroOpacity }}
            className="relative z-10 px-6 max-w-7xl mx-auto flex flex-col items-center gap-7 pt-[7dvh]"
          >
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1, delay: 0.25, ease: 'easeOut' }}
              className="px-6 py-2.5 rounded-full border border-ted-red/45 bg-ted-red/12 text-white text-[10px] sm:text-xs md:text-sm font-black tracking-[0.36em] uppercase backdrop-blur-2xl shadow-[0_0_40px_rgba(230,43,30,0.25)]"
            >
              A Historic Venue Partnership
            </motion.div>

            {/* Main headline */}
            <motion.h1
              initial={{ opacity: 0, filter: 'blur(12px)', y: 24 }}
              animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
              transition={{ duration: 1.3, delay: 0.45 }}
              className="text-[clamp(4.5rem,14vw,12.5rem)] leading-[0.82] font-black tracking-tighter drop-shadow-2xl"
            >
              <span className="text-ted-red drop-shadow-[0_0_60px_rgba(230,43,30,0.55)]">TEDx</span>
              <br />
              Dead Sea
            </motion.h1>

            {/* Sub-headline */}
            <motion.p
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.85 }}
              className="text-[clamp(1.1rem,2.8vw,2.4rem)] text-gray-300/90 font-light tracking-wide max-w-4xl leading-relaxed mt-4"
            >
              The Lowest Point on Earth.{' '}
              <br className="hidden md:block" />
              <span className="font-black text-white tracking-widest uppercase">
                The Highest Level of Ideas.
              </span>
            </motion.p>
          </motion.div>

          {/* Scroll arrow */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.6, duration: 1 }}
            className="absolute bottom-[4.5rem] left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-20"
          >
            <span className="text-white/40 text-[9px] tracking-[0.35em] uppercase">Scroll</span>
            <div className="w-px h-14 bg-gradient-to-b from-ted-red/80 to-transparent animate-pulse" />
          </motion.div>

          {/* Animated ticker bar */}
          <Ticker />
        </section>

        {/* ══════════════════════════════════════════════
          2 · THE GENESIS  (Why the Dead Sea?)
      ══════════════════════════════════════════════ */}
        <section className="relative z-20 bg-white text-gray-900">
          <div className="grid grid-cols-1 lg:grid-cols-2 min-h-[88vh]">

            {/* Text */}
            <motion.div
              initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-90px' }} variants={fadeUp}
              className="flex flex-col justify-center px-8 sm:px-16 lg:px-24 py-24 order-2 lg:order-1"
            >
              <div className="max-w-[38rem]">
                <Eyebrow light>A Geographical Marvel</Eyebrow>

                <h2 className="text-5xl md:text-6xl lg:text-[4.8rem] font-black leading-[1.04] mb-10 tracking-tight">
                  A World Wonder.{' '}
                  <br />
                  <em className="text-ted-red not-italic">A Global Stage.</em>
                </h2>

                <div className="space-y-5 text-xl text-gray-600 font-light leading-loose">
                  <p>
                    At 430 metres below sea level, the Dead Sea is far more than a luxury destination - it is a symbol of immense depth, geological mastery, and profound historic transformation. The perfect canvas for an event designed to echo across continents.
                  </p>
                  <p>
                    By convening world-class thinkers, innovators, and visionaries on its shores, we are building an intellectual sanctuary where groundbreaking ideas intersect with the unfathomable majesty of nature.
                  </p>
                </div>

                {/* Ecology callout card */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.3, duration: 0.8 }}
                  className="mt-12 p-8 rounded-3xl bg-gray-50 border border-gray-200 flex gap-6 items-start hover:shadow-xl hover:border-ted-red/30 transition-all duration-500"
                >
                  <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0 mt-0.5">
                    <FiSun className="w-6 h-6 text-ted-red" />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-gray-900 mb-2">The Perfect Ecology</h4>
                    <p className="text-gray-500 font-light leading-relaxed">
                      The Dead Sea's hyper-oxygenated atmosphere - 8% richer in oxygen than sea level - naturally reduces stress and heightens mental clarity, creating the ideal conditions for elite focus and transformative ideological exchange.
                    </p>
                  </div>
                </motion.div>
              </div>
            </motion.div>

            {/* Aerial image */}
            <div className="relative overflow-hidden min-h-[55vh] lg:min-h-full order-1 lg:order-2 group">
              <motion.img
                initial={{ scale: 1.1 }} whileInView={{ scale: 1 }}
                transition={{ duration: 1.6, ease: 'easeOut' }} viewport={{ once: true }}
                src={deadSeaLandscapeImg} alt="Aerial view of the Dead Sea, Jordan"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-[2.5s]"
              />
              {/* Blend into white on the left (desktop only) */}
              <div className="absolute inset-0 bg-gradient-to-l from-transparent via-transparent to-white/50 hidden lg:block" />
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════
          3 · THE CURATED EXPERIENCE
      ══════════════════════════════════════════════ */}
        <section className="py-32 md:py-44 bg-[#050505] relative overflow-hidden">
          {/* Ambient red glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] bg-ted-red/8 rounded-full blur-[180px] pointer-events-none" />

          <div className="max-w-7xl mx-auto px-6 md:px-12 relative z-10">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-24">
              <Eyebrow>What We Deliver</Eyebrow>
              <h2 className="text-5xl md:text-6xl lg:text-[5rem] font-black tracking-tight mb-8">
                The Curated{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 to-ted-red">
                  Experience
                </span>
              </h2>
              <p className="text-xl md:text-2xl text-gray-400 font-light max-w-3xl mx-auto leading-relaxed">
                We engineer world-class event architectures. Hosting TEDx Dead Sea on your property means delivering a flawlessly executed, multi-tier intellectual experience.
              </p>
            </motion.div>

            <motion.div
              variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true }}
              className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-20"
            >
              {[
                {
                  step: '01',
                  title: 'The Catalyst Stage',
                  desc: 'High-production, cinematic main-stage talks. Netflix-tier lighting, multi-camera broadcast quality, and pristine acoustics delivered inside your primary ballroom.',
                  icon: <FiMic />,
                },
                {
                  step: '02',
                  title: 'The Deep Dive',
                  desc: 'Intimate, high-level interactive workshops spread across your meeting spaces - facilitated ideation sessions designed exclusively for thought leaders and C-suite executives.',
                  icon: <FiUsers />,
                },
                {
                  step: '03',
                  title: 'The VIP Gala',
                  desc: 'An exclusive beachfront networking dinner at the water\'s edge. Your outdoor terraces transformed into a star-lit sanctuary for the world\'s elite to exchange and connect.',
                  icon: <FiMapPin />,
                },
              ].map((exp, i) => (
                <motion.div key={i} variants={fadeUp} className="flex flex-col items-center text-center group">
                  <div className="relative mb-8">
                    <div className="w-28 h-28 rounded-full border border-ted-red/25 flex items-center justify-center bg-[#0d0d0d] group-hover:bg-ted-red group-hover:border-ted-red group-hover:shadow-[0_0_50px_rgba(230,43,30,0.5)] transition-all duration-600 shadow-2xl">
                      <span className="text-4xl text-ted-red group-hover:text-white transition-colors duration-500">{exp.icon}</span>
                    </div>
                    <span className="absolute -top-3 -right-3 text-[10px] font-black text-white/20 tracking-widest">{exp.step}</span>
                  </div>
                  <h3 className="text-2xl md:text-3xl font-black mb-4 tracking-wide">{exp.title}</h3>
                  <p className="text-gray-400 text-lg font-light leading-relaxed max-w-xs">{exp.desc}</p>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════
          4 · THE ANATOMY OF EXCELLENCE
      ══════════════════════════════════════════════ */}
        <section className="relative bg-white text-gray-900">
          <div className="grid grid-cols-1 lg:grid-cols-2 min-h-[78vh]">

            {/* Salt macro image */}
            <div className="relative overflow-hidden min-h-[55vh] lg:min-h-full group">
              <motion.img
                initial={{ opacity: 0, scale: 1.08 }} whileInView={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.5 }} viewport={{ once: true }}
                src={deadSeaSaltImg} alt="Dead Sea salt crystal macro photograph"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-[2.5s]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-white/40 hidden lg:block" />
            </div>

            {/* Text */}
            <motion.div
              initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-90px' }} variants={fadeUp}
              className="flex flex-col justify-center px-8 sm:px-16 lg:px-24 py-24"
            >
              <div className="max-w-[38rem]">
                <Eyebrow light>Our Philosophy</Eyebrow>

                <h2 className="text-5xl md:text-6xl lg:text-[4.8rem] font-black leading-[1.04] mb-10 tracking-tight">
                  The Anatomy of{' '}
                  <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-br from-gray-300 via-gray-500 to-gray-800">
                    Excellence.
                  </span>
                </h2>

                <div className="space-y-5 text-xl text-gray-600 font-light leading-loose">
                  <p>
                    Just as the Dead Sea crystallises scattered minerals into breath-taking formations over millennia, a TEDx event is a crucible for ideas. We take raw, profound human experiences and distil them into highly polished, perfectly structured narratives.
                  </p>
                  <p>
                    Partnering with us means aligning your pristine property with a brand synonymous with intellectual purity, high-end production, and deep, lasting cultural impact.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════
          5 · A NIGHT UNDER THE STARS
      ══════════════════════════════════════════════ */}
        <section className="relative py-44 md:py-64 bg-black overflow-hidden flex items-center justify-center">
          {/* Astrophotography background */}
          <motion.div
            initial={{ opacity: 0, scale: 1.05 }} whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 2.5 }} viewport={{ once: true }}
            className="absolute inset-0"
          >
            <img src={deadSeaNightImg} alt="Milky Way reflected in the Dead Sea" className="w-full h-full object-cover opacity-55" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#050505] via-transparent to-[#050505]" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#050505]/70 via-transparent to-[#050505]/70" />
          </motion.div>

          <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
            <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <FiMoon className="w-10 h-10 text-white/30 mx-auto mb-10" />
              <h2 className="text-5xl md:text-7xl lg:text-[6.5rem] font-black text-white mb-10 tracking-tight leading-[0.92]">
                A Night Under{' '}
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-200 via-indigo-300 to-purple-400 italic">
                  The Stars.
                </span>
              </h2>
              <p className="text-xl md:text-2xl lg:text-3xl text-gray-300 font-light leading-relaxed max-w-4xl mx-auto">
                TEDx events transcend the stage. Imagine an opulent gala, VIP networking dinners, and transformative conversations unfolding across your property - under a brilliant canopy of stars reflected perfectly in the salt shallows below.
              </p>
            </motion.div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════
          6 · MONUMENTAL LEGACY
      ══════════════════════════════════════════════ */}
        <section className="py-32 md:py-48 bg-[#0a0a0a] border-t border-white/5 overflow-hidden">
          <div className="max-w-7xl mx-auto px-6 md:px-12">

            {/* Header */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-24">
              <Eyebrow>Backed By Success</Eyebrow>
              <h2 className="text-5xl md:text-7xl lg:text-[5.5rem] font-black mb-8 tracking-tight">
                Our Monumental <span className="text-ted-red">Legacy</span>
              </h2>
              <p className="text-xl md:text-2xl text-gray-400 max-w-4xl mx-auto leading-relaxed font-light">
                We don't just organise events - we engineer large-scale, historic phenomena. We are the visionary team behind the massive success of <strong className="text-white">TEDxAmman</strong>.
              </p>
            </motion.div>

            {/* Stats */}
            <motion.div
              variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true }}
              className="grid grid-cols-2 md:grid-cols-4 gap-5 md:gap-8 mb-24"
            >
              {[
                { number: '4,000+', label: 'Attendees Hosted', icon: <FiUsers /> },
                { number: 'Largest', label: 'TEDx in MENA', icon: <FiTrendingUp /> },
                { number: '15+', label: 'Global Speakers', icon: <FiGlobe /> },
                { number: '1st', label: 'Global Idea Search', icon: <FiStar /> },
              ].map((s, i) => (
                <motion.div
                  key={i} variants={fadeUp}
                  className="bg-[#111] p-8 md:p-12 rounded-[2.5rem] border border-white/5 text-center hover:-translate-y-3 hover:shadow-[0_24px_50px_rgba(230,43,30,0.14)] hover:border-ted-red/30 transition-all duration-500 group"
                >
                  <div className="flex justify-center text-gray-600 text-3xl mb-6 group-hover:text-ted-red group-hover:scale-110 transition-all duration-400">{s.icon}</div>
                  <div className="text-4xl md:text-5xl font-black text-white mb-3 tracking-tighter">{s.number}</div>
                  <div className="text-gray-500 font-bold tracking-[0.2em] uppercase text-[10px] md:text-xs">{s.label}</div>
                </motion.div>
              ))}
            </motion.div>

            {/* Infinite horizontal photo marquee */}
            <motion.div
              initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} transition={{ duration: 1.8, delay: 0.4 }} viewport={{ once: true }}
              className="relative -mx-6 md:-mx-12 overflow-hidden py-4"
            >
              {/* Edge fades */}
              <div className="absolute inset-y-0 left-0 w-24 md:w-40 bg-gradient-to-r from-[#0a0a0a] to-transparent z-10 pointer-events-none" />
              <div className="absolute inset-y-0 right-0 w-24 md:w-40 bg-gradient-to-l from-[#0a0a0a] to-transparent z-10 pointer-events-none" />

              <motion.div
                className="flex gap-5 md:gap-8 pl-6 md:pl-12"
                animate={{ x: ['0%', '-50%'] }}
                transition={{ duration: 55, ease: 'linear', repeat: Infinity }}
              >
                {[...slides, ...slides].map((src, i) => (
                  <div
                    key={i}
                    className="w-[280px] sm:w-[380px] md:w-[480px] lg:w-[580px] aspect-[16/10] shrink-0 rounded-[2rem] md:rounded-[2.5rem] overflow-hidden relative shadow-2xl border border-white/8 group"
                  >
                    <img
                      src={src}
                      alt={`TEDxAmman Highlights - Frame ${(i % 10) + 1}`}
                      className="w-full h-full object-cover grayscale-[20%] group-hover:grayscale-0 group-hover:scale-[1.05] transition-all duration-1000"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent opacity-80 group-hover:opacity-30 transition-opacity duration-600" />
                  </div>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════
          7 · THE OFFICIAL VENUE PARTNERSHIP
      ══════════════════════════════════════════════ */}
        <section className="py-32 md:py-48 bg-white text-gray-900 rounded-t-[3.5rem] -mt-10 relative z-20 shadow-[0_-24px_60px_rgba(0,0,0,0.45)]">
          <div className="max-w-7xl mx-auto px-6 md:px-12">

            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-24">
              <Eyebrow light>Why Partner With Us</Eyebrow>
              <h2 className="text-5xl md:text-6xl lg:text-[5rem] font-black mb-8 tracking-tight">
                The Official Venue{' '}
                <br className="hidden md:block" />Partnership
              </h2>
              <p className="text-xl md:text-2xl text-gray-600 max-w-4xl mx-auto leading-relaxed font-light">
                We are strategically evaluating exclusive hotel partners along the Dead Sea. Aligning your property with TEDx Dead Sea guarantees perennial, global prestige and tangible commercial return.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-10">
              {[
                {
                  title: 'Global Brand Equity',
                  desc: 'Your property is permanently etched into the global TEDx network - featured across ultra-high-quality promotional materials, aftermovies, and extensive international media coverage.',
                  icon: <FiGlobe className="w-9 h-9" />,
                },
                {
                  title: 'Elite VIP Footfall',
                  desc: 'Welcome an exclusive gathering of CEOs, ministers, global visionaries, and high-net-worth individuals - driving sustained, premium-tier revenue directly to your hotel.',
                  icon: <FiStar className="w-9 h-9" />,
                },
                {
                  title: 'Perpetual PR Value',
                  desc: 'Secure millions of digital impressions through our campaigns and the eternal reach of our highly-produced YouTube talks, which explicitly name your hotel as the Official Host.',
                  icon: <FiAward className="w-9 h-9" />,
                },
                {
                  title: 'Immediate ROI & Occupancy',
                  desc: 'Guaranteed spikes in room bookings and suite reservations as delegates, global speakers, and sponsors require long-stay accommodation on your property throughout the event cycle.',
                  icon: <FiHome className="w-9 h-9" />,
                },
                {
                  title: 'Corporate & Government Synergy',
                  desc: 'Act as the definitive B2B hub. TEDx events magnetise multinational sponsors, embassies, and government envoys - giving your sales team unparalleled, direct access to decision makers.',
                  icon: <FiBriefcase className="w-9 h-9" />,
                },
                {
                  title: 'Premium Content Licensing',
                  desc: 'Receive shared rights to breathtaking 4K drone footage and editorial photography of your property captured by our world-class media team - elevating your own marketing indefinitely.',
                  icon: <FiCamera className="w-9 h-9" />,
                },
              ].map((b, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 45 }} whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }} transition={{ delay: (i % 3) * 0.15, duration: 0.9 }}
                  className="bg-gray-50 p-10 md:p-12 rounded-[2.5rem] border border-gray-200 hover:border-ted-red/60 hover:bg-white hover:-translate-y-3 hover:shadow-[0_28px_60px_rgba(230,43,30,0.1)] transition-all duration-500"
                >
                  <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center text-ted-red shadow-md mb-8 border border-gray-100">
                    {b.icon}
                  </div>
                  <h3 className="text-2xl font-black text-gray-900 mb-4 leading-tight tracking-tight">{b.title}</h3>
                  <p className="text-gray-500 leading-loose text-base md:text-lg font-light">{b.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════
          8 · CALL TO ACTION
      ══════════════════════════════════════════════ */}
        <section className="relative py-48 md:py-64 bg-ted-red overflow-hidden flex items-center justify-center rounded-t-[3.5rem] -mt-10 z-30">
          {/* Subtle animated background texture */}
          <motion.div
            className="absolute inset-0 opacity-8 bg-cover bg-center"
            style={{ backgroundImage: `url(${deadSeaNightImg})` }}
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
          />
          <div className="absolute inset-0 bg-gradient-to-tr from-[#8a0000] via-ted-red to-[#e83020] opacity-90" />

          <div className="relative z-10 max-w-6xl mx-auto px-6 text-center">
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 1.2, ease: 'easeOut' }}
            >
              <p className="text-white/60 text-xs md:text-sm font-black tracking-[0.35em] uppercase mb-8">
                Venue Selection Now Open
              </p>
              <h2 className="text-[clamp(4rem,11vw,9.5rem)] font-black text-white uppercase tracking-tighter leading-[0.88] mb-12 drop-shadow-2xl">
                Cultivate <br /> History.
              </h2>
              <p className="text-2xl md:text-3xl text-white/85 font-light leading-relaxed mb-16 max-w-3xl mx-auto">
                We are in the final stages of venue selection. Secure your position as the architectural heart and official home of TEDx Dead Sea.
              </p>
              <a
                href="mailto:management@TEDxAmman.org?subject=Confidential:%20TEDx%20Dead%20Sea%20Venue%20Partnership%20Enquiry"
                className="inline-flex items-center gap-5 bg-white text-ted-red px-14 py-6 rounded-full text-xl md:text-2xl font-black uppercase tracking-wider hover:shadow-[0_0_80px_rgba(255,255,255,0.7)] hover:bg-gray-50 hover:scale-[1.04] transition-all duration-500 group"
              >
                <FiMail className="w-7 h-7 shrink-0" />
                <span>Contact Management</span>
                <FiArrowRight className="w-6 h-6 shrink-0 group-hover:translate-x-3 transition-transform duration-400" />
              </a>
            </motion.div>
          </div>
        </section>

      </div>
    </>
  );

};

export default DeadSea;
