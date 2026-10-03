import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import SpeakerPopup from '../components/SpeakerPopup';

import { gridSpeakers, Speaker } from '../utils/speakersData';
import nellyAttarImage from '../../assets/Global speakers pics/Nelly.jpg?optimized';
import reemaDarrasImage from '../../assets/Global speakers pics/Reema.jpg?optimized';
import parisNorrissImage from '../../assets/Global speakers pics/paris.jpg?optimized';

import ibrahimAburajabImage from '../../assets/ibrahim.jpg?optimized';
import talaAlKurdImage from '../../assets/Global speakers pics/Tala AlKurd.jpg?optimized';
import salahHamedImage from '../../assets/Global speakers pics/Salah Hamed.jpg?optimized';
import ahmadAburobImage from '../../assets/ahmadaburob.jpg?optimized';
import dinaHalasehImage from '../../assets/Dina Hulseh.jpg?optimized';
import rateelImage from '../../assets/rateel.jpg?optimized';
import abdullahAlBaghdadiImage from '../../assets/abdullahalbaghdadi.jpg?optimized';
import timaShomaliImage from '../../assets/timashomali.jpg?optimized';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, is2027Edition, isThemeAnnounced, useSiteSettings } from '../context/SiteSettingsContext';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.4, 0, 0.2, 1] }
  }
};

// Badge labels for main speakers (mapped by id)
const speakerBadges: Record<number, string> = {
  1: 'Life Strategist',
  2: 'Influential Creator',
  3: 'Global Entertainer',
  4: 'Tech Storyteller',
  5: 'Venture Capitalist',
  6: 'Travel Storyteller',
  7: 'Global IEEE President & CEO',
};

// Global Idea Search speakers data
const globalIdeaSearchSpeakers = [
  {
    id: 108,
    name: "Ahmad Aburob",
    badge: "Content Creator",
    title: "CEO at The Content Factory | YouTuber with 10M subscribers",
    image: ahmadAburobImage,
    videoUrl: "https://youtu.be/pfM-Z64F5SE?si=t47b5Q1w4efza3Z1",
    description: "Ahmad Aburob is a Jordanian YouTuber, entrepreneur, and CEO of The Content Factory (TCF). With over 9 million subscribers, he has built one of the Arab world's largest infotainment channels, mixing humor, storytelling, and science into cinematic content. Beyond YouTube, he leads TCF, a creative agency helping brands grow through powerful content marketing. Recognized as Middle Eastern Social Media Star at the 2022 People's Choice Awards, Aburob continues to push the limits of Arabic digital content.",
    website: "https://www.instagram.com/aburob/",
    talk: {
      title: "How I Learned to Defeat My Ego",
      description: "When his life hit a low point, YouTuber and entrepreneur Ahmad Aburob realized his biggest battle was not the situation around him, but the ego inside him. He shares the mindset shifts that helped him let go of pride, regain control, and rebuild with clarity and resilience.",
      language: "Arabic",
      topic: "Business",
      tags: ["Business", "Control", "Hardship", "Life"],
    },
  },
  {
    id: 102,
    name: "Reema Darras",
    badge: "Leadership Expert",
    title: "Emotional Intelligence & Leadership Expert",
    image: reemaDarrasImage,
    videoUrl: "https://youtu.be/1xPWsKUm1L8?si=9i5yKMQrhYHY4dum",
    description: "Reema Darras is an Emotional Intelligence enthusiast and keynote speaker and leadership development expert who inspires people to lead boldly by creating environments where they feel seen, heard, and empowered. With over a decade of experience partnering with leaders in the technology sector leading multi-cultural teams, she specializes in human-centered AI transformation, helping teams navigate complexity while fostering trust, connection, and resilience.",
    website: "https://reemadarras.com",
    talk: {
      title: "Redefining Resilience Beyond the Boardroom",
      description: "What if the strongest people are not the ones celebrated at the top, but those carrying burdens most of us never see? Emotional intelligence and leadership expert Reema Darras challenges the way we define resilience and success, and shows why real strength is often collective, rooted in compassion, community, and truth. She invites leaders to rethink what it means to succeed and to lead with purpose.",
      language: "English",
      topic: "Global Issues",
      tags: ["Climate Change", "Conflict", "Empathy", "Leadership", "Mental health", "Social Justice"],
    },
  },
  {
    id: 107,
    name: "Salah Hamed",
    badge: "Tech Content Creator",
    title: "CEO of Basha Media Productions",
    image: salahHamedImage,
    videoUrl: "https://youtu.be/S246dhbvPaA?si=YbTQD0mU9ID5jN2m",
    description: "Salah is a Jordanian tech enthusiast who spent 7 years of his professional career restructuring marketing strategies for brands all over the middle east. In 2014, Salah decided to pursue his real passion in creating quality Arabic content, utilizing his marketing background and love for technology to build a YouTube channel covering everything tech-related.",
    website: "https://www.youtube.com/AndroidBasha",
    talk: {
      title: "How a 10-Second Ringtone Changed My Life",
      description: "A 10-second ringtone sparked a curiosity that set Salah Hamed on a completely new path, from marketing to building Arabic tech content full time. He shares how one small moment can start a bigger mission, and why creating accessible tech stories in Arabic can inspire more people to learn, explore, and build.",
      language: "English",
      topic: "Technology",
      tags: ["Positive Thinking", "Productivity", "Social Entrepreneurship", "Technology"],
    },
  },
  {
    id: 109,
    name: "Dina Halaseh",
    badge: "Brain Trainer",
    title: "Educational Psychologist & Brain Trainer",
    image: dinaHalasehImage,
    videoUrl: "https://youtu.be/GfzHjubCN7s?si=ADy6J7cvRhJVu-n-",
    description: "Dina Halaseh is an educational psychologist and certified brain trainer who has spent more than a decade helping children and adults unlock their learning potential. As the founder of a brain training center in Jordan and a consultant for similar centers in Saudi Arabia, she has worked with students once dismissed as 'slow' or 'behind,' only to see them thrive once their core cognitive skills were developed.",
    website: "https://www.linkedin.com/in/dina-halaseh-26302a4a/",
    talk: {
      title: "Train Your Brain To Get Smarter",
      description: "Many people assume intelligence is something you are born with, but educational psychologist and brain trainer Dina Halaseh argues it can be strengthened. Drawing on real stories from her work with students and adults, she explains how building core skills like attention, memory, and reasoning can improve learning, confidence, and everyday performance.",
      language: "English",
      topic: "Education",
      tags: ["Brain", "Cognitive science", "Decision making", "Development", "Education", "Memory"],
    },
  },
  {
    id: 101,
    name: "Nelly Attar",
    badge: "Athlete",
    title: "Extreme Sports Athlete",
    image: nellyAttarImage,
    videoUrl: "https://youtu.be/hp0R6zGPXEI?si=N1txS3a9i_v-vgMQ",
    description: "Nelly Attar is a Lebanese-Saudi mountaineer, sports entrepreneur, and former psychologist who has become one of the Arab world's leading voices in sports and women's empowerment. She is the founder of MOVE, Saudi Arabia's first dance studio, and has led a groundbreaking career in mountaineering-climbing over 40 major peaks, including Mount Everest.",
    website: "https://www.linkedin.com/in/nellyattar",
    talk: {
      title: "How Far Are You Willing to Go?",
      description: "Before women could train publicly in Saudi Arabia, athlete and adventurer Nelly Attar taught dance classes and helped build an underground sports community. She shares how taking that risk led to the Kingdom's first dance studio and later pushed her toward Everest and K2, and what courage can look like when it is shaped by loss and the choice to keep going.",
      language: "English",
      topic: "Life",
      tags: ["Achievement", "Adventure", "Creativity", "Extreme Sports", "Grit", "Women"],
    },
  },
  {
    id: 103,
    name: "Paris Norriss",
    badge: "TV Host",
    title: "TV Host",
    image: parisNorrissImage,
    videoUrl: "https://youtu.be/wdF9Nvov4VU?si=EjRhXoQQ2NNMWJqI",
    description: "Paris Norriss redefines the limits of human potential through extraordinary feats of exploration and endurance. As creator of 'The Grit Code,' he transforms high-stakes adventure experiences into powerful lessons for organizations seeking to thrive under pressure.",
    website: "https://www.parisnorriss.com",
    talk: {
      title: "The Grit Code",
      description: "Adventurer and TV host Paris Norriss recounts his 39-day row across the Pacific Ocean and the moment a cargo ship nearly ended everything. From that experience, he shares the \"Grit Code\" as a practical mindset framework to stay steady under pressure, recover fast from setbacks, and keep moving toward meaningful goals.",
      language: "English",
      topic: "Social Sciences",
      tags: ["Adventure", "Grit", "Leadership", "Positive Thinking", "Psychology", "Vision"],
    },
  },
  {
    id: 106,
    name: "Tala Al Kurd",
    badge: "Mental Health Advocate",
    title: "Psychotherapist, Mental Health advocate",
    image: talaAlKurdImage,
    videoUrl: "https://www.youtube.com/watch?v=H0VRzyFQgY8",
    description: "Tala Al Kurd holds an MA in Psychotherapy and Counselling and a Postgraduate Diploma in Education. She has over 20 years of experience in the mental health field, working with local and international NGOs as well as in private practice.",
    website: "https://www.linkedin.com/in/tala-al-kurd-68362437",
    talk: {
      title: "Reclaiming Our Mental Health Roots",
      description: "Many people think of mental health only as a diagnosis, but psychotherapist and mental health advocate Tala Al Kurd invites a different view: well-being as a daily way of life. She shows how care and resilience have long been woven into culture through language, music, art, and faith, and how recognizing those roots can help reduce stigma and support a more balanced, human approach to mental health.",
      language: "English",
      topic: "Health",
      tags: ["Choice", "Communication", "Health", "Ideas", "Language", "Mental health"],
    },
  },
  {
    id: 105,
    name: "Ibrahim Aburajab",
    badge: "Tech Builder",
    title: "Entrepreneur | Technology Builder",
    image: ibrahimAburajabImage,
    videoUrl: "https://youtu.be/kRVUoFqPUKU?si=6RJ55g6FQU8AGbKp",
    description: "Ibrahim Aburajab is a dynamic technology leader and entrepreneur who has co-founded and scaled multiple startups across the MENA region, delivering high-impact platforms in cloud, AI/ML, and digital transformation.",
    website: "https://www.linkedin.com/in/ibrahimaburajab/",
    talk: {
      title: "Impact Through Technology",
      description: "After traveling across Jordan, Ibrahim Aburajab saw how many local guides, artisans, cooks, and beekeepers have powerful stories and skills that rarely reach beyond their communities. He shares how human-centered digital platforms can help those voices be heard, connect hidden talent with global audiences, and create real economic and cultural impact.",
      language: "English",
      topic: "Technology",
      tags: ["Community", "Developing World", "Global issues", "Impact", "Technology", "Women in business"],
    },
  },
];

const Speakers = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings, { month: 'long', day: 'numeric', year: 'numeric' });
  const is2027 = is2027Edition(settings);
  const themeRevealed = isThemeAnnounced(settings);
  const [selectedSpeaker, setSelectedSpeaker] = useState<Speaker | null>(null);

  const [dynamicSpeakers, setDynamicSpeakers] = useState<any[]>([]);
  const [loadingDynamic, setLoadingDynamic] = useState(true);

  const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');

  useEffect(() => {
    fetch(`/.netlify/functions/admin-speakers?year=${conferenceYear}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.speakers)) {
          setDynamicSpeakers(data.speakers);
        }
      })
      .catch((err) => console.warn('Could not load dynamic speakers:', err))
      .finally(() => setLoadingDynamic(false));
  }, [conferenceYear]);

  const openDynamicSpeaker = (s: any) => {
    const fullImg = s.image_url.startsWith('http')
      ? s.image_url
      : `${supabaseUrl}/storage/v1/object/public${s.image_url}`;

    setSelectedSpeaker({
      id: s.id,
      name: s.name,
      title: s.title,
      image: fullImg,
      isRevealed: s.is_revealed,
      description: s.description || s.title,
      website: s.website,
      videoUrl: s.video_url,
      revealDate: new Date(),
      talk: s.talk_title
        ? {
            title: s.talk_title,
            description: s.talk_description || '',
            language: s.talk_language || 'Arabic',
            topic: s.talk_topic || 'Innovation',
            tags: s.talk_tags || [],
          }
        : undefined,
    } as Speaker);
  };

  const openSpeaker = (s: typeof globalIdeaSearchSpeakers[0]) => {
    setSelectedSpeaker({
      id: s.id,
      name: s.name,
      title: s.title,
      image: s.image,
      isRevealed: true,
      description: s.description,
      website: s.website,
      videoUrl: (s as any).videoUrl,
      revealDate: new Date('2026-09-15T00:00:00'),
      talk: s.talk,
    } as Speaker);
  };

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
          2026 SPEAKERS -COMING SOON (Cinematic Hero)
          ═══════════════════════════════════════════════════════════════════ */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#030303] pt-20">
          {/* Background layers */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {/* Spotlight from top center */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[800px] bg-gradient-to-b from-ted-red/[0.07] via-ted-red/[0.02] to-transparent blur-[80px] rounded-full" />
            {/* Side nebulae */}
            <motion.div
              animate={{ scale: [1, 1.15, 1], opacity: [0.08, 0.16, 0.08] }}
              transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -top-[15%] -left-[10%] w-[50vw] h-[50vw] bg-[#e62b1e]/10 blur-[200px] rounded-full"
            />
            <motion.div
              animate={{ scale: [1.1, 0.9, 1.1], opacity: [0.05, 0.12, 0.05] }}
              transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 4 }}
              className="absolute -bottom-[20%] -right-[10%] w-[45vw] h-[45vw] bg-red-700/8 blur-[180px] rounded-full"
            />
            {/* Micro grid */}
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.025) 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
            {/* Bottom fade to content */}
            <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-white to-transparent z-10" />
          </div>

          {/* Floating embers */}
          <div className="absolute inset-0 pointer-events-none z-0">
            {[...Array(14)].map((_, i) => (
              <motion.div
                key={`spk-e-${i}`}
                className="absolute rounded-full"
                style={{
                  width: Math.random() * 2.5 + 1 + 'px',
                  height: Math.random() * 2.5 + 1 + 'px',
                  left: Math.random() * 100 + '%',
                  top: 55 + Math.random() * 45 + '%',
                  background: i % 3 === 0 ? '#e62b1e' : 'rgba(255,255,255,0.25)',
                }}
                animate={{ y: [0, -(60 + Math.random() * 120)], opacity: [0, 0.6, 0] }}
                transition={{ duration: Math.random() * 4 + 5, repeat: Infinity, ease: "easeOut", delay: Math.random() * 6 }}
              />
            ))}
          </div>

          {/* Content */}
          <div className="relative z-20 w-full max-w-5xl mx-auto px-6 flex flex-col items-center text-center">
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
              <span className="text-xs sm:text-sm font-bold tracking-[0.25em] text-ted-red/90 uppercase">{conferenceYear} Lineup</span>
            </motion.div>

            {/* Title */}
            <motion.h1
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight leading-[1.1] mb-4"
            >
              {dynamicSpeakers.some((s) => s.is_revealed) ? (
                <>
                  <span className="text-white">The Voices of</span>
                  <br />
                  <span className="text-ted-red" style={{ textShadow: '0 0 80px rgba(230,43,30,0.3)' }}>
                    TEDxAmman {conferenceYear}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-white">New Voices</span>
                  <br />
                  <span className="text-ted-red" style={{ textShadow: '0 0 80px rgba(230,43,30,0.3)' }}>
                    Coming Soon
                  </span>
                </>
              )}
            </motion.h1>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.8 }}
              className="text-base sm:text-lg text-gray-400 max-w-xl mx-auto mb-10 leading-relaxed font-light"
            >
              {is2027 && themeRevealed
                ? <>The exceptional speakers and thought leaders sharing groundbreaking ideas at <strong className="text-white">TEDxAmman {conferenceYear}</strong>.</>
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
                        <span className="px-3 py-1 rounded-full bg-ted-red/20 text-ted-red text-[10px] font-bold uppercase tracking-wider mb-2 border border-ted-red/30">
                          Speaker #{i + 1}
                        </span>
                        <h4 className="text-white font-black text-base">To Be Revealed</h4>
                        <p className="text-gray-500 text-xs mt-1">Stay tuned for the official announcement</p>
                      </motion.div>
                    );
                  }

                  return (
                    <motion.div
                      key={spk.id || i}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 * i, duration: 0.5 }}
                      whileHover={{ y: -6, transition: { duration: 0.2 } }}
                      onClick={() => openDynamicSpeaker(spk)}
                      className="bg-gradient-to-b from-white/[0.08] to-white/[0.02] border border-white/15 hover:border-ted-red/60 rounded-3xl overflow-hidden cursor-pointer shadow-xl hover:shadow-[0_16px_50px_rgba(230,43,30,0.2)] group transition-all duration-300 flex flex-col"
                    >
                      <div className="relative aspect-[4/5] overflow-hidden bg-black/60">
                        <img
                          src={fullImg}
                          alt={spk.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {spk.badge && (
                          <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-ted-red text-white text-[10px] font-black uppercase tracking-wider shadow-lg">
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
                    </motion.div>
                  );
                })}
              </motion.div>
            ) : (
              /* ── Speaker Silhouette Cards Fallback ── */
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.9 }}
                className="flex items-end justify-center gap-3 sm:gap-4 md:gap-5 mb-12 w-full max-w-2xl mx-auto"
              >
                {[
                  { h: 'h-32 sm:h-40', w: 'w-20 sm:w-24', opacity: 'opacity-40' },
                  { h: 'h-40 sm:h-48', w: 'w-24 sm:w-28', opacity: 'opacity-50' },
                  { h: 'h-48 sm:h-56', w: 'w-28 sm:w-32', opacity: 'opacity-100', featured: true },
                  { h: 'h-40 sm:h-48', w: 'w-24 sm:w-28', opacity: 'opacity-50' },
                  { h: 'h-32 sm:h-40', w: 'w-20 sm:w-24', opacity: 'opacity-40' },
                ].map((card, i) => (
                  <motion.div
                    key={`sil-${i}`}
                    initial={{ opacity: 0, y: 30, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ delay: 0.8 + i * 0.1, duration: 0.5 }}
                    className={`relative ${card.w} ${card.h} ${card.opacity}`}
                  >
                    <div
                      className={`w-full h-full rounded-2xl flex flex-col items-center justify-center gap-2 transition-all duration-500 ${
                        card.featured
                          ? 'bg-gradient-to-b from-ted-red/[0.08] to-white/[0.02] border border-ted-red/20 shadow-[0_0_40px_rgba(230,43,30,0.08)]'
                          : 'bg-white/[0.03] border border-white/[0.06]'
                      }`}
                    >
                      <svg
                        className={`${
                          card.featured ? 'w-10 h-10 sm:w-12 sm:h-12 text-ted-red/30' : 'w-7 h-7 sm:w-9 sm:h-9 text-white/10'
                        }`}
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                      </svg>
                      <span className={`text-lg sm:text-xl font-black ${card.featured ? 'text-ted-red/25' : 'text-white/[0.07]'}`}>
                        ?
                      </span>
                    </div>
                    {card.featured && (
                      <motion.div
                        animate={{ opacity: [0.15, 0.35, 0.15] }}
                        transition={{ duration: 3, repeat: Infinity }}
                        className="absolute -inset-2 rounded-3xl bg-ted-red/5 blur-xl -z-10"
                      />
                    )}
                  </motion.div>
                ))}
              </motion.div>
            )}

            {/* Date + CTA row */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2, duration: 0.6 }}
              className="flex flex-col items-center gap-6"
            >
              {/* Date pill */}
              <div className="inline-flex items-center gap-3 px-6 py-2.5 rounded-full bg-white/[0.03] border border-white/[0.07]">
                <svg className="w-4 h-4 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                <span className="text-sm text-gray-400 font-medium tracking-wide">{conferenceDateLabel} · Amman, Jordan</span>
              </div>

              {/* Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <a
                  href="/contact"
                  className="px-8 py-3.5 bg-ted-red hover:bg-red-700 text-white rounded-full font-bold tracking-wide transition-all duration-300 shadow-[0_4px_20px_rgba(230,43,30,0.3)] hover:shadow-[0_6px_30px_rgba(230,43,30,0.4)] hover:-translate-y-0.5"
                >
                  Get Notified
                </a>
                <a
                  href="#speakers-2025"
                  className="px-8 py-3.5 bg-white/[0.04] hover:bg-white/[0.08] text-gray-300 rounded-full font-bold tracking-wide border border-white/[0.08] hover:border-white/[0.15] transition-all duration-300"
                >
                  View 2025 Speakers ↓
                </a>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
          2025 SPEAKERS ARCHIVE
          ═══════════════════════════════════════════════════════════════════ */}
        <div id="speakers-2025" className="pt-24 pb-20">
          <div className="container-padding max-w-7xl mx-auto">

            {/* Archive Header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-16"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-gray-200 bg-gray-50 text-xs font-bold tracking-[0.2em] text-gray-500 uppercase mb-6">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                {is2027 ? 'Past Conference · 2025 Edition' : '2025 Edition'}
              </div>
              <h2 className="text-4xl md:text-5xl font-bold mb-5 bg-clip-text text-transparent bg-gradient-to-r from-gray-900 via-ted-red to-gray-900 pb-2">
                {is2027 ? 'TEDxAmman 2025 Speakers' : 'Our 2025 Speakers'}
              </h2>
              <p className="text-lg text-gray-500 max-w-2xl mx-auto leading-relaxed">
                {is2027
                  ? 'The incredible voices who took the TEDxAmman stage in 2025. Their ideas, including one selected for TED 2026 in Vancouver, continue to inspire.'
                  : 'The incredible voices who took the TEDxAmman stage in 2025: ideas that continue to inspire.'}
              </p>
            </motion.div>

            {/* ─── Main Speakers Grid (3-col) ─── */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={containerVariants}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto mb-28"
            >
              {gridSpeakers.map((speaker) => (
                <motion.div
                  key={speaker.id}
                  variants={itemVariants}
                  whileHover={{ y: -8, transition: { duration: 0.3 } }}
                  className="bg-white rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-red-900/10 border border-gray-100 cursor-pointer transition-all duration-300 group"
                  onClick={() => speaker.isRevealed ? setSelectedSpeaker(speaker) : null}
                >
                  {/* Image */}
                  <div className="relative aspect-[4/5] bg-gray-100 overflow-hidden">
                    <img
                      src={speaker.image}
                      alt={speaker.name}
                      className={`w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out ${!speaker.isRevealed ? 'blur-lg' : ''}`}
                    />
                    {/* Badge */}
                    {speaker.isRevealed && speakerBadges[speaker.id] && (
                      <div className="absolute top-4 right-4 max-w-[calc(100%-2rem)] bg-ted-red text-white px-3 py-1 rounded-full text-[10px] sm:text-xs font-bold tracking-wider uppercase shadow-[0_0_15px_rgba(230,43,30,0.6)] group-hover:shadow-[0_0_20px_rgba(230,43,30,0.8)] transition-shadow duration-300 truncate text-center">
                        {speakerBadges[speaker.id]}
                      </div>
                    )}
                  </div>
                  {/* Info */}
                  <div className="p-5 relative">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-ted-red/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <h3 className="text-lg font-bold text-gray-900 mb-1 group-hover:text-ted-red transition-colors duration-300">
                      {speaker.name}
                    </h3>
                    <p className="text-gray-500 text-xs sm:text-sm line-clamp-2 leading-relaxed">
                      {speaker.title}
                    </p>
                  </div>
                </motion.div>
              ))}
            </motion.div>

            {/* ─── Historic Collaboration Pill ─── */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="text-center mb-6"
            >
              <div className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-ted-red/30 bg-ted-red/10 text-ted-red text-sm font-bold tracking-widest uppercase shadow-[0_0_15px_rgba(230,43,30,0.15)] hover:shadow-[0_0_25px_rgba(230,43,30,0.3)] transition-shadow duration-500 cursor-default">
                <motion.svg
                  animate={{ rotate: 360 }}
                  transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </motion.svg>
                Historic Collaboration
              </div>
            </motion.div>

            {/* ─── Global Idea Search Intro ─── */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-16 max-w-3xl mx-auto"
            >
              <h2 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-gray-900 via-ted-red to-gray-900 pb-2 mb-4">
                TEDx Global Idea Search
              </h2>
              <p className="text-lg text-gray-500 leading-relaxed">
                TED was on a mission to find the best ideas and speakers from across the globe. In partnership with nine incredible TEDx communities, TED held Global Idea Searches on six continents in 2025.
              </p>
            </motion.div>

            {/* ─── Global Idea Search Speakers Grid (4-col) ─── */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={containerVariants}
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 max-w-5xl mx-auto mb-20"
            >
              {globalIdeaSearchSpeakers.map((speaker) => (
                <motion.div
                  key={speaker.id}
                  variants={itemVariants}
                  whileHover={{ y: -8, transition: { duration: 0.3 } }}
                  className="bg-white rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-red-900/10 border border-gray-100 cursor-pointer transition-all duration-300 group"
                  onClick={() => openSpeaker(speaker)}
                >
                  {/* Image */}
                  <div className="relative aspect-[4/5] bg-gray-100 overflow-hidden">
                    <img
                      src={speaker.image}
                      alt={speaker.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                    />
                    {/* Premium Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300" />

                    {/* Badge */}
                    <div className="absolute top-4 right-4 max-w-[calc(100%-2rem)] bg-ted-red text-white px-3 py-1 rounded-full text-[10px] sm:text-xs font-bold tracking-wider uppercase shadow-[0_0_15px_rgba(230,43,30,0.6)] group-hover:shadow-[0_0_20px_rgba(230,43,30,0.9)] transition-shadow duration-300 truncate text-center">
                      {speaker.badge}
                    </div>

                    {/* Name overlay at bottom */}
                    <div className="absolute bottom-0 left-0 right-0 p-5 translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                      {/* Subtle red line accent */}
                      <div className="w-8 h-1 bg-ted-red mb-3 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 delay-100" />
                      <h3 className="text-lg sm:text-xl font-bold text-white drop-shadow-lg mb-1">{speaker.name}</h3>
                      <p className="text-gray-200 text-xs sm:text-sm drop-shadow-md line-clamp-2 opacity-90">{speaker.title}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>

            {/* ─── Global Idea Search Explainer + Stats ─── */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-28"
            >
              <div className="bg-gray-50 rounded-3xl p-8 md:p-12 border border-gray-100 shadow-xl relative overflow-hidden">
                {/* Subtle background glow for the explainer box */}
                <div className="absolute -top-40 -right-40 w-96 h-96 bg-ted-red/5 rounded-full blur-3xl pointer-events-none" />

                {/* Header */}
                <div className="text-center mb-10 relative z-10">
                  <h3 className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-ted-red to-red-600 mb-2">
                    TEDx Global Idea Search
                  </h3>
                  <p className="text-lg text-gray-500 font-medium tracking-wide">
                    Coached, Curated & Chosen by TED
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start relative z-10">
                  {/* Left - Text */}
                  <div className="space-y-8">
                    {/* Historic First */}
                    <div className="border-l-4 border-ted-red pl-6 py-3 bg-white shadow-sm rounded-r-xl">
                      <h4 className="text-xl font-bold text-ted-red mb-3">
                        A Historic First for the Middle East
                      </h4>
                      <p className="text-gray-600 leading-relaxed">
                        For the first time in MENA, TED partners with a TEDx Community to uncover the next global voice. One of only nine TEDx events worldwide across six continents for this global collaboration.
                      </p>
                    </div>

                    {/* Selection Process */}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                      <h4 className="text-xl font-bold text-gray-900 mb-4">
                        The Selection Process
                      </h4>
                      <p className="text-gray-600 leading-relaxed">
                        Every speaker is handpicked and prepared under TED's global team. TED leads, coaches, and curates the session speakers. TED chooses <span className="text-ted-red font-bold text-xl">10 speakers</span> in which <span className="font-bold text-gray-900 text-xl">One speaker</span> will be selected to present at <span className="text-ted-red font-semibold">TED 2026 in Vancouver</span>, the largest and most prestigious TED event worldwide.
                      </p>
                    </div>

                    {/* CTA */}
                    <div>
                      <a
                        href="https://www.ted.com/about/conferences/speaking-at-ted/global-idea-search"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-3 bg-ted-red text-white px-8 py-3.5 rounded-full font-bold tracking-wide hover:bg-red-700 hover:-translate-y-1 transition-all duration-300 shadow-[0_4px_14px_0_rgba(230,43,30,0.39)] hover:shadow-[0_6px_20px_rgba(230,43,30,0.23)]"
                      >
                        <span>Learn More on TED.com</span>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                      </a>
                    </div>
                  </div>

                  {/* Right - Stats */}
                  <div className="space-y-5">
                    <motion.div
                      whileHover={{ scale: 1.03, y: -4 }}
                      className="bg-white shadow-md hover:shadow-xl hover:shadow-red-900/5 transition-all duration-300 border border-gray-100 rounded-2xl p-8 text-center cursor-default"
                    >
                      <div className="text-5xl font-bold text-ted-red mb-2 drop-shadow-sm">10</div>
                      <div className="text-gray-900 font-bold text-lg">Voices</div>
                      <div className="text-sm text-gray-500 mt-1">Selected from our region</div>
                    </motion.div>

                    <motion.div
                      whileHover={{ scale: 1.03, y: -4 }}
                      className="bg-white shadow-md hover:shadow-xl transition-all duration-300 border border-gray-100 rounded-2xl p-8 text-center cursor-default"
                    >
                      <div className="text-5xl font-bold text-gray-900 mb-2 drop-shadow-sm">6</div>
                      <div className="text-gray-900 font-bold text-lg">Minutes Each</div>
                      <div className="text-sm text-gray-500 mt-1">To share their idea</div>
                    </motion.div>

                    <motion.div
                      whileHover={{ scale: 1.03, y: -4 }}
                      className="bg-white shadow-md hover:shadow-xl hover:shadow-red-900/5 transition-all duration-300 border border-gray-100 rounded-2xl p-8 text-center cursor-default"
                    >
                      <div className="text-5xl font-bold text-ted-red mb-2 drop-shadow-sm">1</div>
                      <div className="text-gray-900 font-bold text-lg">Shot at Global Stage</div>
                      <div className="text-sm text-gray-500 mt-1">TED 2026 Vancouver</div>
                    </motion.div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* ─── Masters of Ceremony ─── */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={containerVariants}
              className="mb-16"
            >
              {/* Header */}
              <motion.div variants={itemVariants} className="text-center mb-14">
                <h2 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-ted-red to-red-600 mb-4 pb-1">
                  Masters of Ceremony
                </h2>
                <div className="flex items-center justify-center gap-3 text-ted-red mb-6">
                  <svg className="w-5 h-5 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <p className="text-xl font-semibold tracking-wide">Dynamic Voices, Unforgettable Experience</p>
                  <svg className="w-5 h-5 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <p className="text-lg text-gray-500 max-w-3xl mx-auto leading-relaxed">
                  Meet the exceptional hosts who will guide you through an inspiring journey of ideas, connecting speakers and audience in a seamless flow of inspiration and discovery.
                </p>
              </motion.div>

              {/* MC Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 max-w-5xl mx-auto">
                {/* MC 1 - Rateel */}
                <motion.div
                  variants={itemVariants}
                  whileHover={{ y: -8, transition: { duration: 0.3 } }}
                  className="rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-red-900/10 border border-gray-100 cursor-pointer transition-all duration-300 group"
                  onClick={() => setSelectedSpeaker({
                    id: 201,
                    name: "Rateel Al-Shehri",
                    title: "Master of Ceremonies | Youngest MC at Age 13",
                    image: rateelImage,
                    isRevealed: true,
                    description: "Rateel Al-Shehri isn't just TEDxAmman's youngest Master of Ceremonies at 13, she's a movement. As a Saudi Gen-Alpha podcaster behind Rateel Alpha Talk, she launched her own platform at just 12, blending curiosity with creativity to spark bold, meaningful conversation.",
                    website: "https://www.instagram.com/rateel.alshehri/",
                    revealDate: new Date('2026-09-15T00:00:00')
                  })}
                >
                  <div className="relative aspect-[4/5] bg-gray-100 overflow-hidden">
                    <img
                      src={rateelImage}
                      alt="Rateel Al-Shehri"
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
                    {/* MC Badge */}
                    <div className="absolute top-4 left-4 bg-white/10 backdrop-blur-md border border-white/20 text-white px-4 py-1.5 rounded-full text-xs font-bold tracking-widest uppercase shadow-lg">
                      MC
                    </div>
                    {/* Role Badge */}
                    <div className="absolute top-4 right-4 bg-ted-red text-white px-4 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase shadow-[0_0_15px_rgba(230,43,30,0.6)] group-hover:shadow-[0_0_20px_rgba(230,43,30,0.9)] transition-shadow duration-300">
                      Age 13
                    </div>
                    {/* Name */}
                    <div className="absolute bottom-0 left-0 right-0 p-8 translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                      <div className="w-10 h-1 bg-ted-red mb-4 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 delay-100" />
                      <h3 className="text-3xl font-bold text-white drop-shadow-lg mb-2">{/*MC1*/}Rateel Al-Shehri</h3>
                      <p className="text-gray-200 text-sm font-medium tracking-wide drop-shadow-md">Youngest MC</p>
                    </div>
                  </div>
                </motion.div>

                {/* MC 2 - Abdullah */}
                <motion.div
                  variants={itemVariants}
                  whileHover={{ y: -8, transition: { duration: 0.3 } }}
                  className="rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-red-900/10 border border-gray-100 cursor-pointer transition-all duration-300 group"
                  onClick={() => setSelectedSpeaker({
                    id: 202,
                    name: "Abdullah ALBaghdadi",
                    title: "Award-Winning TV Presenter & Speaking-Voice Coach",
                    image: abdullahAlBaghdadiImage,
                    isRevealed: true,
                    description: "Abdullah ALBaghdadi is an award-winning TV presenter and a speaking-voice & presence coach who has worked with leaders, public figures, and speakers across the Arab world. Recipient of two international awards from the New York Film Festival and the Cannes Short Film Festival.",
                    website: "https://www.instagram.com/bgdabd/",
                    revealDate: new Date('2026-09-15T00:00:00')
                  })}
                >
                  <div className="relative aspect-[4/5] bg-gray-100 overflow-hidden">
                    <img
                      src={abdullahAlBaghdadiImage}
                      alt="Abdullah ALBaghdadi"
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300" />
                    {/* MC Badge */}
                    <div className="absolute top-4 left-4 bg-white/10 backdrop-blur-md border border-white/20 text-white px-4 py-1.5 rounded-full text-xs font-bold tracking-widest uppercase shadow-lg">
                      MC
                    </div>
                    {/* Role Badge */}
                    <div className="absolute top-4 right-4 bg-ted-red text-white px-4 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase shadow-[0_0_15px_rgba(230,43,30,0.6)] group-hover:shadow-[0_0_20px_rgba(230,43,30,0.9)] transition-shadow duration-300">
                      TV Presenter
                    </div>
                    {/* Name */}
                    <div className="absolute bottom-0 left-0 right-0 p-8 translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                      <div className="w-10 h-1 bg-ted-red mb-4 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 delay-100" />
                      <h3 className="text-3xl font-bold text-white drop-shadow-lg mb-2">{/*MC2*/}Abdullah ALBaghdadi</h3>
                      <p className="text-gray-200 text-sm font-medium tracking-wide drop-shadow-md">Award-Winning TV Presenter</p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.div>

          </div>
        </div>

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
