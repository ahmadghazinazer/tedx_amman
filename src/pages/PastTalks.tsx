import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { useState } from 'react';
import { formatConferenceDate, getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

// Assets & Data
import heroImg from '../../assets/stage_wide-empswlzj.jpg?optimized';
import highlightVideo from '../assets/tedxamman_highlight.mp4';
import { gridSpeakers, globalIdeaSearchSpeakers } from '../utils/speakersData';

type FilterTab = 'all' | 'main' | 'gis';

const PastTalks = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const mainStageCount = gridSpeakers.length;
  const gisCount = globalIdeaSearchSpeakers.length;
  const totalCount = mainStageCount + gisCount;

  return (
    <>
      <SEO
        path="/past-talks"
        title="Past Talks & Global Idea Search | TEDxAmman"
        description="Relive the inspiring talks from TEDxAmman 2025 and the historic TED Global Idea Search. Watch full talks from world-class creators, leaders, and thinkers."
      />
      <div className="bg-[#0a0a0a] min-h-screen font-sans text-white pb-0 overflow-x-hidden">

        {/* 1. Hero Section */}
        <section className="relative min-h-[65vh] flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 z-0">
            <img
              src={heroImg}
              alt="TEDxAmman Stage"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/60 to-[#0a0a0a]" />
          </div>

          <div className="relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center mt-20">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="inline-flex flex-row items-center gap-2 px-6 py-2 rounded-full bg-black/60 backdrop-blur-md border border-ted-red/50 text-white text-sm md:text-base font-semibold tracking-wide mb-6 shadow-2xl"
            >
              <span className="w-2 h-2 rounded-full bg-ted-red animate-pulse" />
              TEDxAmman 2025 Talks Archive
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-5xl md:text-7xl font-bold text-white mb-6 drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)] tracking-tight"
            >
              Past <span className="text-ted-red">Talks</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.4 }}
              className="text-lg md:text-2xl text-gray-300 font-light max-w-2xl leading-relaxed mb-6"
            >
              Relive the moments that inspired thousands at the Roman Theater &amp; Global Idea Search
            </motion.p>

            {/* Filter Tabs */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className="flex flex-wrap items-center justify-center gap-3 mt-4"
            >
              <button
                onClick={() => setActiveTab('all')}
                className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all duration-300 ${
                  activeTab === 'all'
                    ? 'bg-ted-red text-white shadow-lg shadow-ted-red/30'
                    : 'bg-white/10 text-gray-300 hover:bg-white/20 border border-white/10'
                }`}
              >
                All Talks ({totalCount})
              </button>
              <button
                onClick={() => setActiveTab('main')}
                className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all duration-300 ${
                  activeTab === 'main'
                    ? 'bg-ted-red text-white shadow-lg shadow-ted-red/30'
                    : 'bg-white/10 text-gray-300 hover:bg-white/20 border border-white/10'
                }`}
              >
                Main Stage ({mainStageCount})
              </button>
              <button
                onClick={() => setActiveTab('gis')}
                className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all duration-300 ${
                  activeTab === 'gis'
                    ? 'bg-ted-red text-white shadow-lg shadow-ted-red/30'
                    : 'bg-white/10 text-gray-300 hover:bg-white/20 border border-white/10'
                }`}
              >
                Global Idea Search ({gisCount})
              </button>
            </motion.div>
          </div>
        </section>

        {/* 2. Highlight Video (Shown when on 'all' tab) */}
        {activeTab === 'all' && (
          <section className="py-16 relative">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,43,30,0.08),transparent_70%)] pointer-events-none" />
            <div className="max-w-5xl mx-auto px-6">
              <div className="text-center mb-10">
                <div className="inline-flex items-center gap-3 mb-4">
                  <div className="w-12 h-px bg-gradient-to-r from-transparent to-ted-red" />
                  <span className="text-ted-red text-xs font-black tracking-[0.25em] uppercase">Event Highlights</span>
                  <div className="w-12 h-px bg-gradient-to-l from-transparent to-ted-red" />
                </div>
                <h2 className="text-3xl md:text-4xl font-black mb-3 tracking-tight">
                  TEDxAmman <span className="text-ted-red">2025</span> Highlights
                </h2>
                <p className="text-gray-400 text-sm md:text-base max-w-xl mx-auto">
                  The Power of Why - Where Ideas Met History at the Roman Theater
                </p>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="relative rounded-2xl overflow-hidden border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.5)]"
              >
                <video
                  controls
                  className="w-full aspect-video bg-black"
                  poster={heroImg}
                  preload="metadata"
                >
                  <source src={highlightVideo} type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
              </motion.div>
            </div>
          </section>
        )}

        {/* 3. Main Stage 2025 Talks Section */}
        {(activeTab === 'all' || activeTab === 'main') && (
          <section className="py-20 relative bg-[#0d0d0d] border-t border-white/5">
            <div className="max-w-6xl mx-auto px-6">
              <div className="text-center mb-14">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-ted-red/10 border border-ted-red/30 text-ted-red text-xs font-black uppercase tracking-[0.2em] mb-4">
                  Roman Theater Stage
                </div>
                <h2 className="text-3xl md:text-5xl font-black text-white tracking-tight mb-4">
                  TEDxAmman <span className="text-ted-red">Main Stage Talks</span>
                </h2>
                <p className="text-gray-400 text-base max-w-xl mx-auto">
                  Explore the keynote talks delivered in front of 4,000+ attendees on the stage of the Roman Theater.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {gridSpeakers.map((speaker, i) => (
                  <motion.div
                    key={speaker.id || i}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: i * 0.08 }}
                    className="group bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-ted-red/40 rounded-3xl overflow-hidden transition-all duration-300 flex flex-col justify-between shadow-lg hover:shadow-[0_10px_30px_rgba(230,43,30,0.15)]"
                  >
                    <div>
                      {/* Speaker Image with language tag */}
                      <div className="relative aspect-[16/10] overflow-hidden bg-black">
                        <img
                          src={speaker.image}
                          alt={speaker.name}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-transparent to-transparent opacity-90" />
                        {speaker.talk?.language && (
                          <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white uppercase tracking-wider">
                            {speaker.talk.language}
                          </div>
                        )}
                        <div className="absolute top-4 right-4 px-2.5 py-1 rounded-full bg-ted-red/80 backdrop-blur-md text-[10px] font-bold text-white uppercase tracking-wider">
                          Main Stage
                        </div>
                        {speaker.videoUrl && (
                          <div className="absolute bottom-4 right-4 w-10 h-10 rounded-full bg-ted-red text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                            <svg className="w-5 h-5 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          </div>
                        )}
                      </div>

                      <div className="p-6">
                        <div className="text-xs font-bold text-ted-red uppercase tracking-wider mb-1">
                          {speaker.name}
                        </div>
                        <h3 className="text-xl font-bold text-white mb-3 line-clamp-2 group-hover:text-red-400 transition-colors">
                          {speaker.talk?.title || speaker.title}
                        </h3>
                        <p className="text-gray-400 text-sm line-clamp-3 mb-4 leading-relaxed font-light">
                          {speaker.talk?.description || speaker.description}
                        </p>

                        {/* Tags */}
                        {speaker.talk?.tags && speaker.talk.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {speaker.talk.tags.slice(0, 3).map((tag, idx) => (
                              <span
                                key={idx}
                                className="px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/5 text-[10px] text-gray-400 font-medium"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-6 pt-0">
                      {speaker.videoUrl ? (
                        <a
                          href={speaker.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-ted-red/90 hover:bg-ted-red text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-md"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M23.5 6.2c-.3-1-1-1.8-2-2.1C19.6 3.5 12 3.5 12 3.5s-7.6 0-9.5.6c-1 .3-1.8 1.1-2 2.1C0 8.1 0 12 0 12s0 3.9.5 5.8c.3 1 1 1.8 2 2.1 1.9.6 9.5.6 9.5.6s7.6 0 9.5-.6c1-.3 1.8-1.1 2-2.1.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.5 15.5V8.5l6.5 3.5-6.5 3.5z" />
                          </svg>
                          Watch Talk on YouTube
                        </a>
                      ) : (
                        <div className="w-full py-3 rounded-xl bg-white/[0.04] text-center text-gray-500 text-xs font-bold uppercase tracking-wider">
                          Coming Soon to YouTube
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 4. TED Global Idea Search Talks Section */}
        {(activeTab === 'all' || activeTab === 'gis') && (
          <section className="py-20 relative bg-[#080808] border-t border-white/5">
            <div className="max-w-6xl mx-auto px-6">

              {/* GIS Explainer Banner */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mb-16 p-8 md:p-10 rounded-3xl bg-gradient-to-br from-red-950/40 via-black to-red-950/20 border border-ted-red/30 shadow-[0_15px_40px_rgba(230,43,30,0.12)] text-center relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 -mt-8 -mr-8 w-40 h-40 bg-ted-red/10 rounded-full blur-3xl pointer-events-none" />
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-ted-red/15 border border-ted-red/40 text-ted-red text-xs font-black uppercase tracking-[0.2em] mb-4">
                  🌍 Global TED Partnership
                </div>
                <h2 className="text-3xl md:text-5xl font-black text-white tracking-tight mb-4">
                  TED <span className="text-ted-red">Global Idea Search</span> Talks
                </h2>
                <p className="text-gray-300 text-base md:text-lg max-w-3xl mx-auto font-light leading-relaxed mb-6">
                  In 2025, TEDxAmman was one of only <strong className="text-white font-bold">9 TEDx communities selected worldwide</strong> (and the only one in MENA &amp; Europe) to host a TED Global Idea Search. One of our speakers was selected as an official speaker at <strong className="text-ted-red font-bold">TED 2026 in Vancouver, Canada</strong>!
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <span className="px-3.5 py-1.5 rounded-full bg-white/10 border border-white/10 text-xs font-semibold text-gray-300">
                    🏛️ 1 of 9 Worldwide
                  </span>
                  <span className="px-3.5 py-1.5 rounded-full bg-white/10 border border-white/10 text-xs font-semibold text-gray-300">
                    🎤 8 Idea Search Speakers
                  </span>
                  <span className="px-3.5 py-1.5 rounded-full bg-ted-red/20 border border-ted-red/30 text-xs font-bold text-red-200">
                    🇨🇦 1 Speaker to TED 2026 Vancouver
                  </span>
                </div>
              </motion.div>

              {/* GIS Speakers Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {globalIdeaSearchSpeakers.map((speaker, i) => (
                  <motion.div
                    key={speaker.id || i}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.45, delay: i * 0.06 }}
                    className="group bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-ted-red/40 rounded-2xl overflow-hidden transition-all duration-300 flex flex-col justify-between shadow-md hover:shadow-[0_10px_30px_rgba(230,43,30,0.12)]"
                  >
                    <div>
                      {/* Speaker Image */}
                      <div className="relative aspect-[4/3] overflow-hidden bg-black">
                        <img
                          src={speaker.image}
                          alt={speaker.name}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-transparent to-transparent opacity-90" />
                        <div className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-[10px] font-bold text-white uppercase tracking-wider">
                          {speaker.talk?.language || 'English'}
                        </div>
                        <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-ted-red/90 backdrop-blur-md text-[9px] font-bold text-white uppercase tracking-wider">
                          {speaker.badge || 'Idea Search'}
                        </div>
                        {speaker.videoUrl && (
                          <div className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-ted-red text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                            <svg className="w-4 h-4 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          </div>
                        )}
                      </div>

                      <div className="p-5">
                        <div className="text-xs font-bold text-ted-red uppercase tracking-wider mb-1">
                          {speaker.name}
                        </div>
                        <h3 className="text-base font-bold text-white mb-2 line-clamp-2 group-hover:text-red-400 transition-colors">
                          {speaker.talk?.title}
                        </h3>
                        <p className="text-gray-400 text-xs line-clamp-3 mb-3 leading-relaxed font-light">
                          {speaker.talk?.description}
                        </p>

                        {/* Tags */}
                        {speaker.talk?.tags && (
                          <div className="flex flex-wrap gap-1 mb-1">
                            {speaker.talk.tags.slice(0, 2).map((tag, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded bg-white/[0.05] text-[9px] text-gray-400 font-medium"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-5 pt-0">
                      {speaker.videoUrl ? (
                        <a
                          href={speaker.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-ted-red/90 hover:bg-ted-red text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-md"
                        >
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M23.5 6.2c-.3-1-1-1.8-2-2.1C19.6 3.5 12 3.5 12 3.5s-7.6 0-9.5.6c-1 .3-1.8 1.1-2 2.1C0 8.1 0 12 0 12s0 3.9.5 5.8c.3 1 1 1.8 2 2.1 1.9.6 9.5.6 9.5.6s7.6 0 9.5-.6c1-.3 1.8-1.1 2-2.1.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.5 15.5V8.5l6.5 3.5-6.5 3.5z" />
                          </svg>
                          Watch Talk
                        </a>
                      ) : (
                        <div className="w-full py-2.5 rounded-xl bg-white/[0.04] text-center text-gray-500 text-xs font-bold uppercase tracking-wider">
                          Coming Soon
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 5. CTA Section */}
        <section className="py-20 px-6 bg-gradient-to-br from-[#0a0a0a] via-[#150303] to-[#0a0a0a] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(230,43,30,0.12),transparent_70%)] pointer-events-none" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/60 to-transparent" />
          <div className="max-w-3xl mx-auto text-center relative z-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-ted-red/30 bg-ted-red/5 text-xs font-bold tracking-[0.2em] text-ted-red uppercase mb-6">
              📅 {conferenceDateLabel}
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Ready for <span className="text-ted-red">TEDxAmman {conferenceYear}</span>?
            </h2>
            <p className="text-gray-400 text-lg mb-6 max-w-xl mx-auto">
              After a <strong className="text-white">sold-out 2025</strong> with 4,000+ attendees and 14 groundbreaking talks,
              the next chapter promises to be even more extraordinary.
            </p>

            {/* Quick stats */}
            <div className="flex flex-wrap items-center justify-center gap-4 mb-8">
              {['4,000+ Attended in 2025', '14 World-Class Talks', 'Global Idea Search', 'MENA\'s #1 TEDx'].map((s, i) => (
                <span key={i} className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-full text-xs text-gray-400 font-medium">{s}</span>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/tickets"
                className="inline-flex items-center gap-2 px-10 py-4 bg-ted-red hover:bg-red-700 text-white rounded-full font-bold text-lg tracking-wide transition-all duration-300 shadow-[0_10px_30px_rgba(230,43,30,0.4)] hover:shadow-[0_16px_40px_rgba(230,43,30,0.5)] hover:-translate-y-1"
              >
                Get Tickets for {conferenceYear}
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
              <Link
                to="/sponsors"
                className="inline-flex items-center gap-2 px-8 py-4 bg-transparent border border-gray-600 hover:border-gray-400 text-gray-300 hover:text-white rounded-full font-bold transition-colors duration-300"
              >
                Become a Partner
              </Link>
            </div>
          </div>
        </section>

      </div>
    </>
  );
};

export default PastTalks;
