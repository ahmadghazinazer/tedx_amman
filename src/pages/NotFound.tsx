import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

const NotFound = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  return (
    <>
      <SEO noIndex title="404 - Page Not Found | TEDxAmman" description="The page you are looking for does not exist." />
      <div className="min-h-screen bg-[#030303] flex items-center justify-center relative overflow-hidden">

        {/* Background effects */}
        <div className="absolute inset-0 pointer-events-none">
          {/* Red nebula glow */}
          <motion.div
            animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.2, 0.1] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-[20%] left-[30%] w-[50vw] h-[50vw] bg-[#e62b1e]/12 blur-[180px] rounded-full"
          />
          {/* Micro grid */}
          <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
        </div>

        {/* Floating embers */}
        <div className="absolute inset-0 pointer-events-none z-0">
          {[...Array(12)].map((_, i) => (
            <motion.div
              key={`ember-${i}`}
              className="absolute rounded-full"
              style={{
                width: Math.random() * 3 + 1 + 'px',
                height: Math.random() * 3 + 1 + 'px',
                left: Math.random() * 100 + '%',
                top: 60 + Math.random() * 40 + '%',
                background: i % 3 === 0 ? '#e62b1e' : 'rgba(255,255,255,0.3)',
              }}
              animate={{
                y: [0, -(80 + Math.random() * 150)],
                opacity: [0, 0.8, 0],
              }}
              transition={{
                duration: Math.random() * 4 + 3,
                repeat: Infinity,
                ease: "easeOut",
                delay: Math.random() * 6,
              }}
            />
          ))}
        </div>

        {/* Content */}
        <div className="relative z-10 text-center px-6 max-w-2xl mx-auto">
          {/* Giant 404 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.6, filter: "blur(20px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="mb-2 relative"
          >
            <span className="text-[8rem] sm:text-[10rem] md:text-[14rem] font-black leading-none tracking-[-0.06em] text-transparent bg-clip-text bg-gradient-to-b from-white/[0.1] via-white/[0.05] to-transparent select-none">
              404
            </span>
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.8 }}
              className="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 w-16 sm:w-24 h-1 bg-gradient-to-r from-transparent via-ted-red to-transparent origin-center"
            />
          </motion.div>

          {/* TEDxAmman */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="-mt-10 sm:-mt-14 mb-4"
          >
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight">
              <span className="text-ted-red">Page</span>{' '}
              <span className="text-white">Not Found</span>
            </h1>
          </motion.div>

          {/* Description */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.8 }}
            className="text-gray-500 text-base sm:text-lg max-w-md mx-auto mb-10 leading-relaxed font-light"
          >
            This page doesn't exist or has been moved. Let's get you back to where ideas meet history.
          </motion.p>

          {/* Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.6 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-ted-red hover:bg-red-700 text-white rounded-full font-bold text-sm tracking-wide transition-all duration-300 shadow-[0_0_25px_rgba(230,43,30,0.3)] hover:shadow-[0_0_35px_rgba(230,43,30,0.4)]"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Back to Home
            </Link>
            <Link
              to="/tickets"
              className="inline-flex items-center gap-2 px-8 py-3.5 bg-white/[0.04] border border-white/[0.1] hover:border-white/[0.2] hover:bg-white/[0.08] text-white rounded-full font-bold text-sm tracking-wide transition-all duration-300"
            >
              Get Tickets
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
          </motion.div>

          {/* Bottom tag */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2, duration: 1 }}
            className="mt-16 flex items-center justify-center gap-2"
          >
            <div className="w-8 h-px bg-gradient-to-r from-transparent to-white/15" />
            <span className="text-gray-700 text-[10px] tracking-[0.3em] uppercase font-semibold">
              <span className="text-ted-red">TEDx</span>Amman {conferenceYear}
            </span>
            <div className="w-8 h-px bg-gradient-to-l from-transparent to-white/15" />
          </motion.div>
        </div>
      </div>
    </>
  );
};

export default NotFound;
