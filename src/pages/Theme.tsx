import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, isPublishedSetting, useSiteSettings } from '../context/SiteSettingsContext';
import heroBg from '../assets/woow_stage.jpg?optimized';

export default function Theme() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const dateLabel = formatConferenceDate(settings);
  const isAnnounced = settings.themeName.trim().toLowerCase() !== 'to be announced';
  const venueLabel = isPublishedSetting(settings.venueName) ? settings.venueName : 'Venue To Be Announced';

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
              className="inline-flex items-center gap-2 rounded-full border border-ted-red/40 bg-black/50 px-5 py-2 text-xs sm:text-sm font-bold uppercase tracking-[0.2em]"
            >
              <span className="w-2 h-2 rounded-full bg-ted-red" /> TEDxAmman {conferenceYear} Theme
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
