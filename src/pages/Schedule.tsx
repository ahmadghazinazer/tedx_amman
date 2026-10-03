import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  FiCalendar, FiMapPin, FiClock, FiStar,
  FiHeart, FiZap, FiMic, FiPlayCircle,
  FiUsers, FiVideo, FiCoffee, FiMusic,
  FiAward, FiSmile, FiCheckCircle
} from 'react-icons/fi';

// Image Assets
import heroImg from '../../assets/drone_2-inpnhon9.jpg?optimized';
import romanTheaterImg from '../../assets/romantheater-srwliva3.jpg?optimized';
import imgGallery1 from '../../assets/tedxamman_54968990630_o-ckjsrlar.jpg?optimized';
import imgGallery2 from '../../assets/tedxamman-conference_54984123942_o-ov7pl5m0.jpg?optimized';
import imgGallery3 from '../../assets/tedxamman_54968944189_o-dypivjxk.jpg?optimized';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, is2027Edition, useSiteSettings } from '../context/SiteSettingsContext';

// Animation Variants
const fadeIn = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15 }
  }
};

// Data models
// Backup hardcoded data in case API fails
const fallbackMainEventTimeline = [
  {
    id: 1,
    title: "Doors Open & Welcome Reception",
    duration: "3h 45m",
    time: "01:00 PM-04:45 PM",
    description: "Check-in, networking, and enjoy our recess area activities with all-inclusive food & beverages",
    highlight: true,
    icon: "FiHeart",
    included: [
      "Registration Desk", "Welcome Drinks", "Special Jordanian Traditional Food",
      "Special Sweets and Desserts", "Local Food Artisans", "DJ Welcome Set",
      "TEDxAmman & Partners Giveaways", "Local Art Engagement"
    ]
  },
  {
    id: 2,
    title: "Transition to Main Stage",
    duration: "15m",
    time: "04:45 PM-05:00 PM",
    description: "Moving to the main stage area for the official program",
    highlight: false,
    icon: "FiZap"
  },
  {
    id: 3,
    title: "MC Welcome",
    duration: "5m",
    time: "05:00 PM-05:05 PM",
    description: "Master of Ceremonies welcome address",
    highlight: false,
    icon: "FiMic"
  },
  {
    id: 4,
    title: "HRH Princess Sumaya Speech / Video",
    duration: "5m",
    time: "05:05 PM-05:10 PM",
    description: "Special address from HRH Princess Sumaya bint El Hassan",
    highlight: true,
    icon: "FiAward"
  },
  {
    id: 5,
    title: "TEDxAmman Organizers Speech",
    duration: "5m",
    time: "05:10 PM-05:15 PM",
    description: "Opening remarks from the TEDxAmman organizing team",
    highlight: false,
    icon: "FiUsers"
  },
  {
    id: 6,
    title: "TEDxAmman Preparation Video",
    duration: "5m",
    time: "05:20 PM-05:25 PM",
    description: "Behind-the-scenes video showcasing the journey to TEDxAmman",
    highlight: false,
    icon: "FiVideo"
  },
  {
    id: 7,
    title: "Session 1: TEDx Global Idea Search",
    duration: "1h 30m",
    time: "05:25 PM-06:55 PM",
    description: "For the first time in the region, a powerful and unique session featuring 10 TED handpicked speakers from the region, each delivering a 6-minute talk curated by TED Global. One will be chosen to speak at TED 2026 in Vancouver",
    highlight: true,
    icon: "FiStar"
  },
  {
    id: 8,
    title: "MC Breaker (The MCs' Why)",
    duration: "5m",
    time: "06:55 PM-07:00 PM",
    description: "The Master of Ceremonies shares their 'Why'",
    highlight: false,
    icon: "FiSmile"
  },
  {
    id: 9,
    title: "Session 2: TEDxAmman First 2 Speakers",
    duration: "35m",
    time: "07:00 PM-07:35 PM",
    description: "Inspiring talks from our featured TEDxAmman speakers",
    highlight: false,
    icon: "FiPlayCircle"
  },
  {
    id: 10,
    title: "MC Callout for Break",
    duration: "5m",
    time: "07:35 PM-07:40 PM",
    description: "Announcement for the dinner break",
    highlight: false,
    icon: "FiMic"
  },
  {
    id: 11,
    title: "Dinner Break & Entertainment",
    duration: "40m",
    time: "07:40 PM-08:20 PM",
    description: "Recharge and connect with fellow attendees while enjoying exclusive entertainment",
    highlight: false,
    icon: "FiCoffee",
    included: [
      "Special Jordanian Traditional Food", "Special Sweets and Desserts",
      "Local Food Artisans & Bakeries", "Coffee Station & Beverages",
      "Live DJ Performance", "Networking Zone",
      "TEDxAmman & Partners Giveaways", "Local Art Engagement"
    ]
  },
  {
    id: 12,
    title: "Callout Back to Stage",
    duration: "10m",
    time: "08:20 PM-08:30 PM",
    description: "Return to the main stage for the continuation of the program",
    highlight: false,
    icon: "FiZap"
  },
  {
    id: 13,
    title: "TEDx Global Idea Search Winner Announcement",
    duration: "10m",
    time: "08:30 PM-08:40 PM",
    description: "The moment of truth: announcing which speaker will represent the region at TED 2026 in Vancouver",
    highlight: true,
    icon: "FiAward"
  },
  {
    id: 14,
    title: "MC 2nd Breaker",
    duration: "5m",
    time: "08:40 PM-08:45 PM",
    description: "Second intermission from the Master of Ceremonies",
    highlight: false,
    icon: "FiSmile"
  },
  {
    id: 15,
    title: "Session 3: TEDxAmman Talks",
    duration: "1h 20m",
    time: "08:45 PM-10:05 PM",
    description: "Continued inspiring talks from our featured TEDxAmman speakers",
    highlight: false,
    icon: "FiPlayCircle"
  },
  {
    id: 16,
    title: "Closing Remarks",
    duration: "5m",
    time: "10:05 PM-10:10 PM",
    description: "Final words and acknowledgments",
    highlight: false,
    icon: "FiCheckCircle"
  },
  {
    id: 17,
    title: "Special Violin & Musical Show",
    duration: "20m",
    time: "10:10 PM-10:30 PM",
    description: "Adding to the magic, we'll feature a soul-stirring violin performance by a renowned Jordanian artist, bringing elegance, emotion, and a uniquely local voice to our stage. This fusion of high-energy band vibes with intimate, beautifully composed violin melodies promises an unforgettable sonic journey.",
    highlight: false,
    icon: "FiMusic",
    included: [
      "Live Violin Performance", "Coffee Station & Beverages", "Networking & Reflections"
    ]
  },
  {
    id: 18,
    title: "Special Musical Performance: Autostrad",
    duration: "1h",
    time: "10:30 PM-11:30 PM",
    description: "We're thrilled to present a one-of-a-kind musical experience: a live performance by Autostrad, the iconic Jordanian indie band whose blend of rock, reggae, funk, and Latin rhythms, paired with candid lyrics in local dialect, has captured the hearts of youth across Jordan and the region.",
    highlight: true,
    icon: "FiMusic"
  }
];

const Schedule = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings, { month: 'long', day: 'numeric', year: 'numeric' });
  const is2027 = is2027Edition(settings);

  const [activeTab, setActiveTab] = React.useState<'main' | 'recess' | 'masterclasses'>('main');
  const [mainEventTimeline, setMainEventTimeline] = React.useState<any[]>(fallbackMainEventTimeline);
  const [loadingSchedule, setLoadingSchedule] = React.useState(true);

  React.useEffect(() => {
    const fetchSchedule = async () => {
      try {
        const response = await fetch('/.netlify/functions/schedule');
        const data = await response.json();
        if (data && data.length > 0) {
          // Map DB to timeline format
          const mapped = data.map((item: any) => ({
            id: item.id,
            title: item.title,
            duration: item.duration,
            time: item.time_range,
            description: item.description,
            highlight: item.highlight,
            icon: item.icon,
            included: typeof item.included === 'string' ? JSON.parse(item.included) : item.included || []
          }));
          setMainEventTimeline(mapped);
        }
      } catch (e) {
        console.error('Failed to load schedule', e);
      } finally {
        setLoadingSchedule(false);
      }
    };
    fetchSchedule();
  }, []);
  // Ensure we load at top

  return (
    <>
      <SEO
        title={is2027 ? `Schedule - TEDxAmman 2027` : `Conference Schedule - TEDxAmman ${conferenceYear}`}
        description={is2027
          ? `The TEDxAmman 2027 conference program is being curated. Save the date: 10 July 2027 in Amman.`
          : `Conference schedule for TEDxAmman ${conferenceYear} at the Roman Theater.`}
      />
      <div className="bg-gradient-to-br from-gray-50 to-gray-100 transition-colors duration-500 min-h-screen font-sans text-gray-800 overflow-x-hidden">

        {/* ─── Hero Section ─── */}
        {is2027 ? (
          /* ═══════════════════════════════════════════════════════════════════
             TEDxAmman 2027: Program Coming Soon Hero
             ═══════════════════════════════════════════════════════════════════ */
          <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#030303] pt-16">
            {/* Background layers */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              <motion.div
                animate={{ scale: [1, 1.25, 1], opacity: [0.1, 0.2, 0.1] }}
                transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -top-[20%] left-[5%] w-[70vw] h-[70vw] bg-[#e62b1e]/12 blur-[200px] rounded-full"
              />
              <motion.div
                animate={{ scale: [1.1, 0.9, 1.1], opacity: [0.07, 0.15, 0.07] }}
                transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut', delay: 3 }}
                className="absolute -bottom-[25%] -right-[15%] w-[55vw] h-[55vw] bg-red-700/10 blur-[180px] rounded-full"
              />
              <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.025) 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
              <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-[#030303] to-transparent" />
            </div>

            {/* Floating embers */}
            <div className="absolute inset-0 pointer-events-none">
              {[...Array(18)].map((_, i) => (
                <motion.div
                  key={`sch-e-${i}`}
                  className="absolute rounded-full"
                  style={{
                    width: Math.random() * 2.5 + 1 + 'px',
                    height: Math.random() * 2.5 + 1 + 'px',
                    left: Math.random() * 100 + '%',
                    top: 55 + Math.random() * 45 + '%',
                    background: i % 3 === 0 ? '#e62b1e' : 'rgba(255,255,255,0.3)',
                  }}
                  animate={{ y: [0, -(80 + Math.random() * 140)], opacity: [0, 0.7, 0] }}
                  transition={{ duration: Math.random() * 4 + 5, repeat: Infinity, ease: 'easeOut', delay: Math.random() * 7 }}
                />
              ))}
            </div>

            <div className="relative z-20 w-full max-w-4xl mx-auto px-6 flex flex-col items-center text-center">
              {/* Badge */}
              <motion.div
                initial={{ opacity: 0, y: -15, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.2, duration: 0.7 }}
                className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-ted-red/[0.08] border border-ted-red/20 backdrop-blur-md mb-8"
              >
                <motion.div
                  animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                  className="w-2 h-2 rounded-full bg-ted-red shadow-[0_0_12px_rgba(230,43,30,0.8)]"
                />
                <span className="text-xs sm:text-sm font-bold tracking-[0.25em] text-ted-red/90 uppercase">TEDxAmman 2027</span>
              </motion.div>

              {/* Year ghost */}
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.2, delay: 0.1 }}
                className="mb-2"
              >
                <span className="text-[7rem] sm:text-[10rem] md:text-[13rem] font-black leading-none tracking-[-0.06em] text-transparent bg-clip-text bg-gradient-to-b from-white/[0.10] via-white/[0.05] to-transparent select-none">
                  2027
                </span>
              </motion.div>

              {/* Title */}
              <motion.h1
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="-mt-12 sm:-mt-20 md:-mt-28 text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-white leading-tight mb-5 relative z-10"
              >
                Program <span className="text-ted-red" style={{ textShadow: '0 0 60px rgba(230,43,30,0.3)' }}>Coming Soon</span>
              </motion.h1>

              {/* Subtitle */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6, duration: 0.8 }}
                className="text-base sm:text-lg text-gray-400 max-w-lg mx-auto mb-10 leading-relaxed font-light"
              >
                The full conference program for TEDxAmman 2027 is being curated.
                The complete schedule will be published here ahead of{' '}
                <strong className="text-gray-300">{conferenceDateLabel}</strong>.
              </motion.p>

              {/* Date badge */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8, duration: 0.7 }}
                className="inline-flex items-center gap-3 px-6 py-4 rounded-2xl"
                style={{
                  background: 'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
                  border: '1px solid rgba(255,255,255,0.10)',
                  backdropFilter: 'blur(24px)',
                }}
              >
                <FiCalendar className="w-5 h-5 text-ted-red flex-shrink-0" />
                <div className="text-left">
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500 mb-0.5">Save the Date</div>
                  <div className="text-white font-black text-lg sm:text-xl">
                    {settings.dateSurpriseMode ? settings.dateSurpriseText : conferenceDateLabel}
                  </div>
                </div>
              </motion.div>

              {/* Hint pills */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.1, duration: 0.8 }}
                className="mt-10 flex flex-wrap items-center justify-center gap-3"
              >
                {['BEYOND TECH · BUILD', 'BEYOND YPS · SHAPE', 'BEYOND SELF · BECOME'].map((label, i) => (
                  <span
                    key={i}
                    className="px-4 py-2 rounded-full border border-white/10 bg-white/[0.03] text-xs text-gray-500 font-bold tracking-wider uppercase"
                  >
                    {label}
                  </span>
                ))}
              </motion.div>
            </div>
          </section>
        ) : (
          /* ═══════════════════════════════════════════════════════════════════
             2025 SCHEDULE HERO (legacy)
             ═══════════════════════════════════════════════════════════════════ */
          <section className="relative h-[100dvh] flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 z-0">
              <img
                src={heroImg}
                alt="TEDxAmman Schedule"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/40 to-black/90" />
            </div>

            <div className="relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6 }}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-black/60 backdrop-blur-md border border-ted-red/50 text-white text-sm md:text-base font-medium tracking-wide mb-8 shadow-[0_0_20px_rgba(230,43,30,0.2)]"
              >
                <FiCalendar className="w-4 h-4 text-ted-red" />
                {conferenceDateLabel}
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2 }}
                className="text-5xl md:text-7xl font-bold text-white mb-6 drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)] tracking-tight"
              >
                Curating the <br /><span className="bg-clip-text text-transparent bg-gradient-to-r from-ted-red to-red-500">{conferenceYear} Timeline</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1, delay: 0.5 }}
                className="text-lg md:text-2xl text-white font-light max-w-3xl leading-relaxed mb-8"
              >
                The schedule for TEDxAmman {conferenceYear} is currently being crafted. After a <strong className="text-white/90">sold-out 2025</strong> with 4,000+ attendees and 14 world-class speakers, expect an even more extraordinary day of inspiring talks, immersive entertainment, and unforgettable connections.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.8 }}
                className="flex flex-wrap items-center justify-center gap-3"
              >
                {['10+ Hours of Content', '14+ Speakers Expected', 'Global Idea Search', 'Live Entertainment'].map((s, i) => (
                  <span key={i} className="px-4 py-2 bg-white/5 border border-white/10 rounded-full text-sm text-gray-400 font-medium backdrop-blur-sm">{s}</span>
                ))}
              </motion.div>
            </div>
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
          2025 ARCHIVE: preserved as historical record
          When edition is 2027 this section is labelled clearly as legacy content.
          ═══════════════════════════════════════════════════════════════════ */}
        {is2027 && (
          <div className="py-16 bg-white border-t border-gray-100">
            <div className="max-w-4xl mx-auto px-6 text-center">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-900 border border-gray-700 text-xs font-black tracking-[0.25em] text-gray-400 uppercase mb-3">
                <FiClock className="w-3.5 h-3.5 text-ted-red" />
                TEDxAmman 2025: Archived Schedule
              </div>
              <p className="text-gray-500 text-sm max-w-xl mx-auto">
                This is the official schedule from the TEDxAmman 2025 conference. It is preserved here for reference.
              </p>
            </div>
          </div>
        )}
        {!is2027 && (
          <>
          <div className="pt-24 bg-transparent border-t-2 border-ted-red/20 shadow-[0_-10px_40px_rgba(230,43,30,0.1)] relative z-20">
          <div className="max-w-4xl mx-auto px-6 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-gray-700 bg-gray-900 text-xs font-bold tracking-[0.2em] text-gray-600 uppercase mb-6 shadow-lg">
                <FiClock className="w-3.5 h-3.5 text-ted-red" />
                2025 Edition
              </div>
              <h2 className="text-4xl md:text-5xl font-black mb-5 text-gray-900">
                A Look Back at the <span className="text-ted-red">2025 Journey</span>
              </h2>
              <p className="text-gray-600 text-lg max-w-2xl mx-auto leading-relaxed">
                Explore the hour-by-hour breakdown of our historic gathering at the Roman Theater that brought together 4,000+ dreamers and doers.
              </p>
            </motion.div>
          </div>
        </div>

        {/* ─── Visual Experience Section ─── */}
        <section className="py-24 bg-transparent text-gray-900 relative">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={staggerContainer}
              className="space-y-8"
            >
              <motion.div variants={fadeIn}>
                <span className="inline-block px-4 py-1.5 rounded-full border border-red-500/30 bg-red-500/10 text-ted-red text-xs font-bold tracking-wider uppercase mb-4 shadow-[0_0_15px_rgba(230,43,30,0.2)]">
                  Visual Experience
                </span>
                <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-tight mb-6">
                  A Night of <br />
                  <span className="bg-clip-text text-transparent bg-gradient-to-r from-ted-red to-orange-500">Lights & Ideas</span>
                </h2>
              </motion.div>

              <motion.div variants={fadeIn} className="space-y-6 text-gray-600 text-lg leading-relaxed">
                <p>
                  At TEDxAmman 2025, the Roman Theater was transformed like never before with a spectacular light and color show illuminating its 2,000-year-old stone walls in dazzling ways.
                </p>
                <p>
                  Beneath Amman's open sky, every corner came alive with dynamic lights, immersive colors, and breathtaking visual effects, merging ancient heritage with modern creativity.
                </p>
              </motion.div>

              <motion.blockquote
                variants={fadeIn}
                className="pl-6 border-l-4 border-ted-red italic text-gray-600 text-xl font-medium"
              >
                "It's not just a stage, it's a canvas of light, where history shines in a new form, creating an atmosphere that is both magical and unforgettable."
              </motion.blockquote>
            </motion.div>

            {/* Right Image element */}
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
              className="relative"
            >
              <div className="absolute inset-0 bg-ted-red/20 rounded-3xl blur-2xl transform rotate-3" />
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-gray-800">
                <img
                  src={romanTheaterImg}
                  alt="Night of Lights"
                  className="w-full h-auto object-cover hover:scale-105 transition-transform duration-700"
                />
                {/* Decorative center icon overlay */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-16 h-16 rounded-full bg-ted-red/10 backdrop-blur-md border border-ted-red/30 flex items-center justify-center shadow-[0_0_30px_rgba(0,0,0,0.5)]">
                    <FiZap className="w-8 h-8 text-gray-900" />
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─── Gallery Teaser (3 Images Row) ─── */}
        <section className="py-4 bg-transparent">
          <div className="text-center mb-4 pt-6">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-gray-700 bg-gray-900 text-xs font-bold tracking-[0.15em] text-gray-500 uppercase">📸 2025 Event Gallery</span>
          </div>
          <div className="grid grid-cols-3 gap-2 md:gap-4 px-2 md:px-4">
            {[imgGallery1, imgGallery2, imgGallery3].map((img, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15, duration: 0.6 }}
                className="aspect-[4/3] md:aspect-video rounded-xl overflow-hidden relative group"
              >
                <img src={img} alt="TEDxAmman Event Experience" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors duration-300" />
              </motion.div>
            ))}
          </div>
        </section>

        {/* ─── The Day Before Section ─── */}
        <section className="py-20 relative">
          <div className="max-w-4xl mx-auto px-6">
            <div className="flex items-center justify-center mb-16 relative">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center">
                <span className="bg-transparent px-6 text-2xl font-black tracking-widest uppercase text-gray-900 shadow-sm border border-gray-200 rounded-full py-2">
                  THE DAY BEFORE
                </span>
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="bg-white/5 backdrop-blur-md rounded-2xl border border-ted-red/30 p-8 shadow-xl shadow-red-900/5 relative overflow-hidden group hover:border-ted-red transition-colors duration-500"
            >
              <motion.div
                animate={{ rotate: [12, 22, 12], scale: [1, 1.05, 1] }}
                transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -top-10 -right-10 text-gray-800 transform group-hover:scale-125 transition-transform duration-700 pointer-events-none"
              >
                <FiStar className="w-48 h-48 fill-current opacity-40 blur-[2px]" />
              </motion.div>

              <div className="relative z-10">
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
                  <div className="flex items-center gap-4 mb-4 md:mb-0">
                    <div className="w-14 h-14 bg-ted-red rounded-xl flex items-center justify-center shadow-lg shadow-red-900/20 text-gray-900">
                      <FiStar className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <p className="text-sm font-bold text-ted-red tracking-wide uppercase flex items-center gap-1.5">
                          <FiClock className="w-4 h-4" /> 07:00 PM-10:00 PM
                        </p>
                        <span className="bg-yellow-400 text-yellow-900 text-xs font-bold px-3 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                          ⭐ Exclusive
                        </span>
                      </div>
                      <h3 className="text-2xl md:text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-gray-900 to-gray-700">
                        Special Luxury Gala Dinner
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="text-gray-600 text-lg leading-relaxed mb-8 max-w-2xl">
                  A special luxury gala dinner at the Signia by Hilton Hotel Amman. An exclusive evening of networking and fine dining with our speakers and VIP guests.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 bg-white/10 border border-gray-300 text-gray-700 px-4 py-2 rounded-full text-sm font-semibold shadow-sm">
                    <FiMapPin className="text-ted-red w-4 h-4" /> Signia by Hilton Hotel Amman
                  </div>
                  <div className="flex items-center gap-2 py-2 px-4 rounded-full text-sm font-semibold bg-red-50 text-ted-red">
                    VIP Networking
                  </div>
                  <div className="flex items-center gap-2 py-2 px-4 rounded-full text-sm font-semibold bg-red-50 text-ted-red">
                    Fine Dining
                  </div>
                  <div className="flex items-center gap-2 py-2 px-4 rounded-full text-sm font-semibold bg-red-50 text-ted-red">
                    Exclusive Access
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section >

        {/* ─── Main Event Day Timeline ─── */}
        <section className="py-12 relative">
          <div className="max-w-4xl mx-auto px-6">
            <div className="flex items-center justify-center mb-16 relative">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center">
                <span className="bg-transparent px-6 text-2xl font-black tracking-widest uppercase text-gray-900 shadow-sm border border-gray-200 rounded-full py-2">
                  MAIN EVENT DAY
                </span>
              </div>
            </div>

            <div className="relative">
              {/* The vertical timeline line */}
              <div className="absolute top-0 bottom-0 left-[19px] md:left-[39px] w-[2px] bg-gradient-to-b from-red-100 via-red-500 to-red-100" />

              <div className="space-y-8 relative z-10">
                {loadingSchedule ? (
                  <div className="text-center py-20 text-gray-500">Loading schedule...</div>
                ) : (
                  mainEventTimeline.map((item, index) => {
                    // Resolve icon mapping
                    const getIcon = (iconStr: string, highlight: boolean) => {
                      const IconComponent = {
                        FiHeart, FiZap, FiMic, FiAward, FiUsers, FiVideo, FiStar, FiCoffee, FiPlayCircle, FiMusic, FiSmile, FiClock, FiCheckCircle
                      }[iconStr] || FiClock;
                      return <IconComponent className={`w-5 h-5 ${highlight ? 'text-ted-red' : 'text-gray-500'}`} />;
                    };

                    return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-50px" }}
                        transition={{ duration: 0.5, delay: index * 0.05 }}
                        className="flex gap-4 md:gap-8 group"
                      >
                        {/* Timeline Dot */}
                        <div className="relative shrink-0 w-10 md:w-20 pt-8 flex justify-center">
                          {item.highlight && (
                            <div className="absolute top-[32px] w-8 h-8 bg-ted-red/20 rounded-full animate-ping z-0" />
                          )}
                          <div className={`w-4 h-4 rounded-full border-4 border-white z-10 transition-colors duration-300 ${item.highlight ? 'bg-ted-red shadow-[0_0_15px_rgba(230,43,30,1)]' : 'bg-gray-300'}`} />
                        </div>

                        {/* Card Content */}
                        <div className={`flex-1 rounded-2xl overflow-hidden transition-all duration-300 shadow-md group-hover:shadow-xl ${item.highlight
                          ? 'bg-white/80 border border-ted-red/40 hover:border-ted-red'
                          : 'bg-white/[0.02] border border-transparent hover:bg-white/80 hover:border-gray-200'
                          }`}>
                          <div className="p-6 md:p-8">
                            {/* Top Header Row of Card */}
                            <div className="flex flex-col md:flex-row md:items-start justify-between mb-4 md:mb-2 gap-4">

                              <div className="flex items-start gap-4 flex-1">
                                {/* Left Icon Block */}
                                <div className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center border ${item.highlight ? 'bg-ted-red/10 border-ted-red/30' : 'bg-white/80 border-gray-200'}
                                }`}>
                                  {getIcon(item.icon, item.highlight)}
                                </div>

                                {/* Title & Duration */}
                                <div>
                                  <h3 className={`text-xl md:text-2xl font-bold mb-1.5 ${item.highlight ? 'text-gray-900' : 'text-gray-700'}`}>
                                    {item.title}
                                  </h3>
                                  <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
                                    <FiClock className="w-4 h-4" />
                                    <span>{item.duration}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Right Area (Highlight + Time) */}
                              <div className="flex flex-row md:flex-col items-center md:items-end justify-start md:justify-start gap-3 md:gap-2 shrink-0">
                                {item.highlight && (
                                  <span className="bg-yellow-400 text-yellow-900 text-[10px] md:text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 shadow-sm uppercase tracking-wide">
                                    ⭐ Highlight
                                  </span>
                                )}
                                <div className="bg-gray-100 text-gray-800 text-xs md:text-sm font-bold px-4 py-1.5 rounded-full border border-gray-200">
                                  {item.time}
                                </div>
                              </div>
                            </div>

                            {/* Description Text */}
                            <p className="text-gray-600 leading-relaxed md:ml-16 mt-4">
                              {item.description}
                            </p>

                            {/* Included Items Pills */}
                            {item.included && item.included.length > 0 && (
                              <div className="mt-6 md:ml-16 flex flex-wrap gap-2">
                                {item.included.map((inc: string, i: number) => (
                                  <span
                                    key={i}
                                    className="px-3 py-1.5 bg-white/80 border border-ted-red text-ted-red text-xs font-semibold rounded-full shadow-sm hover:bg-ted-red hover:text-gray-900 transition-colors cursor-default"
                                  >
                                    {inc}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ─── Event at a Glance Stats ─── */}
        < section className="py-24 bg-red-50 border-t border-red-100" >
          <div className="max-w-6xl mx-auto px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-14"
            >
              <h2 className="text-3xl md:text-5xl font-black tracking-wide text-gray-900 uppercase">
                TEDxAmman 2025 in Numbers
              </h2>
            </motion.div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 md:gap-10 mb-12">
              {[
                { title: "TEDxAmman Speakers", stat: "6", delay: 0.1 },
                { title: "Hours", stat: "10+", delay: 0.2 },
                { title: "Global Idea Search Speakers", stat: "8", delay: 0.3 },
                { title: "Grand Finale", stat: "1", delay: 0.4 },
              ].map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.8 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: item.delay, type: "spring", stiffness: 100 }}
                  className="bg-white/80 backdrop-blur-sm rounded-2xl p-8 text-center border border-gray-200 group hover:-translate-y-2 transition-transform duration-300 hover:border-ted-red/30"
                >
                  <div className="text-5xl md:text-6xl font-black text-ted-red mb-4 drop-shadow-sm group-hover:scale-110 transition-transform duration-300">{item.stat}</div>
                  <div className="text-sm md:text-base font-bold text-gray-800 uppercase tracking-widest leading-snug">{item.title}</div>
                </motion.div>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.6 }}
              className="max-w-3xl mx-auto text-center bg-white/80 backdrop-blur-sm p-6 rounded-xl border border-gray-200 border-l-4 border-ted-red"
            >
              <p className="text-gray-700 text-lg font-medium">
                <span className="text-ted-red font-bold">Historic Milestone:</span> One of the 2025 Global Idea Search speakers was chosen as an official speaker at TED 2026 in Vancouver, Canada.
              </p>
            </motion.div>
          </div>
        </section>
        </>
        )}


      </div >
    </>
  );

};

export default Schedule;
