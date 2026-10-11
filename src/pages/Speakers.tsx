import { motion, useReducedMotion } from 'framer-motion';
import { useState, useEffect, type ComponentProps } from 'react';
import PotentialSpeakersPage from '../components/PotentialSpeakers';
import SpeakerPopup from '../components/SpeakerPopup';

import type { SpeakerRecord } from './admin/SpeakerManagement';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, is2027Edition, isThemeAnnounced, useSiteSettings } from '../context/SiteSettingsContext';

const Speakers = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings, { month: 'long', day: 'numeric', year: 'numeric' });
  const is2027 = is2027Edition(settings);
  const themeRevealed = isThemeAnnounced(settings);
  const [selectedSpeaker, setSelectedSpeaker] = useState<ComponentProps<typeof SpeakerPopup>['speaker']>(null);
  const reduceMotion = useReducedMotion();

  const [dynamicSpeakers, setDynamicSpeakers] = useState<SpeakerRecord[]>([]);
  const [loadingDynamic, setLoadingDynamic] = useState(true);
  const [lineupError, setLineupError] = useState(false);
  const [retry, setRetry] = useState(0);

  const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');

  useEffect(() => {
    const controller = new AbortController();
    setLoadingDynamic(true);
    setLineupError(false);
    setDynamicSpeakers([]);
    fetch(`/.netlify/functions/public-speakers?year=${conferenceYear}`, { signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw new Error('Unable to load speakers');
        const data = await res.json();
        if (!Array.isArray(data.speakers)) throw new Error('Invalid speaker lineup');
        if (!controller.signal.aborted) {
          setDynamicSpeakers((data.speakers as SpeakerRecord[])
            .filter(speaker => speaker.edition_year === conferenceYear && speaker.status === 'active')
            .sort((a, b) => a.display_order - b.display_order));
        }
      })
      .catch(() => { if (!controller.signal.aborted) setLineupError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoadingDynamic(false); });
      return () => controller.abort();
  }, [conferenceYear, retry]);

  const openDynamicSpeaker = (s: SpeakerRecord) => {
    const fullImg = s.image_url.startsWith('http')
      ? s.image_url
      : `${supabaseUrl}/storage/v1/object/public${s.image_url}`;

    setSelectedSpeaker({
      name: s.name,
      title: s.title,
      image: fullImg,
      description: s.description || s.title,
      website: s.website,
      videoUrl: s.video_url,
      talk: s.talk_title
        ? {
            title: s.talk_title,
            description: s.talk_description || '',
            language: s.talk_language || 'Arabic',
            topic: s.talk_topic || 'Innovation',
            tags: s.talk_tags || [],
          }
        : undefined,
    });
  };

  if (is2027) return <>
    <PotentialSpeakersPage>
      {dynamicSpeakers.some(speaker => speaker.is_revealed) && <section className="potential-shell py-14" aria-label="Official speaker announcements"><p className="potential-eyebrow">Official announcements</p><h2 className="text-3xl font-bold mt-3 mb-7">Announced speakers</h2><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{dynamicSpeakers.filter(speaker => speaker.is_revealed).map(speaker => <button type="button" key={speaker.id} onClick={() => openDynamicSpeaker(speaker)} className="rounded-2xl border border-white/15 p-6 text-left hover:border-ted-red"><h3 className="text-xl font-bold">{speaker.name}</h3><p className="text-sm text-gray-400 mt-2">{speaker.title}</p><span className="text-ted-red text-sm block mt-4">Read their profile</span></button>)}</div></section>}
    </PotentialSpeakersPage>
    <SpeakerPopup isOpen={!!selectedSpeaker} onClose={() => setSelectedSpeaker(null)} speaker={selectedSpeaker} />
  </>;

  return (
    <>
      <SEO
        title={is2027 && themeRevealed
          ? `Speakers - TEDxAmman 2027 | Beyond Why`
          : `Speakers - TEDxAmman ${conferenceYear}`}
        description={is2027 && themeRevealed
          ? `The voices of TEDxAmman 2027 are being curated for the Beyond Why conference in Amman on ${conferenceDateLabel}. The question was only the beginning.`
          : `Meet the speakers and ideas being curated for TEDxAmman ${conferenceYear}.`}
      />
      <div className="bg-white">

        {/* ═══════════════════════════════════════════════════════════════════
          CURRENT CONFERENCE SPEAKERS
          ═══════════════════════════════════════════════════════════════════ */}
        <section className="relative min-h-[100dvh] flex items-center justify-center overflow-hidden bg-[#030303] pt-28 pb-16">
          {/* Background layers */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {/* Spotlight from top center */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[800px] bg-gradient-to-b from-ted-red/[0.07] via-ted-red/[0.02] to-transparent blur-[80px] rounded-full" />
            {/* Side nebulae */}
            <motion.div
              animate={reduceMotion ? { opacity: 0.12 } : { scale: [1, 1.15, 1], opacity: [0.08, 0.16, 0.08] }}
              transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -top-[15%] -left-[10%] w-[50vw] h-[50vw] bg-[#e62b1e]/10 blur-[200px] rounded-full"
            />
            <motion.div
              animate={reduceMotion ? { opacity: 0.08 } : { scale: [1.1, 0.9, 1.1], opacity: [0.05, 0.12, 0.05] }}
              transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 4 }}
              className="absolute -bottom-[20%] -right-[10%] w-[45vw] h-[45vw] bg-red-700/8 blur-[180px] rounded-full"
            />
            {/* Micro grid */}
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.025) 1px, transparent 1px)', backgroundSize: '32px 32px' }} />

          </div>

          {/* Content */}
          <div className="relative z-20 w-full max-w-5xl mx-auto px-6 flex flex-col items-center text-center">

            {/* Title */}
            <motion.h1
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight leading-[1.1] mb-4"
            >
              <span className="text-white">TEDxAmman {conferenceYear}</span>
              <br />
              <span className="text-ted-red">Speakers</span>
            </motion.h1>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.8 }}
              className="text-base sm:text-lg text-gray-400 max-w-xl mx-auto mb-10 leading-relaxed font-light"
            >
              {is2027 && themeRevealed
                ? <>The voices exploring youth, technology and the human experience through <strong className="text-white">Beyond Why</strong>.</>
                : <>The visionaries, innovators, and changemakers taking the red circle at TEDxAmman {conferenceYear}.</>}
            </motion.p>

            {/* ── Dynamic Speaker Lineup (or Silhouette Fallback) ── */}
            {dynamicSpeakers.length > 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.8 }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 w-full max-w-6xl mx-auto mb-12 text-left"
              >
                {dynamicSpeakers
                  .slice()
                  .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
                  .map((spk, i) => {
                  const fullImg = spk.image_url.startsWith('http')
                    ? spk.image_url
                    : `${supabaseUrl}/storage/v1/object/public${spk.image_url}`;

                  if (!spk.is_revealed) {
                    return (
                      <motion.div
                        key={spk.id || i}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 * i, duration: 0.5 }}
                        className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 flex flex-col items-center justify-center text-center aspect-[4/5] relative overflow-hidden"
                      >
                        <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-ted-red/40">
                          <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                          </svg>
                        </div>
                        <span className="text-ted-red text-[10px] font-bold uppercase mb-2">
                          Speaker #{i + 1}
                        </span>
                        <h4 className="text-white font-black text-base">To Be Revealed</h4>
                        <p className="text-gray-500 text-xs mt-1">Stay tuned for the official announcement</p>
                      </motion.div>
                    );
                  }

                  return (
                    <motion.button
                      key={spk.id || i}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 * i, duration: 0.5 }}
                      whileHover={{ y: -6, transition: { duration: 0.2 } }}
                      type="button"
                      aria-label={`Meet ${spk.name}`}
                      onClick={() => openDynamicSpeaker(spk)}
                      className="bg-gradient-to-b from-white/[0.08] to-white/[0.02] border border-white/15 hover:border-ted-red/60 rounded-3xl overflow-hidden text-left cursor-pointer shadow-xl hover:shadow-[0_16px_50px_rgba(230,43,30,0.2)] group transition-all duration-300 flex flex-col"
                    >
                      <div className="relative aspect-[4/5] overflow-hidden bg-black/60">
                        <img
                          src={fullImg}
                          alt={spk.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {spk.badge && (
                          <div className="absolute top-3 left-3 px-3 py-1 rounded-sm bg-ted-red text-white text-[10px] font-black uppercase tracking-wider ">
                            {spk.badge}
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-5">
                          <h4 className="text-lg sm:text-xl font-black text-white group-hover:text-ted-red transition-colors leading-tight">
                            {spk.name}
                          </h4>
                          <p className="text-xs text-gray-300 line-clamp-1 mt-1 font-medium">
                            {spk.title}
                          </p>
                        </div>
                      </div>

                      {spk.talk_title && (
                        <div className="p-4 bg-black/60 border-t border-white/10 text-xs text-gray-300 flex items-center gap-2">
                          <span className="text-ted-red font-bold">🎤</span>
                          <span className="truncate font-semibold text-white">{spk.talk_title}</span>
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </motion.div>
            ) : (
              <div className="w-full max-w-2xl rounded-3xl border border-white/10 bg-white/[0.03] px-6 py-10 sm:p-12 mb-10">
                <div className="w-12 h-0.5 bg-ted-red mx-auto mb-6" aria-hidden="true" />
                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
                  {lineupError ? 'Discover the next voices' : loadingDynamic ? 'Loading the speaker lineup' : 'Speaker announcements coming soon'}
                </h2>
                <p role="status" className="text-gray-400 leading-relaxed">
                  {lineupError ? 'The lineup could not be loaded. Please try again.' : loadingDynamic ? 'Getting the latest TEDxAmman speaker announcements.' : 'We’re curating the next chapter of TEDxAmman. Meet our speakers here as they are announced.'}
                </p>
                {lineupError && <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-5 text-white underline underline-offset-4">Try again</button>}
              </div>
            )}

            {/* Date + CTA row */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2, duration: 0.6 }}
              className="flex flex-col items-center gap-6"
            >
              {/* Date pill */}
              <div className="inline-flex items-center gap-3">
                <svg className="w-4 h-4 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                <span className="text-sm text-gray-400 font-medium tracking-wide">{conferenceDateLabel} · Amman, Jordan</span>
              </div>

              {/* Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <a
                  href={settings.statusSpeakerNominations === 'OPEN' ? '/nominate' : '/contact'}
                  className="px-8 py-3.5 bg-ted-red hover:bg-red-700 text-white rounded-full font-bold tracking-wide transition-all duration-300 shadow-[0_4px_20px_rgba(230,43,30,0.3)] hover:shadow-[0_6px_30px_rgba(230,43,30,0.4)] hover:-translate-y-0.5"
                >
                  {settings.statusSpeakerNominations === 'OPEN' ? 'Nominate a speaker' : 'Get conference updates'}
                </a>
                <a
                  href="/legacy"
                  className="px-8 py-3.5 bg-white/[0.04] hover:bg-white/[0.08] text-gray-300 rounded-full font-bold tracking-wide border border-white/[0.08] hover:border-white/[0.15] transition-all duration-300"
                >
                  2025 Archive
                </a>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Speaker Popup */}
        <SpeakerPopup
          isOpen={!!selectedSpeaker}
          onClose={() => setSelectedSpeaker(null)}
          speaker={selectedSpeaker}
        />
      </div>
    </>
  );

};

export default Speakers;
