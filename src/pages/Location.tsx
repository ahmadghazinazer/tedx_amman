import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiGlobe, FiUsers, FiClock, FiMapPin, FiNavigation } from 'react-icons/fi';

import heroBg from '../assets/woow_stage.jpg?optimized';
import romanTheaterImage from '../assets/RomanTheater.jpg?optimized';
import { SEO } from '../components/SEO';
import { getConferenceYear, isPublishedSetting, useSiteSettings } from '../context/SiteSettingsContext';

export default function Location() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const venuePublished = isPublishedSetting(settings.venueName);
  const isRomanTheatre = venuePublished && /roman\s+theat(?:re|er)/i.test(settings.venueName);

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
        <main className="min-h-screen bg-[#050505] text-white overflow-hidden">
          <section className="relative min-h-[88dvh] flex items-center justify-center px-6 pt-20">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(230,43,30,0.2),transparent_38%)]" />
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75 }}
              className="relative z-10 max-w-4xl mx-auto text-center"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-ted-red/40 bg-ted-red/10 px-5 py-2 text-xs font-black uppercase tracking-[0.22em] text-red-200">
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
        </main>
      </>
    );
  }

  return (
    <>
      <SEO title="Venue & Location - Roman Theater, Amman" description={`TEDxAmman ${conferenceYear} takes place at the historic Roman Theater in Downtown Amman, Jordan. View directions, parking info, and venue details.`} />
      <div className="bg-white min-h-screen font-sans text-gray-900 pb-24 overflow-x-hidden">

        {/* ─── 1. Venue Hero ─── */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 z-0">
            <img
              src={heroBg}
              alt="Roman Theatre Amman"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/50 to-black/90" />
          </div>

          <div className="relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center mt-20">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="inline-flex flex-row items-center gap-2 px-6 py-2 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-white text-sm md:text-base font-semibold tracking-wide mb-6 shadow-2xl"
            >
              <FiMapPin className="text-ted-red w-4 h-4" />
              Downtown Amman, Jordan
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-5xl md:text-7xl font-bold text-white mb-6 drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)] tracking-tight"
            >
              Our <span className="text-ted-red">Venue</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.4 }}
              className="text-lg md:text-2xl text-gray-300 font-light max-w-2xl leading-relaxed mb-10"
            >
              Where 2,000 Years of History Meet Modern Ideas
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 }}
              className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-sm text-gray-200"
            >
              <div className="flex items-center gap-2 bg-black/30 backdrop-blur-sm px-5 py-2.5 rounded-full border border-white/10">
                <FiGlobe className="text-ted-red w-4 h-4" />
                <span>UNESCO World Heritage</span>
              </div>
              <div className="flex items-center gap-2 bg-black/30 backdrop-blur-sm px-5 py-2.5 rounded-full border border-white/10">
                <FiUsers className="text-ted-red w-4 h-4" />
                <span>6,000 Seat Capacity</span>
              </div>
              <div className="flex items-center gap-2 bg-black/30 backdrop-blur-sm px-5 py-2.5 rounded-full border border-white/10">
                <FiClock className="text-ted-red w-4 h-4" />
                <span>2nd Century AD</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─── 2. Find Us Section ─── */}
        <section className="py-20 bg-white">
          <div className="max-w-6xl mx-auto px-6 text-center">
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              Find <span className="text-ted-red">Us</span>
            </h2>
            <p className="text-lg text-gray-500 mb-12">
              Located in the heart of downtown Amman
            </p>

            <div className="w-full max-w-5xl mx-auto h-[450px] md:h-[550px] rounded-3xl overflow-hidden shadow-[0_10px_40px_rgba(0,0,0,0.08)] relative mb-12 bg-gray-100">
              {/* Note: Replacing the iframe with a real map embed per screen. If user provides API key we can use map, otherwise standard embed link */}
              <iframe
                src="https://www.openstreetmap.org/export/embed.html?bbox=35.9372%2C31.9504%2C35.9412%2C31.9544&amp;layer=mapnik&amp;marker=31.9524%2C35.9392"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen={true}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="Roman Theatre Map"
              ></iframe>
            </div>

            <a
              href={settings.venueUrl || "https://maps.google.com/?q=Roman+Theatre+Amman+Jordan"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 px-8 py-4 bg-ted-red text-white rounded-full font-bold text-lg hover:bg-red-700 transition-colors shadow-lg hover:shadow-xl transform hover:-translate-y-1"
            >
              <FiNavigation className="w-5 h-5" />
              Get Directions on Google Maps
            </a>
          </div>
        </section>

        {/* ─── 3. The Roman Theatre Section ─── */}
        <section className="py-20 bg-gray-50 border-y border-gray-100">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold mb-4">The Roman Theatre</h2>
              <p className="text-lg text-gray-600">A Historical Masterpiece and Cultural Icon</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
              >
                <img
                  src={romanTheaterImage}
                  alt="Roman Theatre Architecture"
                  className="w-full aspect-[4/3] object-cover rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.08)] border border-gray-200"
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="flex flex-col justify-center"
              >
                <h3 className="text-2xl md:text-3xl font-bold mb-6">
                  Architectural <span className="text-ted-red">Marvel</span>
                </h3>
                <p className="text-gray-600 text-lg leading-relaxed mb-10">
                  Built in the 2nd century AD during the reign of Antoninus Pius (138-161 CE), this remarkable amphitheater is carved into the northern side of a hill. The theater's impressive architecture can host up to 6,000 spectators, with its steep seating providing excellent acoustics and views.
                </p>

                <div className="grid grid-cols-2 gap-6">
                  <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:border-ted-red/30 transition-all duration-300">
                    <div className="text-4xl font-black text-ted-red mb-2">6,000</div>
                    <div className="text-xs font-bold text-gray-500 uppercase tracking-widest">Seat Capacity</div>
                  </div>
                  <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:border-ted-red/30 transition-all duration-300">
                    <div className="text-4xl font-black text-ted-red mb-2">2,000+</div>
                    <div className="text-xs font-bold text-gray-500 uppercase tracking-widest">Years Old</div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ─── 4. Historical Context Section ─── */}
        <section className="py-20 bg-white">
          <div className="max-w-4xl mx-auto px-6">
            <div className="bg-white rounded-[2rem] p-10 md:p-14 shadow-sm border border-gray-200 relative z-10 overflow-hidden group hover:shadow-xl hover:border-ted-red/20 transition-all duration-500">
              <div className="absolute top-0 right-0 w-64 h-64 bg-red-50 rounded-full blur-3xl -mx-10 -my-10 -z-10 group-hover:bg-red-100 transition-colors duration-500" />

              <h3 className="text-2xl md:text-3xl font-bold mb-8">
                Historical <span className="text-ted-red">Context</span>
              </h3>

              <div className="space-y-6 text-gray-600 text-base md:text-lg leading-relaxed">
                <p>
                  The Roman Theatre was built during Philadelphia's golden age (Philadelphia being the ancient name of Amman). It was part of the Roman city's master plan and served as the center for cultural, political, and artistic activities. The theater's design follows the classic Roman architectural style, with its semicircular shape carved into the hillside to provide natural acoustic advantages.
                </p>
                <p>
                  Today, this architectural marvel continues to be a vibrant cultural center, hosting various performances and events while serving as a prime example of Roman architectural prowess. The theater's location in the bustling downtown area makes it easily accessible to visitors and provides a stunning backdrop for cultural activities.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ─── 5. Visitor Information Section ─── */}
        <section className="py-12 bg-gray-50">
          <div className="max-w-5xl mx-auto px-6">
            <div className="bg-white rounded-[2rem] p-10 md:p-14 border border-gray-200 shadow-sm relative">
              <h3 className="text-2xl md:text-3xl font-bold mb-10">
                Visitor <span className="text-ted-red">Information</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-12 gap-x-16">
                {/* Block 1 */}
                <div className="flex gap-4 items-start">
                  <div className="w-12 h-12 bg-gray-50 shrink-0 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-center">
                    <FiMapPin className="text-ted-red w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-gray-900 mb-2">Location</h4>
                    <p className="text-gray-600 text-sm leading-relaxed tracking-wide">
                      Downtown Amman, Jordan<br />Al-Hashemi Street
                    </p>
                  </div>
                </div>

                {/* Block 2 */}
                <div className="flex gap-4 items-start">
                  <div className="w-12 h-12 bg-gray-50 shrink-0 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-center">
                    <FiUsers className="text-ted-red w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-gray-900 mb-2">Accessibility</h4>
                    <p className="text-gray-600 text-sm leading-relaxed tracking-wide">
                      Wheelchair accessible<br />Designated seating areas available
                    </p>
                  </div>
                </div>

                {/* Block 3 */}
                <div className="flex gap-4 items-start">
                  <div className="w-12 h-12 bg-gray-50 shrink-0 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-center">
                    <FiClock className="text-ted-red w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-gray-900 mb-2">Operating Hours</h4>
                    <p className="text-gray-600 text-sm leading-relaxed tracking-wide">
                      Open daily from 8:00 AM to 4:00 PM<br />(Special hours for events)
                    </p>
                  </div>
                </div>

                {/* Block 4 */}
                <div className="flex gap-4 items-start">
                  <div className="w-12 h-12 bg-gray-50 shrink-0 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-center">
                    <FiGlobe className="text-ted-red w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-gray-900 mb-2">UNESCO Status</h4>
                    <p className="text-gray-600 text-sm leading-relaxed tracking-wide">
                      World Heritage Site<br />Protected historical monument
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

      </div>
    </>
  );

}
