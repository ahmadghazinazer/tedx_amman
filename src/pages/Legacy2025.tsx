import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiUsers, FiGlobe, FiAward, FiStar, FiPlay } from 'react-icons/fi';
import { SEO } from '../components/SEO';
import SpeakerPopup from '../components/SpeakerPopup';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

// Images
import romanTheater from '../assets/RomanTheater.jpg?optimized';
import crowdImage from '../assets/crowd_1.jpg?optimized';
import nightVibesImage from '../assets/romanethaeteratnight.jpg?optimized';
import droneShot from '../../assets/drone_shot-cajc_mji.jpg?optimized';
import heroVenueImage from '../../assets/hero_venue-dau8ht3h.jpg?optimized';
import stageSpeakerImage from '../../assets/stage_speaker-cxovhv26.jpg?optimized';
import stageWideImage from '../../assets/stage_wide-empswlzj.jpg?optimized';
import violinShowImage from '../../assets/violin_show-cgyyvnyb.jpg?optimized';
import drone2Image from '../../assets/drone_2-inpnhon9.jpg?optimized';
import venueNight1Image from '../../assets/venue_night_1-c4htbeqd.jpg?optimized';
import venueNight2Image from '../../assets/venue_night_2-bjbwthko.jpg?optimized';
import stageLightImage from '../../assets/stage_light-chgc-ovh.jpg?optimized';
import crowd3Image from '../../assets/crowd_3-cnmexq04.jpg?optimized';
import audienceImage from '../../assets/audience-cq7cgpnr.jpg?optimized';
import outdoorImage from '../../assets/outdoor_1-qtqsivu-.jpg?optimized';
import stringsImage from '../assets/art_guitarist-cloraa-t.jpg?optimized';
import highlightVideo from '../assets/tedxamman_highlight.mp4';

// Speaker images for 2025 speakers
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

import { carouselSpeakers } from '../utils/speakersData';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15, delayChildren: 0.2 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: [0.4, 0, 0.2, 1] }
  }
};

// Speaker type
interface Speaker {
  id: number;
  name: string;
  title: string;
  image: string;
  isRevealed: boolean;
  description: string;
  website?: string;
  videoUrl?: string;
  revealDate: Date;
}

export default function Legacy2025() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const [selectedSpeaker, setSelectedSpeaker] = useState<Speaker | null>(null);

  const speakers = carouselSpeakers.filter(s => [1, 2, 4, 5, 6, 7].includes(s.id));

  const globalIdeaSearchSpeakers = [
    {
      id: 108, name: "Ahmad Aburob",
      title: "CEO at The Content Factory | YouTuber with 10M subscribers",
      image: ahmadAburobImage, isRevealed: true,
      description: "Ahmad Aburob is a Jordanian YouTuber, entrepreneur, and CEO of The Content Factory. With over 9 million subscribers, he has built one of the Arab world's largest infotainment channels.",
      website: "https://www.instagram.com/aburob/",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 101, name: "Nelly Attar",
      title: "Extreme Sports Athlete & Mountaineer",
      image: nellyAttarImage, isRevealed: true,
      description: "Nelly Attar is a Lebanese-Saudi mountaineer, sports entrepreneur, and former psychologist. First Arab to summit K2 and the first Lebanese to climb the world's five highest peaks.",
      website: "https://www.linkedin.com/in/nellyattar",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 102, name: "Reema Darras",
      title: "Emotional Intelligence & Leadership Expert",
      image: reemaDarrasImage, isRevealed: true,
      description: "Reema Darras is an Emotional Intelligence enthusiast, keynote speaker and leadership development expert who inspires people to lead boldly.",
      website: "https://reemadarras.com",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 107, name: "Salah Hamed",
      title: "CEO of Basha Media Productions",
      image: salahHamedImage, isRevealed: true,
      description: "Salah is a Jordanian tech enthusiast and content creator covering everything tech-related in Arabic.",
      website: "https://www.youtube.com/AndroidBasha",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 109, name: "Dina Halaseh",
      title: "Educational Psychologist & Brain Trainer",
      image: dinaHalasehImage, isRevealed: true,
      description: "Dina Halaseh is an educational psychologist and certified brain trainer helping children and adults unlock their learning potential.",
      website: "https://www.linkedin.com/in/dina-halaseh-26302a4a/",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 105, name: "Ibrahim Aburajab",
      title: "Entrepreneur | Technology Builder",
      image: ibrahimAburajabImage, isRevealed: true,
      description: "Ibrahim Aburajab is a dynamic technology leader and entrepreneur who has co-founded and scaled multiple startups across the MENA region.",
      website: "https://www.linkedin.com/in/ibrahimaburajab/",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 103, name: "Paris Norriss",
      title: "TV Host & Adventurer",
      image: parisNorrissImage, isRevealed: true,
      description: "Paris Norriss redefines the limits of human potential through extraordinary feats of exploration and endurance.",
      website: "https://www.parisnorriss.com",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 106, name: "Tala Al Kurd",
      title: "Psychotherapist & Mental Health Advocate",
      image: talaAlKurdImage, isRevealed: true,
      description: "Tala Al Kurd has over 20 years of experience in the mental health field. She teaches IBDP Psychology and is Head of Psychological Services at the Mental Health Hub.",
      website: "https://www.linkedin.com/in/tala-al-kurd-68362437",
      revealDate: new Date('2025-09-30T00:00:00')
    },
  ];

  // Moment slideshow data
  const momentImageSets: string[][] = [
    [romanTheater, droneShot, drone2Image, heroVenueImage],
    [violinShowImage, stageSpeakerImage, stageLightImage, stringsImage],
    [crowdImage, crowd3Image, audienceImage, outdoorImage],
    [nightVibesImage, stageWideImage, venueNight1Image, venueNight2Image],
  ];

  const [momentSlides, setMomentSlides] = useState([0, 0, 0, 0]);

  useEffect(() => {
    const intervalIds: ReturnType<typeof setInterval>[] = [];
    const timeoutIds: ReturnType<typeof setTimeout>[] = [];

    momentImageSets.forEach((set, cellIndex) => {
      const timeoutId = setTimeout(() => {
        const intervalId = setInterval(() => {
          setMomentSlides(prev => {
            const next = [...prev];
            next[cellIndex] = (next[cellIndex] + 1) % set.length;
            return next;
          });
        }, 4000 + cellIndex * 500);
        intervalIds.push(intervalId);
      }, cellIndex * 1200);
      timeoutIds.push(timeoutId);
    });

    return () => {
      intervalIds.forEach(id => clearInterval(id));
      timeoutIds.forEach(id => clearTimeout(id));
    };
  }, []);

  const momentLabels = [
    { title: 'The Roman Theatre', subtitle: 'History lit by ideas.' },
    { title: 'Live Arts', subtitle: 'Mesmerizing performances.' },
    { title: 'The Crowd', subtitle: 'Every moment counts.' },
    { title: 'Night Vibes', subtitle: 'Under the stars.' },
  ];

  return (
    <>
      <SEO
        title="TEDxAmman 2025 Legacy | The Power of Why?"
        description="Relive TEDxAmman 2025: The Power of Why? 4,000+ attendees, world-class speakers, live performances, and the TED Global Idea Search at the Roman Theatre."
      />
      <div className="bg-[#030303] min-h-screen font-sans text-white pb-24 overflow-x-hidden">

        {/* ═══════════════════════════════════════════════════════════════
            HERO: The Power of Why?
        ═══════════════════════════════════════════════════════════════ */}
        <section className="relative min-h-[80vh] flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 z-0">
            <img src={stageWideImage} alt="TEDxAmman 2025 Stage" className="w-full h-full object-cover opacity-35" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#030303]/50 via-[#030303]/70 to-[#030303]" />
          </div>

          <div className="relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center mt-20">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full bg-white/5 backdrop-blur-md border border-white/10 text-gray-300 text-sm font-medium tracking-wide mb-8"
            >
              <FiAward className="w-4 h-4 text-ted-red" />
              2025 Edition: Legacy
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="text-5xl md:text-7xl lg:text-8xl font-bold mb-4 tracking-tight"
            >
              The Power of{' '}
              <span className="text-ted-red relative inline-block">
                Why
                <span className="absolute left-0 -bottom-2 w-full h-[4px] bg-ted-red shadow-[0_0_15px_rgba(230,43,30,0.8)]" />
              </span>
              <span className="text-ted-red">?</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3, duration: 1 }}
              className="text-lg md:text-xl text-gray-400 font-light max-w-2xl leading-relaxed mb-10"
            >
              TEDxAmman 2025 asked a powerful question: Why? More than 4,000 people gathered at Amman's most iconic landmarks to explore ideas that connect curiosity with action.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.6 }}
              className="flex flex-wrap items-center justify-center gap-4 mb-8"
            >
              {[
                { icon: FiUsers, label: '4,000+ Attendees' },
                { icon: FiGlobe, label: 'TED Global Idea Search' },
                { icon: FiStar, label: 'Largest TEDx in MENA' },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-2 bg-white/5 backdrop-blur-sm px-5 py-2.5 rounded-full border border-white/10 text-sm text-gray-300">
                  <item.icon className="text-ted-red w-4 h-4" />
                  <span>{item.label}</span>
                </div>
              ))}
            </motion.div>
          </div>

          <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-[#030303] to-transparent z-10 pointer-events-none" />
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            KEY STATS
        ═══════════════════════════════════════════════════════════════ */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-20 px-6"
        >
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[
                { value: '4,000+', label: 'Attendees' },
                { value: '3', label: 'Venues' },
                { value: '15+', label: 'Speakers' },
                { value: '1', label: 'Global Idea Search' },
              ].map((stat) => (
                <motion.div
                  key={stat.label}
                  variants={itemVariants}
                  className="text-center p-6 rounded-2xl bg-white/[0.03] border border-white/[0.07]"
                >
                  <div className="text-3xl md:text-4xl font-black text-ted-red mb-2">{stat.value}</div>
                  <div className="text-sm text-gray-500 font-medium">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* ═══════════════════════════════════════════════════════════════
            VENUES USED
        ═══════════════════════════════════════════════════════════════ */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-20 px-6"
        >
          <div className="max-w-6xl mx-auto">
            <motion.div variants={itemVariants} className="text-center mb-14">
              <span className="text-ted-red text-xs font-bold tracking-[0.3em] uppercase mb-4 block">Three Iconic Locations</span>
              <h2 className="text-4xl md:text-5xl font-bold">The <span className="text-ted-red">Stage</span></h2>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { name: 'Roman Theatre', desc: 'The main TEDx stage: 2,000 years of history, one night of ideas.', image: romanTheater },
                { name: 'Odeon Theatre', desc: 'Hospitality, conversations, and intimate exchanges.', image: venueNight2Image },
                { name: 'Hashemite Square', desc: 'Public activation, experiences, and the heartbeat of the crowd.', image: droneShot },
              ].map((venue) => (
                <motion.div
                  key={venue.name}
                  variants={itemVariants}
                  className="relative h-[300px] rounded-2xl overflow-hidden group"
                >
                  <img src={venue.image} alt={venue.name} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-6 z-10">
                    <h3 className="text-xl font-bold mb-1">{venue.name}</h3>
                    <p className="text-gray-400 text-sm">{venue.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* ═══════════════════════════════════════════════════════════════
            HIGHLIGHT VIDEO
        ═══════════════════════════════════════════════════════════════ */}
        <section className="py-20 md:py-24 bg-[#0a0a0a] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,43,30,0.08),transparent_70%)] pointer-events-none" />
          <div className="max-w-6xl mx-auto px-4 relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-10 md:mb-14"
            >
              <h2 className="text-3xl md:text-5xl font-extrabold text-white mb-4">
                Experience the <span className="text-ted-red">Highlight</span>
              </h2>
              <p className="text-gray-400 text-lg max-w-2xl mx-auto font-light">
                Relive the most breathtaking moments and powerful ideas from TEDxAmman 2025.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="relative rounded-2xl md:rounded-[2rem] overflow-hidden shadow-[0_0_50px_rgba(230,43,30,0.15)] border border-white/10 mx-auto max-w-5xl group"
            >
              <video
                src={highlightVideo}
                className="w-full h-auto aspect-video object-cover bg-black"
                controls
                playsInline
                preload="metadata"
              />
            </motion.div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            GLOBAL IDEA SEARCH
        ═══════════════════════════════════════════════════════════════ */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-20 md:py-28 px-6"
        >
          <div className="max-w-6xl mx-auto">
            <motion.div variants={itemVariants} className="text-center mb-16">
              <span className="text-ted-red text-xs font-bold tracking-[0.3em] uppercase mb-4 block">Global Voices, Local Impact</span>
              <h2 className="text-4xl md:text-5xl font-bold mb-6">
                TEDx Global Idea <span className="text-ted-red">Search</span>
              </h2>
              <p className="text-lg text-gray-400 max-w-3xl mx-auto leading-relaxed font-light">
                TED was on a mission to find the best ideas and speakers from across the globe. In partnership with nine incredible TEDx communities, TED held Global Idea Searches on six continents in 2025.
              </p>
            </motion.div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-12">
              {globalIdeaSearchSpeakers.map((speaker) => (
                <motion.div
                  key={speaker.id}
                  variants={itemVariants}
                  whileHover={{ y: -5, transition: { duration: 0.3 } }}
                  className="rounded-2xl overflow-hidden bg-white/[0.03] border border-white/[0.07] cursor-pointer group hover:border-ted-red/20 transition-all duration-500"
                  onClick={() => setSelectedSpeaker(speaker as any)}
                >
                  <div className="relative aspect-square overflow-hidden">
                    <img src={speaker.image} alt={speaker.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <div className="absolute top-3 right-3 bg-ted-red text-white px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase">
                      Global
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="text-sm font-bold text-white mb-1 line-clamp-1">{speaker.name}</h3>
                    <p className="text-gray-500 text-xs line-clamp-1">{speaker.title}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Watch button */}
            <div className="text-center">
              <a
                href="https://www.youtube.com/watch?v=zj1gx0yrz8o"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 px-8 py-3.5 bg-ted-red hover:bg-red-700 text-white rounded-full font-semibold transition-all duration-300 shadow-[0_10px_30px_rgba(230,43,30,0.3)]"
              >
                <FiPlay className="w-5 h-5" />
                Watch the Global Idea Search Moment
              </a>
            </div>
          </div>
        </motion.section>

        {/* ═══════════════════════════════════════════════════════════════
            FEATURED SPEAKERS (2025)
        ═══════════════════════════════════════════════════════════════ */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-20 md:py-28 px-6 bg-[#0a0a0a]"
        >
          <div className="max-w-6xl mx-auto">
            <motion.div variants={itemVariants} className="text-center mb-14">
              <span className="text-ted-red text-xs font-bold tracking-[0.3em] uppercase mb-4 block">2025 Speakers</span>
              <h2 className="text-4xl md:text-5xl font-bold mb-4">
                Featured <span className="text-ted-red">Voices</span>
              </h2>
              <p className="text-lg text-gray-400 max-w-2xl mx-auto font-light">
                The visionaries, innovators, and storytellers who lit the TEDxAmman 2025 stage.
              </p>
            </motion.div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
              {speakers.map((speaker) => (
                <motion.div
                  key={speaker.id}
                  variants={itemVariants}
                  whileHover={{ y: -5, transition: { duration: 0.3 } }}
                  className="rounded-2xl overflow-hidden bg-white/[0.03] border border-white/[0.07] cursor-pointer group hover:border-ted-red/20 transition-all duration-500"
                  onClick={() => speaker.isRevealed ? setSelectedSpeaker(speaker) : null}
                >
                  <div className="relative aspect-square overflow-hidden">
                    <img src={speaker.image} alt={speaker.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                  <div className="p-5">
                    <h3 className="text-base font-bold text-white mb-1">{speaker.name}</h3>
                    <p className="text-gray-500 text-sm line-clamp-2">{speaker.title}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* ═══════════════════════════════════════════════════════════════
            MASTERS OF CEREMONY
        ═══════════════════════════════════════════════════════════════ */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-20 px-6"
        >
          <div className="max-w-4xl mx-auto">
            <motion.div variants={itemVariants} className="text-center mb-14">
              <span className="text-ted-red text-xs font-bold tracking-[0.3em] uppercase mb-4 block">The Hosts</span>
              <h2 className="text-4xl md:text-5xl font-bold mb-4">
                Masters of <span className="text-ted-red">Ceremony</span>
              </h2>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Rateel */}
              <motion.div
                variants={itemVariants}
                className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-8 flex flex-col items-center text-center"
              >
                <div className="relative mb-6">
                  <div className="w-32 h-32 rounded-full overflow-hidden border-2 border-white/10">
                    <img src={rateelImage} alt="Rateel Al-Shehri" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-ted-red text-white px-4 py-1 rounded-full text-xs font-bold tracking-wider whitespace-nowrap">
                    Age 13
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-1">Rateel Al-Shehri</h3>
                <p className="text-ted-red text-xs font-bold uppercase tracking-widest mb-3">Youngest MC</p>
                <p className="text-gray-400 text-sm font-light leading-relaxed">
                  A 13-year-old podcaster and Gen-Alpha voice. Founder of Rateel Alpha Talk, blending curiosity with creativity.
                </p>
              </motion.div>

              {/* Abdullah */}
              <motion.div
                variants={itemVariants}
                className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-8 flex flex-col items-center text-center"
              >
                <div className="relative mb-6">
                  <div className="w-32 h-32 rounded-full overflow-hidden border-2 border-white/10">
                    <img src={abdullahAlBaghdadiImage} alt="Abdullah ALBaghdadi" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-white/10 text-white px-4 py-1 rounded-full text-xs font-bold tracking-wider whitespace-nowrap">
                    Award Winner
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-1">Abdullah ALBaghdadi</h3>
                <p className="text-ted-red text-xs font-bold uppercase tracking-widest mb-3">TV Presenter & Coach</p>
                <p className="text-gray-400 text-sm font-light leading-relaxed">
                  Award-winning presenter and speaking coach. Known for the "Telepromptor Challenge" and coaching TEDx speakers.
                </p>
              </motion.div>
            </div>
          </div>
        </motion.section>

        {/* ═══════════════════════════════════════════════════════════════
            MOMENTS GALLERY
        ═══════════════════════════════════════════════════════════════ */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-24 md:py-32 px-6 bg-[#0a0a0a]"
        >
          <div className="max-w-6xl mx-auto">
            <motion.div variants={itemVariants} className="text-center mb-14">
              <h2 className="text-4xl md:text-5xl font-bold mb-4">
                Moments from <span className="text-ted-red">2025</span>
              </h2>
              <p className="text-gray-500 text-lg font-light">A glimpse into the magic.</p>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
              {/* Left large */}
              <motion.div
                variants={itemVariants}
                className="lg:col-span-5 relative h-[300px] lg:h-auto rounded-2xl overflow-hidden group cursor-pointer"
              >
                {momentImageSets[0].map((img, idx) => (
                  <img key={idx} src={img} alt={momentLabels[0].title}
                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[0] === idx ? 'opacity-100' : 'opacity-0'}`}
                  />
                ))}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-end p-6 md:p-8 z-10">
                  <h3 className="text-2xl font-bold mb-1">{momentLabels[0].title}</h3>
                  <p className="text-gray-300 text-sm">{momentLabels[0].subtitle}</p>
                </div>
              </motion.div>

              {/* Right */}
              <div className="lg:col-span-7 flex flex-col gap-4 sm:gap-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  {[1, 2].map((cellIndex) => (
                    <motion.div
                      key={cellIndex}
                      variants={itemVariants}
                      className="relative h-[250px] lg:h-[280px] rounded-2xl overflow-hidden group cursor-pointer"
                    >
                      {momentImageSets[cellIndex].map((img, idx) => (
                        <img key={idx} src={img} alt={momentLabels[cellIndex].title}
                          className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[cellIndex] === idx ? 'opacity-100' : 'opacity-0'}`}
                        />
                      ))}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-6 z-10">
                        <h3 className="text-xl font-bold mb-1">{momentLabels[cellIndex].title}</h3>
                        <p className="text-gray-300 text-sm">{momentLabels[cellIndex].subtitle}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>

                <motion.div
                  variants={itemVariants}
                  className="relative h-[250px] lg:h-[240px] rounded-2xl overflow-hidden group cursor-pointer"
                >
                  {momentImageSets[3].map((img, idx) => (
                    <img key={idx} src={img} alt={momentLabels[3].title}
                      className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[3] === idx ? 'opacity-100' : 'opacity-0'}`}
                    />
                  ))}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-6 z-10">
                    <h3 className="text-xl font-bold mb-1">{momentLabels[3].title}</h3>
                    <p className="text-gray-300 text-sm">{momentLabels[3].subtitle}</p>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* ═══════════════════════════════════════════════════════════════
            FORWARD CTA
        ═══════════════════════════════════════════════════════════════ */}
        <section className="py-20 px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              The Story <span className="text-ted-red">Continues</span>
            </h2>
            <p className="text-gray-400 text-lg mb-10 max-w-2xl mx-auto font-light">
              From the 2025 theme, "The Power of Why?", to the next chapter. TEDxAmman {conferenceYear} is building on this momentum.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/theme"
                className="px-8 py-3.5 bg-ted-red hover:bg-red-700 text-white rounded-full font-semibold transition-all duration-300 shadow-[0_10px_30px_rgba(230,43,30,0.3)]"
              >
                Explore the {conferenceYear} Theme
              </Link>
              <Link
                to="/"
                className="px-8 py-3.5 bg-white/5 backdrop-blur-sm text-white rounded-full font-semibold border border-white/15 hover:bg-white/10 transition-all duration-300"
              >
                Back to Home
              </Link>
            </div>
          </motion.div>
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
}
