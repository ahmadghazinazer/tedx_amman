import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

const HappyNewYear = () => {
  const year = new Date().getFullYear();
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);

  return (
    <>
      <SEO
        path="/happynewyear"
        title={`Happy New Year ${year} | TEDxAmman`}
        description={`Wishing you an inspiring ${year} from TEDxAmman.`}
      />
      <div className="min-h-screen bg-[#030303] flex items-center justify-center relative overflow-hidden">

        {/* Background effects */}
        <div className="absolute inset-0 pointer-events-none">
          <motion.div
            animate={{ scale: [1, 1.3, 1], opacity: [0.1, 0.2, 0.1] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-[25%] left-[10%] w-[70vw] h-[70vw] bg-[#e62b1e]/12 blur-[200px] rounded-full"
          />
          <motion.div
            animate={{ scale: [1.1, 0.9, 1.1], opacity: [0.06, 0.14, 0.06] }}
            transition={{ duration: 12, repeat: Infinity, ease: "easeInOut", delay: 3 }}
            className="absolute -bottom-[30%] -right-[20%] w-[55vw] h-[55vw] bg-red-700/10 blur-[200px] rounded-full"
          />
          <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
        </div>

        {/* Sparkle particles */}
        <div className="absolute inset-0 pointer-events-none z-0">
          {[...Array(30)].map((_, i) => (
            <motion.div
              key={`spark-${i}`}
              className="absolute rounded-full"
              style={{
                width: Math.random() * 3 + 1 + 'px',
                height: Math.random() * 3 + 1 + 'px',
                left: Math.random() * 100 + '%',
                top: 50 + Math.random() * 50 + '%',
                background: i % 4 === 0 ? '#e62b1e' : i % 3 === 0 ? '#FFD700' : 'rgba(255,255,255,0.4)',
              }}
              animate={{
                y: [0, -(120 + Math.random() * 250)],
                x: [0, (Math.random() - 0.5) * 80],
                opacity: [0, 0.9, 0],
                scale: [0, 1.2, 0],
              }}
              transition={{
                duration: Math.random() * 5 + 3,
                repeat: Infinity,
                ease: "easeOut",
                delay: Math.random() * 10,
              }}
            />
          ))}
        </div>

        {/* Content */}
        <div className="relative z-10 text-center px-6 max-w-3xl mx-auto">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: -15, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.8 }}
            className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-ted-red/[0.08] border border-ted-red/20 backdrop-blur-md mb-8"
          >
            <motion.div
              animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="w-2 h-2 rounded-full bg-ted-red shadow-[0_0_12px_rgba(230,43,30,0.8)]"
            />
            <span className="text-xs sm:text-sm font-bold tracking-[0.2em] text-ted-red/90 uppercase">
              TEDxAmman Wishes You
            </span>
          </motion.div>

          {/* Giant Year */}
          <motion.div
            initial={{ opacity: 0, scale: 0.6, filter: "blur(30px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ duration: 1.4, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="mb-2 relative"
          >
            <span className="text-[7rem] sm:text-[9rem] md:text-[13rem] font-black leading-none tracking-[-0.06em] text-transparent bg-clip-text bg-gradient-to-b from-white/[0.14] via-white/[0.07] to-transparent select-none">
              {year}
            </span>
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 1 }}
              className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 w-20 sm:w-28 h-1 bg-gradient-to-r from-transparent via-ted-red to-transparent origin-center"
            />
          </motion.div>

          {/* Happy New Year */}
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.4 }}
            className="-mt-12 sm:-mt-16 mb-5 text-4xl sm:text-5xl md:text-6xl font-black tracking-tight"
          >
            <span className="text-white">Happy New </span>
            <span className="text-ted-red drop-shadow-[0_0_40px_rgba(230,43,30,0.35)]">Year</span>
          </motion.h1>

          {/* Message */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 1 }}
            className="text-gray-500 text-base sm:text-lg max-w-xl mx-auto mb-10 leading-relaxed font-light"
          >
            Wishing you a year filled with brilliant ideas, deep connections, and transformative actions. <span className="text-gray-300 font-medium">TEDxAmman {conferenceYear}</span> is on its way. Let's make history together.
          </motion.p>

          {/* CTA */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.1, duration: 0.6 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <Link
              to="/tickets"
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-ted-red hover:bg-red-700 text-white rounded-full font-bold text-sm tracking-wide transition-all duration-300 shadow-[0_0_25px_rgba(230,43,30,0.3)] hover:shadow-[0_0_35px_rgba(230,43,30,0.4)]"
            >
              Get Tickets for {conferenceYear}
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-white/[0.04] border border-white/[0.1] hover:border-white/[0.2] hover:bg-white/[0.08] text-white rounded-full font-bold text-sm transition-all duration-300"
            >
              Explore TEDxAmman
            </Link>
          </motion.div>

          {/* Bottom branding */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.5, duration: 1 }}
            className="mt-16 flex items-center justify-center gap-2"
          >
            <div className="w-8 h-px bg-gradient-to-r from-transparent to-white/15" />
            <span className="text-gray-700 text-[10px] tracking-[0.3em] uppercase font-semibold">
              <span className="text-ted-red font-black">TEDx</span>Amman · Where Ideas Meet History
            </span>
            <div className="w-8 h-px bg-gradient-to-l from-transparent to-white/15" />
          </motion.div>
        </div>
      </div>
    </>
  );
};

export default HappyNewYear;
