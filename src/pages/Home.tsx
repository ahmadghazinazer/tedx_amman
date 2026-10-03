import { motion, useMotionValue, useTransform, useScroll } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ParticleBackground from '../components/ParticleBackground';
import romanTheater from '../assets/RomanTheater.jpg?optimized';
import stringsImage from '../assets/art_guitarist-cloraa-t.jpg?optimized';
import crowdImage from '../assets/crowd_1.jpg?optimized';
import nightVibesImage from '../assets/romanethaeteratnight.jpg?optimized';
// Additional Event Images for Marquee
import audienceImage from '../../assets/audience-cq7cgpnr.jpg?optimized';
import stageSpeakerImage from '../../assets/stage_speaker-cxovhv26.jpg?optimized';
import stageWideImage from '../../assets/stage_wide-empswlzj.jpg?optimized';
import violinShowImage from '../../assets/violin_show-cgyyvnyb.jpg?optimized';
import droneShot from '../../assets/drone_shot-cajc_mji.jpg?optimized';
import drone2Image from '../../assets/drone_2-inpnhon9.jpg?optimized';
import heroVenueImage from '../../assets/hero_venue-dau8ht3h.jpg?optimized';
import venueNight1Image from '../../assets/venue_night_1-c4htbeqd.jpg?optimized';
import venueNight2Image from '../../assets/venue_night_2-bjbwthko.jpg?optimized';
import stageLightImage from '../../assets/stage_light-chgc-ovh.jpg?optimized';
import crowd3Image from '../../assets/crowd_3-cnmexq04.jpg?optimized';
import outdoorImage from '../../assets/outdoor_1-qtqsivu-.jpg?optimized';
import SpeakerPopup from '../components/SpeakerPopup';

import CommunitySection from '../components/home/CommunitySection';
import MilestonesSection from '../components/home/MilestonesSection';
import HistoricCollaborationSection from '../components/home/HistoricCollaborationSection';
import WhatToExpectSection from '../components/home/WhatToExpectSection';
import SchedulePreviewSection from '../components/home/SchedulePreviewSection';
import NewsletterSignup from '../components/home/NewsletterSignup';
import { carouselSpeakers } from '../utils/speakersData';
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
import highlightVideo from '../assets/tedxamman_highlight.mp4';
import highlightVideoMobile from '../assets/tedxamman_highlight_mobile.mp4';

import { SEO } from '../components/SEO';
import { EventSchema } from '../components/EventSchema';
import { formatConferenceDate, getActivePillars, getConferenceYear, is2027Edition, isPublishedSetting, isThemeAnnounced, useSiteSettings } from '../context/SiteSettingsContext';

// Add these interfaces
interface Speaker {
  id: number;
  name: string;
  title: string;
  image: string;
  isRevealed: boolean;
  description: string;
  website?: string;
  revealDate: Date;
  daysOffset?: number;
  isSeparator?: boolean;
}

const toEmbeddableVideoUrl = (value: string): string => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let videoId = '';

    if (host === 'youtu.be') videoId = url.pathname.slice(1).split('/')[0];
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      videoId = url.searchParams.get('v') || (url.pathname.startsWith('/embed/') ? url.pathname.split('/')[2] : '');
    }

    if (/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube-nocookie.com/embed/${videoId}`;
    }

    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
};



const MOMENT_IMAGE_SETS: string[][] = [
  [romanTheater, droneShot, drone2Image, heroVenueImage],
  [violinShowImage, stageSpeakerImage, stageLightImage, stringsImage],
  [crowdImage, crowd3Image, audienceImage, outdoorImage],
  [nightVibesImage, stageWideImage, venueNight1Image, venueNight2Image],
];

const useInView = (threshold = 0.2) => {
  const [isInView, setIsInView] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), { threshold });
    observer.observe(node);
    return () => observer.unobserve(node);
  }, [threshold]);

  return [ref, isInView] as const;
};

// Add interface for CarouselDots props
interface CarouselDotsProps {
  active: number;
  onDotClick: (index: number) => void;
}

// Update the CarouselDots component
const CarouselDots: React.FC<CarouselDotsProps> = ({ active, onDotClick }) => {
  return (
    <div className="flex justify-center space-x-2 mt-8">
      {[0, 1, 2].map((index) => (
        <button
          key={index}
          onClick={() => onDotClick(index)}
          className={`w-3 h-3 rounded-full transition-all duration-300 ${active === index
            ? 'bg-ted-red w-6'
            : 'bg-gray-300 hover:bg-gray-400'
            }`}
          aria-label={`Go to slide group ${index + 1}`}
        />
      ))}
    </div>
  );
};

const Home = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings);
  const isVenuePublished = isPublishedSetting(settings.venueName);
  const isRomanTheatre = isVenuePublished && /roman\s+theat(?:re|er)/i.test(settings.venueName);
  const venueLabel = isVenuePublished ? settings.venueName : 'a venue to be announced in Amman';
  // Edition-awareness helpers
  const is2027 = is2027Edition(settings);
  const themeRevealed = isThemeAnnounced(settings);
  const activePillars = getActivePillars(settings);
  // Countdown is controlled centrally from the admin panel.
  const [countdown2026, setCountdown2026] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    if (settings.dateSurpriseMode) return;
    const target = new Date(settings.conferenceDate);
    const tick = () => {
      if (document.hidden) return;
      const now = new Date();
      const diff = Math.max(target.getTime() - now.getTime(), 0);
      setCountdown2026({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [settings.conferenceDate, settings.dateSurpriseMode]);

  const [activeSlide, setActiveSlide] = useState(0);
  const location = useLocation();

  // Mouse Parallax for Hero
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const titleX = useTransform(mouseX, [-0.5, 0.5], [-20, 20]);
  const titleY = useTransform(mouseY, [-0.5, 0.5], [-20, 20]);

  // Scroll-based parallax for the ghost 2027 year
  const { scrollY } = useScroll();
  const year2027Y = useTransform(scrollY, [0, 800], [0, -160]);

  // 3D magnetic tilt for the date card
  const cardX = useMotionValue(0);
  const cardY = useMotionValue(0);
  const cardRotateX = useTransform(cardY, [-0.5, 0.5], [5, -5]);
  const cardRotateY = useTransform(cardX, [-0.5, 0.5], [-5, 5]);

  const handleHeroMouseMove = (e: React.MouseEvent) => {
    const { clientX, clientY } = e;
    const { innerWidth, innerHeight } = window;
    const x = clientX / innerWidth - 0.5;
    const y = clientY / innerHeight - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    cardX.set((e.clientX - rect.left) / rect.width - 0.5);
    cardY.set((e.clientY - rect.top) / rect.height - 0.5);
  };
  const handleCardMouseLeave = () => { cardX.set(0); cardY.set(0); };

  // Moments slideshow indices
  const [momentSlides, setMomentSlides] = useState([0, 0, 0, 0]);

  useEffect(() => {
    const intervalIds: ReturnType<typeof setInterval>[] = [];
    const timeoutIds: ReturnType<typeof setTimeout>[] = [];

    MOMENT_IMAGE_SETS.forEach((set, cellIndex) => {
      const timeoutId = setTimeout(() => {
        const intervalId = setInterval(() => {
          if (document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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

  // Old event date reference removed (was 2025-05-17)
  // The active 2026 countdown is in the countdown2026 state above

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
        delayChildren: 0.3,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: [0.4, 0, 0.2, 1],
      },
    },
  };

  const [speakersRef, speakersInView] = useInView();
  const [locationRef, locationInView] = useInView();

  // Inside the Home component, add state for popup
  const [selectedSpeaker, setSelectedSpeaker] = useState<Speaker | null>(null);

  // No need to process speakers anymore since dates are fixed in speakersData.ts
  const speakers = carouselSpeakers.filter(s => [1, 2, 4, 5, 6, 7].includes(s.id));

  // Global Idea Search Speakers data - Reordered as requested
  const globalIdeaSearchSpeakers = [
    {
      id: 108,
      name: "Ahmad Aburob",
      title: "CEO at The Content Factory | YouTuber with 10M subscribers",
      image: ahmadAburobImage,
      isRevealed: true,
      videoUrl: "https://youtu.be/pfM-Z64F5SE?si=t47b5Q1w4efza3Z1",
      description: "Ahmad Aburob is a Jordanian YouTuber, entrepreneur, and CEO of The Content Factory (TCF). With over 9 million subscribers, he has built one of the Arab world's largest infotainment channels, mixing humor, storytelling, and science into cinematic content. Beyond YouTube, he leads TCF, a creative agency helping brands grow through powerful content marketing. Recognized as Middle Eastern Social Media Star at the 2022 People's Choice Awards, Aburob continues to push the limits of Arabic digital content.",
      website: "https://www.instagram.com/aburob/",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 101,
      name: "Nelly Attar",
      title: "Extreme Sports Athlete",
      image: nellyAttarImage,
      isRevealed: true,
      videoUrl: "https://youtu.be/hp0R6zGPXEI?si=N1txS3a9i_v-vgMQ",
      description: "Nelly Attar is a Lebanese-Saudi mountaineer, sports entrepreneur, and former psychologist who has become one of the Arab world's leading voices in sports and women's empowerment. She is the founder of MOVE, Saudi Arabia's first dance studio, and has led a groundbreaking career in mountaineering-climbing over 40 major peaks, including Mount Everest, and becoming the first Arab to summit K2 and the first Lebanese to climb the world's five highest peaks. Recognized with global honors such as the Laureus Sporting Moment Award and a Guinness World Record, Nelly continues to inspire through her expeditions, public speaking, and initiatives that demonstrate how movement and adventure can transform lives and communities.",
      website: "https://www.linkedin.com/in/nellyattar",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 102,
      name: "Reema Darras",
      title: "Emotional Intelligence & Leadership Expert",
      image: reemaDarrasImage,
      isRevealed: true,
      videoUrl: "https://youtu.be/1xPWsKUm1L8?si=9i5yKMQrhYHY4dum",
      description: "Reema Darras is an Emotional Intelligence enthusiast and keynote speaker and leadership development expert who inspires people to lead boldly by creating environments where they feel seen, heard, and empowered. With over a decade of experience partnering with leaders in the technology sector leading multi-cultural teams, she specializes in human-centered AI transformation, helping teams navigate complexity while fostering trust, connection, and resilience. A passionate advocate for realizing self-identity and enhancing personal well-being, Reema guides individuals to turn inner growth into meaningful community engagement and impact. Reema is a certified Emotional and Social Intelligence Coach (ISEI), PMP®, ORSC-trained Team Systems Coach, and licensed Arbinger Institute facilitator. She is known for her storytelling and thought-provoking delivery that sparks reflection, connection, and a shared sense of purpose.",
      website: "https://reemadarras.com",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 107,
      name: "Salah Hamed",
      title: "CEO of Basha Media Productions",
      image: salahHamedImage,
      isRevealed: true,
      videoUrl: "https://youtu.be/S246dhbvPaA?si=YbTQD0mU9ID5jN2m",
      description: "Salah is a Jordanian tech enthusiast who spent 7 years of his professional career restructuring marketing strategies for brands all over the middle east. In 2014, Salah decided to pursue his real passion in creating quality Arabic content, utilizing his marketing background and love for technology to build a YouTube channel covering everything tech-related and traveling the world to cover the latest trends in smartphones, smart home, EVs and computer hardware which turned into his full-time job later in 2017 and he never looked back ever since.",
      website: "https://www.youtube.com/AndroidBasha",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 109,
      name: "Dina Halaseh",
      title: "Educational Psychologist & Brain Trainer",
      image: dinaHalasehImage,
      isRevealed: true,
      videoUrl: "https://youtu.be/GfzHjubCN7s?si=ADy6J7cvRhJVu-n-",
      description: "Dina Halaseh is an educational psychologist and certified brain trainer who has spent more than a decade helping children and adults unlock their learning potential. As the founder of a brain training center in Jordan and a consultant for similar centers in Saudi Arabia, she has worked with students once dismissed as 'slow' or 'behind,' only to see them thrive once their core cognitive skills, attention, memory, reasoning, and processing speed were developed.",
      website: "https://www.linkedin.com/in/dina-halaseh-26302a4a/",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 105,
      name: "Ibrahim Aburajab",
      title: "Entrepreneur | Technology Builder",
      image: ibrahimAburajabImage,
      isRevealed: true,
      videoUrl: "https://youtu.be/kRVUoFqPUKU?si=6RJ55g6FQU8AGbKp",
      description: "Ibrahim Aburajab is a dynamic technology leader and entrepreneur who has co-founded and scaled multiple startups across the MENA region, delivering high-impact platforms in cloud, AI/ML, and digital transformation. As VP of Engineering at Thriftplan, he drives engineering strategy, platform growth, and technology governance helping employees achieving their dreams. Previously, he co-founded ViaVii and served as its CTO, leading digital transformation, expanding tourism products to users around the globe, and empowering hundreds of local hosts through tech-enabled initiatives. As a startups co-founder, Ibrahim has built products that reached global scale, guided high-performing teams, and mentored the next generation of founders and engineers. Recognized for his blend of expertise, innovation, and approachability, he transforms bold ideas into high-impact, high-growth realities, also passionate about community-building and fostering local tech ecosystems that turn ideas into impact.",
      website: "https://www.linkedin.com/in/ibrahimaburajab/",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 103,
      name: "Paris Norriss",
      title: "TV Host",
      image: parisNorrissImage,
      isRevealed: true,
      videoUrl: "https://youtu.be/wdF9Nvov4VU?si=EjRhXoQQ2NNMWJqI",
      description: "Paris Norriss redefines the limits of human potential through extraordinary feats of exploration and endurance. As creator of 'The Grit Code,' he transforms high-stakes adventure experiences into powerful lessons for organizations seeking to thrive under pressure. In 2025, Paris shattered records by completing seven marathons across seven continents in just 5 days and 21 hours-having only run one marathon previously. This followed his 2023 achievement of rowing 4,800 kilometres across the Pacific Ocean, raising £150,000 for marine conservation. Currently filming 'Guy in the Sky,' Paris captures ancient civilizations from breathtaking perspectives few have witnessed-diving to lost shipwrecks, excavating beneath Jerusalem, and paragliding over remote citadels. His productions reach 22 million viewers in 123 countries through Amazon Prime, Apple TV, and major international airlines. Paris's signature keynote distils lessons from his extreme adventures into actionable strategies for developing unshakable resilience. Organizations worldwide implement his systematic approach to building teams that excel when facing their greatest challenges. Founder of Blazing Sand Studios, Paris is a trusted ambassador for premium adventure brands including Land Rover, TAG Heuer, and Oakley. His expertise is regularly featured through his weekly Dubai Eye radio segment and monthly business column in The National newspaper.",
      website: "https://www.parisnorriss.com",
      revealDate: new Date('2025-09-30T00:00:00')
    },
    {
      id: 106,
      name: "Tala Al Kurd",
      title: "Psychotherapist, Mental Health advocate, IBDP Psychology Teacher",
      image: talaAlKurdImage,
      isRevealed: true,
      videoUrl: "https://www.youtube.com/watch?v=H0VRzyFQgY8",
      description: "Tala Al Kurd holds an MA in Psychotherapy and Counselling and a Postgraduate Diploma in Education. She has over 20 years of experience in the mental health field, working with local and international NGOs as well as in private practice. For the past 13 years, she has taught IBDP Psychology and for 8 years has served as Extended Essay Coordinator. Tala also recently completed a Certificate in Sport Psychology for Athletes' Development further strengthening her expertise in athlete wellbeing and performance. She is Head and Partner of the Psychological Services Department at the Mental Health Hub and was recently appointed to the Scientific Committee at the Olympic Preparation Center in Jordan. Expanding her commitment to awareness, Tala created the bilingual (Arabic/English) podcast 'Let's Talk', with 8 episodes recorded so far. Outside of her professional work, she enjoys art as a medium of healing, photography, reading, travelling, and exploring real-life stories through books and film.",
      website: "https://www.linkedin.com/in/tala-al-kurd-68362437",
      revealDate: new Date('2025-09-30T00:00:00')
    }
  ];


  // const location = useLocation(); // Already declared above

  useEffect(() => {
    // Check if we should scroll to contact form
    if (location.state?.scrollToContact) {
      const contactForm = document.querySelector('form[name="contact"]');
      if (contactForm) {
        contactForm.scrollIntoView({ behavior: 'smooth' });
        // Clear the state
        window.history.replaceState({}, document.title);
      }
    }
  }, [location]);

  // Add these states to track active slides for the two carousels
  // const [activeSlide, setActiveSlide] = useState(0); // Already declared above
  const [activeGlobalSlide, setActiveGlobalSlide] = useState(0);

  // Update the handleScroll function to handle two carousels
  const handleScroll = (e: React.UIEvent<HTMLDivElement>, type: 'featured' | 'global') => {
    const container = e.currentTarget;
    const slideWidth = 300 + 32; // card width + gap
    const scrollPosition = container.scrollLeft;
    const maxScroll = container.scrollWidth - container.clientWidth;

    const itemsCount = type === 'featured' ? speakers.length : globalIdeaSearchSpeakers.length;

    // If we're near the end, activate the last dot
    if (maxScroll > 0 && maxScroll - scrollPosition < slideWidth / 2) {
      if (type === 'featured') setActiveSlide(2);
      else setActiveGlobalSlide(2);
      return;
    }

    // Calculate which third of the content is visible
    const totalWidth = slideWidth * Math.max(1, (itemsCount - 1));
    const progress = scrollPosition / totalWidth;
    const newActive = Math.min(Math.floor(progress * 3), 2);

    if (type === 'featured') setActiveSlide(newActive);
    else setActiveGlobalSlide(newActive);
  };

  // Update the handleDotClick function
  const handleDotClick = (index: number, type: 'featured' | 'global') => {
    const containerId = type === 'featured' ? 'speakers-container' : 'global-speakers-container';
    const container = document.getElementById(containerId);
    if (container) {
      const slideWidth = 300 + 32; // card width + gap
      const itemsCount = type === 'featured' ? speakers.length : globalIdeaSearchSpeakers.length;
      const speakersPerSection = Math.ceil(itemsCount / 3);
      const targetScroll = index * (slideWidth * speakersPerSection);

      container.scrollTo({
        left: targetScroll,
        behavior: 'smooth'
      });
      if (type === 'featured') setActiveSlide(index);
      else setActiveGlobalSlide(index);
    }
  };

  return (
    <>
      <SEO
        title={is2027 && themeRevealed
          ? `TEDxAmman ${conferenceYear} | ${settings.themeName}`
          : `TEDxAmman ${conferenceYear} Conference`}
        description={is2027 && themeRevealed
          ? `TEDxAmman ${conferenceYear}: ${settings.themeName}. ${settings.themeTagline} ${conferenceDateLabel} in ${venueLabel}.`
          : `TEDxAmman ${conferenceYear} takes place on ${conferenceDateLabel} at ${venueLabel}. The conference theme will be announced soon.`}
        path="/"
      />
      <EventSchema />
      <div>
        {settings.livestreamEnabled && settings.livestreamUrl ? (
          <section className="relative w-full h-[100dvh] bg-black pt-16 flex flex-col">
            <div className="absolute inset-0 z-0">
              <iframe
                  loading="lazy"
                src={toEmbeddableVideoUrl(settings.livestreamUrl)}
                title="TEDxAmman live stream"
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            {/* Live indicator overlay */}
            <div className="absolute top-24 left-6 z-10 flex items-center gap-2 px-4 py-1.5 bg-red-600/90 text-white rounded-full backdrop-blur-md text-sm font-bold tracking-widest uppercase shadow-lg shadow-red-900/50">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              Live Now
            </div>
          </section>
        ) : (
          <>
        {/* ═══════════════════════════════════════════════════════════════════
            TEDxAmman 2026 - CINEMATIC ANNOUNCEMENT
            ═══════════════════════════════════════════════════════════════════ */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#030303] pt-16">
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 20%, rgba(230,43,30,0.09), transparent 65%)' }} />

          {/* === DECORATIVE HORIZONTAL LINES === */}
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-[22%] left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/[0.06] to-transparent origin-center z-10"
          />
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.5, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-[22%] left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/10 to-transparent origin-center z-10"
          />

          {/* === MAIN CONTENT === */}
          <div className="relative z-20 w-full max-w-5xl mx-auto px-6 flex flex-col items-center text-center">
            {/* Live badge */}
            <motion.div
              initial={false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.3, duration: 0.8, ease: "easeOut" }}
              className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-ted-red/[0.08] border border-ted-red/20 backdrop-blur-md mb-8"
            >
              <motion.div
                animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="w-2 h-2 rounded-full bg-ted-red shadow-[0_0_12px_rgba(230,43,30,0.8)]"
              />
              <span className="text-xs sm:text-sm font-bold tracking-[0.25em] text-ted-red/90 uppercase">
                {is2027 && themeRevealed ? settings.themeName.toUpperCase() : 'New Conference Announced'}
              </span>
            </motion.div>

            {/* Giant year - ghosted background with scroll parallax */}
            <motion.div
              initial={false}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              transition={{ duration: 1.4, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              style={{ y: year2027Y }}
              className="mb-2 relative"
            >
              <span className="text-[7rem] sm:text-[9rem] md:text-[12rem] lg:text-[15rem] font-black leading-none tracking-[-0.06em] text-transparent bg-clip-text bg-gradient-to-b from-white/[0.12] via-white/[0.06] to-transparent select-none">
                {conferenceYear}
              </span>
              {/* Red accent line under year */}
              <motion.div
                initial={false}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.8, delay: 1, ease: "easeOut" }}
                className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 w-20 sm:w-28 h-1 bg-gradient-to-r from-transparent via-ted-red to-transparent origin-center"
              />
            </motion.div>

            {/* TEDxAmman - overlapping the year */}
            <motion.div
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="-mt-14 sm:-mt-20 md:-mt-28 mb-5 relative z-10"
            >
              <h2 className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.5rem] font-black tracking-tight leading-none">
                <span className="text-ted-red drop-shadow-[0_0_40px_rgba(230,43,30,0.35)]" style={{ textShadow: '0 0 60px rgba(230,43,30,0.2)' }}>
                  TED<motion.span
                    animate={{
                      textShadow: [
                        '0 0 20px rgba(230,43,30,0.4)',
                        '0 0 70px rgba(230,43,30,1.0), 0 0 140px rgba(230,43,30,0.3)',
                        '0 0 20px rgba(230,43,30,0.4)',
                      ],
                    }}
                    transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 2.5 }}
                  >x</motion.span>
                </span>
                <span className="text-white drop-shadow-[0_2px_20px_rgba(0,0,0,0.5)]">Amman</span>
              </h2>
            </motion.div>

            {/* Tagline - word by word stagger */}
            <motion.div
              className="text-2xl sm:text-3xl md:text-4xl font-bold mb-5 leading-snug flex items-center justify-center gap-2 sm:gap-3 flex-wrap"
            >
              {(is2027 && themeRevealed ? ['Is', 'Going'] : ['Is', 'Coming']).map((word, i) => (
                <motion.span
                  key={word}
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.7 + i * 0.15 }}
                  className="text-white"
                >
                  {word}
                </motion.span>
              ))}
              <motion.span
                initial={false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.8, delay: 1.1, ease: [0.16, 1, 0.3, 1] }}
                className="text-ted-red font-black relative"
              >
                {is2027 && themeRevealed ? 'Beyond' : 'Back'}
                <motion.span
                  initial={false}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.5, delay: 1.6 }}
                  className="absolute -bottom-1 left-0 w-full h-[3px] bg-ted-red shadow-[0_0_12px_rgba(230,43,30,0.8)] origin-left"
                />
              </motion.span>
            </motion.div>

            {/* Description: staggered line-by-line slide-up reveal */}
            <div className="text-base sm:text-lg text-gray-400 max-w-xl mx-auto mb-10 font-light text-center">
              {(is2027 && themeRevealed ? [
                settings.themeTagline,
                isRomanTheatre
                  ? 'From the ancient stones of the Roman Theatre to a global stage'
                  : 'TEDxAmman is returning to the heart of Amman',
                'with talks, conversations,',
                'and new perspectives from our community.',
              ] : isRomanTheatre ? [
                'From the ancient stones of the Roman Theatre',
                'to a global stage - TEDxAmman is returning',
                'to the heart of Amman with talks,',
                'conversations, and new perspectives.',
              ] : [
                'TEDxAmman is returning to the heart of Amman',
                'with talks, conversations,',
                'and new perspectives from our community.',
              ]).map((line, i) => (
                <span key={i} className="block overflow-hidden leading-relaxed">
                  <motion.span
                    className="block"
                    initial={false}
                    animate={{ y: '0%' }}
                    transition={{ duration: 0.75, delay: 1.25 + i * 0.13, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </div>

            {/* === GLASSMORPHISM DATE CARD === */}
            {settings.dateSurpriseMode ? (
              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.4, duration: 0.8 }}
                onMouseMove={handleCardMouseMove}
                onMouseLeave={handleCardMouseLeave}
                className="mb-14 relative w-full max-w-xl mx-auto px-6 sm:px-10 py-8 rounded-[2rem] group text-center flex flex-col items-center justify-center cursor-default"
                style={{
                  background: 'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
                  backdropFilter: 'blur(24px)',
                  WebkitBackdropFilter: 'blur(24px)',
                  border: '1px solid rgba(255,255,255,0.10)',
                  boxShadow: '0 8px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)',
                  rotateX: cardRotateX,
                  rotateY: cardRotateY,
                  transformPerspective: 900,
                  willChange: 'transform',
                }}
                whileHover={{ borderColor: 'rgba(230,43,30,0.35)', boxShadow: '0 12px 60px rgba(0,0,0,0.6), 0 0 40px rgba(230,43,30,0.08), inset 0 1px 0 rgba(255,255,255,0.08)' }}
              >
                {/* Frosted glass sheen: top highlight */}
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

                {/* Soft inner red ambient */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,43,30,0.11),transparent_70%)] pointer-events-none" />

                {/* Floating Luminous Dot Particles */}
                {[
                  { top: '22%', left: '18%', size: 'w-1.5 h-1.5', delay: 0 },
                  { top: '68%', left: '28%', size: 'w-2 h-2', delay: 0.8 },
                  { top: '32%', left: '78%', size: 'w-1.5 h-1.5', delay: 1.4 },
                  { top: '72%', left: '68%', size: 'w-1 h-1', delay: 0.5 },
                  { top: '45%', left: '52%', size: 'w-1.5 h-1.5', delay: 1.8 },
                ].map((dot, idx) => (
                  <motion.span
                    key={idx}
                    animate={{
                      y: [0, -15, 0],
                      opacity: [0.25, 0.7, 0.25],
                      scale: [1, 1.4, 1],
                    }}
                    transition={{
                      repeat: Infinity,
                      duration: 3.5 + idx * 0.5,
                      delay: dot.delay,
                      ease: 'easeInOut',
                    }}
                    className={`absolute rounded-full bg-ted-red pointer-events-none shadow-[0_0_8px_rgba(230,43,30,0.6)] ${dot.size}`}
                    style={{ top: dot.top, left: dot.left }}
                  />
                ))}

                {/* Content */}
                <div className="relative z-10 flex flex-col items-center">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-300 text-[10px] sm:text-xs font-extrabold tracking-[0.2em] uppercase mb-4 shadow-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-ted-red animate-ping" />
                    Coming 2027
                  </div>

                  <h3 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight mb-2 group-hover:text-red-50 transition-colors">
                    {settings.dateSurpriseText || '2027 · The Countdown Begins'}
                  </h3>

                  <p className="text-xs sm:text-sm text-gray-400 font-medium max-w-sm tracking-wide mt-1">
                    {isVenuePublished
                      ? `TEDxAmman returns at ${settings.venueName}. Stay tuned as the next chapter takes shape.`
                      : 'TEDxAmman returns to Amman. Venue and programme details will be announced through our official channels.'}
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.4, duration: 0.8 }}
                className="mb-14 flex flex-col items-center justify-center gap-5"
              >
                <div className="flex items-center justify-center gap-2.5 sm:gap-3 md:gap-4">
                  {[
                    { value: countdown2026.days, label: 'Days' },
                    { value: countdown2026.hours, label: 'Hours' },
                    { value: countdown2026.minutes, label: 'Min' },
                    { value: countdown2026.seconds, label: 'Sec' },
                  ].map((item, idx) => (
                    <div key={item.label} className="flex items-center gap-2.5 sm:gap-3 md:gap-4">
                      <div className="flex flex-col items-center group">
                        <div className="relative w-[4.2rem] h-[4.2rem] sm:w-[5.2rem] sm:h-[5.2rem] md:w-24 md:h-24">
                          {/* Glow layer for seconds */}
                          {idx === 3 && (
                            <motion.div
                              animate={{ opacity: [0.3, 0.6, 0.3] }}
                              transition={{ duration: 1, repeat: Infinity }}
                              className="absolute inset-0 rounded-2xl bg-ted-red/10 blur-md"
                            />
                          )}
                          <div className={`relative w-full h-full rounded-2xl border flex items-center justify-center transition-all duration-500 ${idx === 3
                            ? 'bg-ted-red/[0.06] border-ted-red/25 shadow-[0_0_25px_rgba(230,43,30,0.12)]'
                            : 'bg-white/[0.03] border-white/[0.07] group-hover:border-white/[0.12]'
                            }`}>
                            <span className={`text-2xl sm:text-3xl md:text-4xl font-black tabular-nums ${idx === 3 ? 'text-ted-red' : 'text-white'
                              }`}>
                              {String(item.value).padStart(2, '0')}
                            </span>
                          </div>
                        </div>
                        <span className="text-[9px] sm:text-[10px] text-gray-600 uppercase tracking-[0.2em] mt-2.5 font-semibold">{item.label}</span>
                      </div>
                      {idx < 3 && (
                        <div className="flex flex-col gap-1.5 -mt-5">
                          <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 2, repeat: Infinity }} className="w-1 h-1 rounded-full bg-ted-red/50" />
                          <motion.div animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 2, repeat: Infinity }} className="w-1 h-1 rounded-full bg-ted-red/50" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-sm font-black uppercase tracking-[0.18em] text-white sm:text-base">
                  {conferenceDateLabel}
                </p>
              </motion.div>
            )}

            {/* Scroll indicator */}
            <motion.div
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.8, duration: 1 }}
              className="flex flex-col items-center gap-4"
            >
              <div className="flex items-center gap-3">
                <motion.div initial={false} animate={{ scaleX: 1 }} transition={{ delay: 2, duration: 0.8 }} className="w-8 h-px bg-gradient-to-r from-transparent to-white/20 origin-right" />
                <span className="text-gray-600 text-[10px] tracking-[0.35em] uppercase font-semibold">
                  Explore Our 2025 Journey Below
                </span>
                <motion.div initial={false} animate={{ scaleX: 1 }} transition={{ delay: 2, duration: 0.8 }} className="w-8 h-px bg-gradient-to-l from-transparent to-white/20 origin-left" />
              </div>
              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              >
                <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 14l-7 7m0 0l-7-7m7 7V3" /></svg>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════
            MARQUEE TICKER STRIP
            ═══════════════════════════════════════════════════════════════════ */}
        <div className="relative overflow-hidden bg-ted-red select-none" aria-hidden="true">
          <motion.div
            animate={{ x: ['0%', '-50%'] }}
            transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
            className="flex whitespace-nowrap py-[10px]"
          >
            {[...Array(2)].map((_, rep) => (
              <span key={rep} className="inline-flex items-center flex-none">
                {[
                  'Ideas Change Everything',
                  'AMMAN 2027',
                  is2027 && themeRevealed ? 'BEYOND WHY' : 'THE ROMAN THEATRE',
                  is2027 && themeRevealed ? 'BEYOND TECH · BEYOND YPS · BEYOND SELF' : 'INSPIRING CHANGE',
                  'BOLDER VOICES',
                  'GLOBAL IDEAS',
                  'WHERE IDEAS MEET HISTORY',
                  'TEDxAmman IS BACK',
                ].map((word, i) => (
                  <span key={i} className="inline-flex items-center">
                    <span className="text-white/90 font-black text-[9px] sm:text-[10px] tracking-[0.3em] uppercase px-5 sm:px-7">{word}</span>
                    <span className="text-white/30 text-sm">✦</span>
                  </span>
                ))}
              </span>
            ))}
          </motion.div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════
            BEYOND WHY: 2025 → 2027 STORY SECTION
            Only shown when activeEdition=2027 and theme is announced
            ═══════════════════════════════════════════════════════════════════ */}
        {is2027 && themeRevealed && (
          <motion.section
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="py-24 md:py-32 bg-[#050505] relative overflow-hidden"
          >
            {/* Background glow */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,43,30,0.08),transparent_60%)] pointer-events-none" />
            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.02) 1px, transparent 1px)', backgroundSize: '28px 28px' }} />

            <div className="max-w-5xl mx-auto px-6 relative z-10">
              {/* Chapter narrative */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7 }}
                className="text-center mb-20"
              >
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-ted-red/10 border border-ted-red/20 text-ted-red text-xs font-black tracking-[0.25em] uppercase mb-8">
                  The Conference Journey
                </div>
                <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-10">
                  {/* 2025 chapter */}
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.7, delay: 0.1 }}
                    className="text-center"
                  >
                    <div className="text-[3rem] sm:text-[4rem] font-black text-white/[0.15] leading-none mb-2">2025</div>
                    <div className="text-xl sm:text-2xl font-black text-white tracking-wider">ASK</div>
                    <div className="text-sm text-gray-500 mt-1 font-light">The Power of Why</div>
                  </motion.div>

                  {/* Arrow */}
                  <motion.div
                    initial={{ opacity: 0, scaleX: 0 }}
                    whileInView={{ opacity: 1, scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: 0.3 }}
                    className="flex flex-col items-center gap-2 md:flex-row"
                  >
                    <div className="hidden md:block w-16 h-px bg-gradient-to-r from-white/10 via-ted-red/40 to-white/10" />
                    <div className="text-ted-red text-xl font-black">→</div>
                    <div className="hidden md:block w-16 h-px bg-gradient-to-r from-white/10 via-ted-red/40 to-white/10" />
                  </motion.div>

                  {/* 2027 chapter */}
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.7, delay: 0.2 }}
                    className="text-center"
                  >
                    <div className="text-[3rem] sm:text-[4rem] font-black text-ted-red/20 leading-none mb-2">2027</div>
                    <div className="text-xl sm:text-2xl font-black text-ted-red tracking-wider drop-shadow-[0_0_30px_rgba(230,43,30,0.4)]">{settings.themeName}</div>
                    <div className="text-sm text-gray-500 mt-1 font-light">{settings.themeTagline}</div>
                  </motion.div>
                </div>
              </motion.div>

              {/* Pillars */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {activePillars.map((pillar, i) => (
                  <motion.div
                    key={pillar.id}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: i * 0.15 }}
                    className="relative group"
                  >
                    <div
                      className="h-full rounded-2xl p-7 flex flex-col transition-all duration-500 group-hover:border-ted-red/25"
                      style={{
                        background: 'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)',
                        border: '1px solid rgba(255,255,255,0.07)',
                        backdropFilter: 'blur(12px)',
                      }}
                    >
                      {/* Top accent */}
                      <div className="w-8 h-1 bg-ted-red rounded-full mb-6 group-hover:w-12 transition-all duration-300" />

                      {/* Editorial word */}
                      <div className="text-[10px] font-black tracking-[0.35em] text-ted-red/70 uppercase mb-2">
                        {pillar.editorialWord}
                      </div>

                      {/* Pillar title */}
                      <h3 className="text-2xl font-black text-white mb-3 leading-tight">
                        {pillar.title}
                      </h3>

                      {/* Question */}
                      <p className="text-sm font-semibold text-gray-400 italic mb-4">
                        {pillar.question}
                      </p>

                      {/* Description */}
                      <p className="text-sm text-gray-500 leading-relaxed font-light flex-1">
                        {pillar.description}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.section>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            ORIGINAL 2025 HERO - "The Power of Why" (Preserved)
            ═══════════════════════════════════════════════════════════════════ */}
        {/* Hero Section */}
        <section
          className="relative min-h-screen flex items-center justify-center overflow-hidden bg-ted-black pt-16"
          onMouseMove={handleHeroMouseMove}
          onMouseLeave={() => {
            mouseX.set(0);
            mouseY.set(0);
          }}
        >
          <div className="absolute inset-0 bg-black/30 z-10" />
          <ParticleBackground />

          {/* Cinematic radial vignette */}
          <div
            className="absolute inset-0 pointer-events-none z-10"
            style={{ background: 'radial-gradient(ellipse 80% 65% at 50% 50%, transparent 25%, rgba(0,0,0,0.78) 100%)' }}
          />
          {/* Top-left red corner accent */}
          <div className="absolute top-0 left-0 w-72 h-72 bg-gradient-to-br from-ted-red/8 to-transparent pointer-events-none z-10" />
          {/* Bottom-right red corner accent */}
          <div className="absolute bottom-0 right-0 w-72 h-72 bg-gradient-to-tl from-ted-red/6 to-transparent pointer-events-none z-10" />

          <div className="relative z-20 w-full container-padding flex flex-col items-center justify-center text-white text-center -translate-y-12 sm:-translate-y-20">
            {/* Center Red Ambient Glow Blob */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] sm:w-[500px] sm:h-[500px] rounded-full bg-[rgba(230,43,30,0.18)] blur-[140px] pointer-events-none" />

            {/* Main Brand with Parallax Tilt */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              style={{ x: titleX, y: titleY }}
              className="text-6xl sm:text-7xl md:text-[7rem] lg:text-[8rem] font-bold mb-4 tracking-tight relative leading-none"
            >
              <span
                className="text-ted-red"
                style={{ textShadow: "0 0 10px rgba(230,43,30,0.15)" }}
              >
                TEDx
              </span>
              <span className="text-[#FFFFFF]">Amman</span>
            </motion.h1>

            {/* Subtitle / Theme */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="text-4xl sm:text-5xl md:text-[4.5rem] font-bold mb-4 relative z-20 leading-tight"
            >
              <div className="text-white">
                <span
                  className="bg-clip-text text-transparent bg-gradient-to-r from-[#e5e7eb] via-white to-[#e5e7eb] animate-shimmer inline-block drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]"
                  style={{ backgroundSize: '200% auto' }}
                >
                  The Power of
                </span>{" "}
                <span
                  className="text-ted-red relative inline-block drop-shadow-[0_0_15px_rgba(230,43,30,0.8)]"
                >
                  Why
                  {/* Glowing Underline - Matches Screenshot Details */}
                  <span className="absolute left-0 -bottom-2 sm:-bottom-3 w-full h-[5px] bg-ted-red shadow-[0_0_15px_rgba(230,43,30,0.9),_0_0_30px_rgba(230,43,30,0.6)]"></span>
                </span>
              </div>
            </motion.div>

            {/* Slogan */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="text-lg sm:text-xl md:text-2xl text-[#9CA3AF] font-light"
            >
              Where Ideas Meet History
            </motion.p>
          </div>

          {/* Minimalistic Scroll Indicator (Attached to bottom of section) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 1 }}
            className="absolute bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 z-20"
          >
            <span className="text-[#9CA3AF] tracking-[0.3em] text-[10px] uppercase font-semibold">SCROLL</span>
            <div className="w-[1px] h-10 bg-gray-800 relative flex justify-center overflow-hidden">
              <motion.div
                animate={{ y: ["-100%", "100%"] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                className="w-full h-1/2 bg-ted-red absolute top-0"
              />
            </div>
          </motion.div>
        </section>
        </>
        )}

        {/* TED Global Idea Search Video */}
        {settings.tedGlobalIdeaSearchVideoUrl && (
          <section className="py-20 md:py-24 bg-black relative overflow-hidden border-t border-white/5">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,43,30,0.15),transparent_70%)] pointer-events-none" />
            <div className="max-w-6xl mx-auto px-4 relative z-10">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center mb-10 md:mb-14"
              >
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-ted-red/10 border border-ted-red/20 text-ted-red text-xs font-bold tracking-widest uppercase mb-4">
                  <span className="w-1.5 h-1.5 rounded-full bg-ted-red animate-pulse" />
                  {settings.tedGlobalIdeaSearchLabel || (is2027 ? 'TEDxAmman 2025 Initiative' : 'Featured Initiative')}
                </div>
                <h2 className="text-3xl md:text-5xl font-extrabold text-white mb-4">
                  TED <span className="text-ted-red">Global Idea Search</span>
                </h2>
                <p className="text-gray-400 text-lg max-w-2xl mx-auto font-light">
                  {is2027
                    ? 'In 2025, TEDxAmman was one of only 9 TEDx communities selected worldwide to run a TED Global Idea Search, resulting in a speaker chosen for TED 2026 in Vancouver.'
                    : 'Watch the incredible ideas that spark global conversations.'}
                </p>
              </motion.div>


              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: 0.2 }}
                className="relative rounded-2xl md:rounded-[2rem] overflow-hidden shadow-[0_0_50px_rgba(230,43,30,0.15)] border border-white/10 mx-auto max-w-5xl"
              >
                <iframe
                  loading="lazy"
                  src={toEmbeddableVideoUrl(settings.tedGlobalIdeaSearchVideoUrl)}
                  title="TED Global Idea Search"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full aspect-video border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </motion.div>
            </div>
          </section>
        )}

        {/* Community Stats Section */}
        <CommunitySection />

        {/* Highlight Video Section */}
        <section className="py-20 md:py-24 bg-[#0a0a0a] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,43,30,0.1),transparent_70%)] pointer-events-none" />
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
                Relive the most breathtaking moments and powerful ideas from TEDxAmman. A journey of passion, inspiration, and community.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="relative rounded-2xl md:rounded-[2rem] overflow-hidden shadow-[0_0_50px_rgba(230,43,30,0.15)] border border-white/10 mx-auto max-w-5xl group"
            >
              <div className="absolute inset-0 bg-ted-red/20 opacity-0 group-hover:opacity-100 blur-3xl transition-opacity duration-1000 -z-10" />

              <video
                className="w-full h-auto aspect-video object-cover bg-black"
                controls
                playsInline
                preload="none"
                poster={stageWideImage}
              >
                <source media="(max-width: 640px)" src={highlightVideoMobile} type="video/mp4" />
                <source src={highlightVideo} type="video/mp4" />
                Your browser does not support embedded video.
              </video>
            </motion.div>
          </div>
        </section>

        {/* Moments Section */}
        <section className="py-24 md:py-32 bg-white overflow-hidden relative">
          <div className="text-center mb-16 px-4 space-y-4">
            <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900">
                Moments from <span className="text-ted-red">TEDxAmman</span>
              </h2>
              <p className="text-gray-500 text-lg font-light mt-3">A glimpse into the magic.</p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 max-w-6xl mx-auto px-4">
            {/* Left: Roman Theater - spans 5 cols */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7 }}
              className="lg:col-span-5 relative h-[300px] lg:h-auto rounded-2xl overflow-hidden group cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
            >
              {MOMENT_IMAGE_SETS[0].map((img, idx) => (
                <img
                  key={idx}
                  src={img}
                  alt="The Roman Theater"
                  loading="lazy"
                  decoding="async"
                  className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[0] === idx ? 'opacity-100' : 'opacity-0'}`}
                />
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-end p-6 md:p-8 pb-8 z-10">
                <h3 className="text-2xl font-bold text-white mb-1 drop-shadow-md">The Roman Theater</h3>
                <p className="text-gray-300 text-sm drop-shadow-md">History lit by ideas.</p>
              </div>
            </motion.div>

            {/* Right side - spans 7 cols */}
            <div className="lg:col-span-7 flex flex-col gap-4 sm:gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                {/* Live Arts */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.1 }}
                  className="relative h-[250px] lg:h-[280px] rounded-2xl overflow-hidden group cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
                >
                  {MOMENT_IMAGE_SETS[1].map((img, idx) => (
                    <img
                      key={idx}
                      src={img}
                      alt="Live Arts"
                      loading="lazy"
                      decoding="async"
                      className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[1] === idx ? 'opacity-100' : 'opacity-0'}`}
                    />
                  ))}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-6 pb-6 z-10">
                    <h3 className="text-xl font-bold text-white mb-1 drop-shadow-md">Live Arts</h3>
                    <p className="text-gray-300 text-sm drop-shadow-md">Mesmerizing performances.</p>
                  </div>
                </motion.div>
                {/* Engagement */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.2 }}
                  className="relative h-[250px] lg:h-[280px] rounded-2xl overflow-hidden group cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
                >
                  {MOMENT_IMAGE_SETS[2].map((img, idx) => (
                    <img
                      key={idx}
                      src={img}
                      alt="Engagement"
                      loading="lazy"
                      decoding="async"
                      className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[2] === idx ? 'opacity-100' : 'opacity-0'}`}
                    />
                  ))}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-6 pb-6 z-10">
                    <h3 className="text-xl font-bold text-white mb-1 drop-shadow-md">Engagement</h3>
                    <p className="text-gray-300 text-sm drop-shadow-md">Every moment counts.</p>
                  </div>
                </motion.div>
              </div>
              {/* Night Vibes */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="relative h-[250px] lg:h-[240px] rounded-2xl overflow-hidden group cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
              >
                {MOMENT_IMAGE_SETS[3].map((img, idx) => (
                  <img
                    key={idx}
                    src={img}
                    alt="Night Vibes"
                    loading="lazy"
                    decoding="async"
                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1500ms] ease-in-out group-hover:scale-105 ${momentSlides[3] === idx ? 'opacity-100' : 'opacity-0'}`}
                  />
                ))}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-6 pb-6 z-10">
                  <h3 className="text-xl font-bold text-white mb-1 drop-shadow-md">Night Vibes</h3>
                  <p className="text-gray-300 text-sm drop-shadow-md">Under the stars.</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Upcoming conference venue. Historical Roman Theatre content remains on the 2025 legacy page. */}
        <motion.section
          ref={locationRef}
          initial="hidden"
          animate={locationInView ? "visible" : "hidden"}
          variants={containerVariants}
          className="relative min-h-[100svh] bg-ted-black text-white overflow-hidden py-16"
        >
          <div className="absolute inset-0">
            {isRomanTheatre && (
              <img
                src={romanTheater}
                alt={settings.venueName}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover opacity-40"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-ted-black via-ted-black/90 to-transparent" />
            {!isRomanTheatre && <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_40%,rgba(230,43,30,0.16),transparent_38%)]" />}
          </div>

          <div className="container-padding relative z-10 min-h-[calc(100svh-8rem)] flex items-center">
            <motion.div
              variants={itemVariants}
              className="max-w-2xl space-y-6"
            >
              <span className="inline-block px-4 py-1.5 rounded-full border border-ted-red/30 bg-ted-red/10 text-ted-red text-sm font-semibold">
                {isVenuePublished ? '2027 Conference Venue' : 'Venue Announcement'}
              </span>
              <h2 className="text-5xl md:text-6xl font-bold">
                {isVenuePublished ? settings.venueName : <>Venue <span className="text-ted-red">To Be Announced</span></>}
              </h2>
              <p className="text-xl md:text-2xl text-gray-300 font-light leading-relaxed">
                {isRomanTheatre
                  ? 'Join us at the iconic Roman Theatre, a magnificent 2nd-century landmark in the heart of downtown Amman.'
                  : isVenuePublished
                    ? 'The official venue is now part of the TEDxAmman 2027 conference story. Full arrival and accessibility information will be published here.'
                    : 'The TEDxAmman 2027 venue is being finalized. Only details published through this website and our official social channels should be treated as confirmed.'}
              </p>
              {isRomanTheatre && <div className="space-y-5 text-gray-300 mt-8">
                <div className="flex items-center space-x-4 group">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-ted-red flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  <span className="text-lg group-hover:text-white transition-colors">Downtown Amman, Jordan</span>
                </div>
                <div className="flex items-center space-x-4 group">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-ted-red flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                  <span className="text-lg group-hover:text-white transition-colors">6,000 seat capacity</span>
                </div>
                <div className="flex items-center space-x-4 group">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-ted-red flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  <span className="text-lg group-hover:text-white transition-colors">Built in the 2nd century AD</span>
                </div>
              </div>}

              {/* CTA Buttons */}
              <div className="pt-8 flex flex-wrap gap-4">
                {isVenuePublished && settings.venueUrl && <motion.a
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  href={settings.venueUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-3 bg-ted-red px-8 py-4 rounded-xl text-base font-bold hover:bg-red-700 transition-colors duration-300 text-white shadow-lg shadow-red-900/30"
                >
                  <span>Get Directions</span>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </motion.a>}
                <motion.div whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.97 }}>
                  <Link
                    to="/location"
                    className="inline-flex items-center space-x-3 bg-white/5 backdrop-blur-sm text-white px-8 py-4 rounded-xl text-base font-bold border border-white/20 hover:bg-white/10 transition-colors duration-300"
                  >
                    <span>Learn More</span>
                    <span>→</span>
                  </Link>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* Featured Speakers Section */}
        <motion.section
          ref={speakersRef}
          initial="hidden"
          animate={speakersInView ? "visible" : "hidden"}
          variants={containerVariants}
          className="py-20 md:py-28 bg-white"
        >
          <div className="container-padding">
            <motion.div variants={itemVariants} className="text-center mb-14">
              <div className="text-ted-red font-bold text-sm tracking-widest uppercase mb-3">Our Voices</div>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
                2025 <span className="text-ted-red">Speakers</span>
              </h2>
              <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                Meet speakers who took the TEDxAmman stage in 2025.
              </p>
            </motion.div>

            <div className="relative mx-auto" style={{ maxWidth: "calc(300px * 3 + 2rem)" }}>
              <div
                className="overflow-x-auto snap-x snap-mandatory hide-scrollbar"
                id="speakers-container"
                onScroll={(e) => handleScroll(e, 'featured')}
              >
                <div className="flex w-max gap-8">
                  {speakers.map((speaker) => (
                    <motion.div
                      key={speaker.id}
                      variants={itemVariants}
                      className={`flex-none w-[300px] snap-center rounded-2xl overflow-hidden group ${(speaker as any).isSeparator
                        ? 'bg-gradient-to-br from-ted-red/20 to-red-600/20 border-2 border-ted-red/30 cursor-default'
                        : 'bg-white cursor-pointer shadow-md hover:shadow-2xl transition-shadow duration-300'
                        }`}
                      whileHover={!(speaker as any).isSeparator ? { scale: 1.03, y: -5, transition: { duration: 0.3 } } : {}}
                      onClick={() => !(speaker as any).isSeparator && speaker.isRevealed ? setSelectedSpeaker(speaker) : null}
                    >
                      {(speaker as any).isSeparator ? (
                        // Separator card
                        <div className="relative aspect-square bg-gradient-to-br from-ted-red/10 to-red-600/10 flex flex-col items-center justify-center p-6">
                          <motion.div
                            animate={{ rotate: [0, 360] }}
                            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                            className="mb-4"
                          >
                            <svg className="w-12 h-12 text-ted-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </motion.div>
                          <h3 className="text-2xl font-bold mb-2 text-ted-red text-center">
                            {speaker.name}
                          </h3>
                          <p className="text-lg text-gray-700 text-center font-semibold">
                            {speaker.title}
                          </p>
                          <div className="mt-4 w-16 h-1 bg-ted-red rounded-full"></div>
                        </div>
                      ) : (
                        // Regular speaker card
                        <>
                          <div className="relative aspect-square bg-gray-900 overflow-hidden">
                            <img
                              src={speaker.image}
                              alt={speaker.name}
                              loading="lazy"
                              decoding="async"
                              className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 ${!speaker.isRevealed ? 'blur-lg' : ''}`}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

                            {speaker.id >= 101 && speaker.id <= 109 && (
                              <div className="absolute top-4 right-4 bg-ted-red text-white px-3 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase shadow-lg">
                                Global
                              </div>
                            )}
                          </div>
                          <div className="p-6">
                            <h3 className="text-xl font-bold mb-2 text-gray-900">
                              {speaker.name}
                            </h3>
                            <p className="text-gray-500 text-sm leading-relaxed">
                              {speaker.title}
                            </p>
                          </div>
                        </>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Fixed CarouselDots implementation */}
              <CarouselDots
                active={activeSlide}
                onDotClick={(index) => handleDotClick(index, 'featured')}
              />
            </div>
          </div>
        </motion.section>

        {/* TEDx Global Idea Search Section */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-20 md:py-28 bg-gray-50"
        >
          <div className="container-padding">
            <motion.div variants={itemVariants} className="text-center mb-16">
              <div className="text-ted-red font-bold text-sm tracking-widest uppercase mb-3">Global Voices, Local Impact</div>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
                TEDx Global Idea <span className="text-ted-red">Search</span>
              </h2>
              <p className="text-lg text-gray-600 max-w-3xl mx-auto leading-relaxed">
                TED was on a mission to find the best ideas and speakers from across the globe. In partnership with nine incredible TEDx communities, TED held Global Idea Searches on six continents in 2025.
              </p>
            </motion.div>

            <div className="relative mx-auto" style={{ maxWidth: "calc(300px * 3 + 2rem)" }}>
              <div
                className="overflow-x-auto snap-x snap-mandatory hide-scrollbar"
                id="global-speakers-container"
                onScroll={(e) => handleScroll(e, 'global')}
              >
                <div className="flex w-max gap-8 px-4 py-6">
                  {globalIdeaSearchSpeakers.map((speaker) => (
                    <motion.div
                      key={speaker.id}
                      variants={itemVariants}
                      className="flex-none w-[300px] snap-center rounded-2xl overflow-hidden bg-white cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-300"
                      whileHover={{ scale: 1.05, y: -5, transition: { duration: 0.3 } }}
                      onClick={() => speaker.isRevealed ? setSelectedSpeaker(speaker as any) : null}
                    >
                      <div className="relative aspect-square bg-gray-900 overflow-hidden">
                        <img
                          src={speaker.image}
                          alt={speaker.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                        <div className="absolute top-4 right-4 bg-ted-red text-white px-4 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase shadow-lg">
                          Global Speaker
                        </div>
                      </div>
                      <div className="p-6 md:p-8">
                        <h3 className="text-xl md:text-2xl font-bold mb-2 text-gray-900">
                          {speaker.name}
                        </h3>
                        <p className="text-gray-500 text-sm leading-relaxed line-clamp-2">
                          {speaker.title}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Fixed CarouselDots implementation */}
              <CarouselDots
                active={activeGlobalSlide}
                onDotClick={(index) => handleDotClick(index, 'global')}
              />
            </div>
          </div>
        </motion.section>

        {/* Masters of Ceremony Section */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-20 bg-white"
        >
          <div className="container-padding">
            <motion.div variants={itemVariants} className="text-center mb-16">
              <div className="text-ted-red font-bold text-sm tracking-widest uppercase mb-3">The Hosts</div>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
                Masters of <span className="text-ted-red">Ceremony</span>
              </h2>
              <p className="text-lg text-gray-500">The hosts of our 2025 conference.</p>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-6xl mx-auto items-stretch">
              {/* First MC - Rateel Al-Shehri */}
              {/* First MC - Rateel Al-Shehri */}
              <motion.div
                variants={itemVariants}
                whileHover={{ scale: 1.02, y: -5, transition: { duration: 0.3 } }}
                className="bg-gray-50 rounded-3xl p-8 md:p-12 flex flex-col items-center text-center shadow-md hover:shadow-2xl transition-all duration-300"
              >
                <div className="relative mb-8">
                  <div className="w-40 h-40 md:w-56 md:h-56 rounded-full overflow-hidden border-4 border-white shadow-xl">
                    <img src={rateelImage} alt="Rateel Al-Shehri" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-ted-red text-white px-5 py-1.5 rounded-full text-xs font-bold tracking-wider shadow-lg whitespace-nowrap">
                    Age 13
                  </div>
                </div>
                <h3 className="text-2xl md:text-3xl font-bold mb-2 text-gray-900">Rateel Al-Shehri</h3>
                <p className="text-ted-red text-xs font-bold uppercase tracking-widest mb-4">Youngest MC</p>
                <p className="text-gray-600 mb-6 leading-relaxed text-sm md:text-base">
                  A 13-year-old podcaster and Gen-Alpha voice. Founder of Rateel Alpha Talk, blending curiosity with creativity to spark bold conversations.
                </p>
                <div className="mt-auto">
                  <a href="https://www.instagram.com/rateel.alshehri/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center space-x-2 text-gray-700 font-medium hover:text-ted-red transition-colors text-sm group/link">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" /></svg>
                    <span>Follow on Instagram</span>
                    <span className="group-hover/link:translate-x-1 transition-transform">→</span>
                  </a>
                </div>
              </motion.div>

              {/* Second MC - Abdullah ALBaghdadi */}
              <motion.div
                variants={itemVariants}
                whileHover={{ scale: 1.02, y: -5, transition: { duration: 0.3 } }}
                className="bg-gray-50 rounded-3xl p-8 md:p-12 flex flex-col items-center text-center shadow-md hover:shadow-2xl transition-all duration-300"
              >
                <div className="relative mb-8">
                  <div className="w-40 h-40 md:w-56 md:h-56 rounded-full overflow-hidden border-4 border-white shadow-xl">
                    <img src={abdullahAlBaghdadiImage} alt="Abdullah ALBaghdadi" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-5 py-1.5 rounded-full text-xs font-bold tracking-wider shadow-lg whitespace-nowrap">
                    Award Winner
                  </div>
                </div>
                <h3 className="text-2xl md:text-3xl font-bold mb-2 text-gray-900">Abdullah ALBaghdadi</h3>
                <p className="text-ted-red text-xs font-bold uppercase tracking-widest mb-4">TV Presenter & Coach</p>
                <p className="text-gray-600 mb-6 leading-relaxed text-sm md:text-base">
                  Award-winning presenter and speaking coach. Known for the "Telepromptor Challenge" and coaching TEDx speakers across the region.
                </p>
                <div className="mt-auto">
                  <a href="https://www.instagram.com/bgdabd/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center space-x-2 text-gray-700 font-medium hover:text-ted-red transition-colors text-sm group/link">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" /></svg>
                    <span>Follow on Instagram</span>
                    <span className="group-hover/link:translate-x-1 transition-transform">→</span>
                  </a>
                </div>
              </motion.div>
            </div>
          </div>
        </motion.section>
        {/* Milestones & Final Flow Sections */}
        <MilestonesSection />
        <HistoricCollaborationSection />
        <WhatToExpectSection />
        <SchedulePreviewSection />
        <NewsletterSignup />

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

export default Home;
