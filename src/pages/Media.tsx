import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiPlay, FiImage, FiVideo } from 'react-icons/fi';
import { SEO } from '../components/SEO';
import { AmbientVideo } from '../components/AmbientVideo';
import { performances2025 } from '../content/performances2025';
import { newFilms2025 } from '../content/eventFilms2025';
import { EventFilmGallery } from '../components/EventFilmGallery';
import './Media.css';

// Videos
import highlightVideo from '../assets/tedxamman_highlight.mp4';
import highlightPoster from '../../assets/audience-cq7cgpnr.jpg?optimized';

// Gallery Images
import slide1 from '../assets/slideshow/slide1.jpg?optimized';
import slide2 from '../assets/slideshow/slide2.jpg?optimized';
import slide3 from '../assets/slideshow/slide3.jpg?optimized';
import slide4 from '../assets/slideshow/slide4.jpg?optimized';
import ideaSearchPreview from '../assets/slideshow/slide4-preview-768.webp';
import slide5 from '../assets/slideshow/slide5.jpg?optimized';
import slide6 from '../assets/slideshow/slide6.jpg?optimized';
import slide7 from '../assets/slideshow/slide7.jpg?optimized';
import slide8 from '../assets/slideshow/slide8.jpg?optimized';
import slide9 from '../assets/slideshow/slide9.jpg?optimized';
import slide10 from '../assets/slideshow/slide10.jpg?optimized';

// 27.jpg is an empty historical placeholder; preserve it on disk, but do not
// offer it as a photograph. Decode the real images during the optimized build.
const galleryModules = import.meta.glob([
  '../assets/gallery/*.{jpg,JPG,jpeg,JPEG,png,PNG}',
  '!../assets/gallery/27.jpg',
], { eager: true, import: 'default', query: '?optimized' });
const newGalleryImages = Object.values(galleryModules) as string[];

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

const galleryImages = [
  ...newGalleryImages,
  slide1, slide2, slide3, slide4, slide5,
  slide6, slide7, slide8, slide9, slide10
];

export default function Media() {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [failedIndex, setFailedIndex] = useState<number | null>(null);
  const imageDialog = useRef<HTMLDialogElement>(null);
  const thumbnails = useRef<(HTMLButtonElement | null)[]>([]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const viewerOpen = selectedIndex !== null;
  useEffect(() => {
    if (!viewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    imageDialog.current?.showModal();
    return () => { document.body.style.overflow = previousOverflow; };
  }, [viewerOpen]);

  const stepPhoto = (direction: number) => {
    setFailedIndex(null);
    setSelectedIndex(current => current === null ? null : (current + direction + galleryImages.length) % galleryImages.length);
  };

  return (
    <>
      <SEO
        title="Media & Gallery - TEDxAmman 2025 Legacy"
        description="View photos and videos from TEDxAmman 2025: The Power of Why? See moments from the Roman Theatre, Global Idea Search, and more."
      />
      <div className="bg-[#030303] min-h-screen font-sans text-white pb-24 pt-24 overflow-x-hidden">

        {/* ═══════════════════════════════════════════════════════════════
            HERO
        ═══════════════════════════════════════════════════════════════ */}
        <section className="relative py-16 px-6">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2.5 text-gray-300 text-sm font-medium mb-8">
              <FiImage className="w-4 h-4 text-ted-red" />
              2025 Legacy Media
            </div>
            <h1 className="text-5xl md:text-6xl font-bold mb-6 tracking-tight">
              Moments from <span className="text-ted-red">2025</span>
            </h1>
            <p className="text-lg md:text-xl text-gray-400 font-light max-w-2xl mx-auto leading-relaxed">
              Explore the photo galleries and highlight videos from TEDxAmman 2025: "The Power of Why?"
            </p>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            GLOBAL IDEA SEARCH VIDEO
        ═══════════════════════════════════════════════════════════════ */}
        <section className="py-16 px-6">
          <div className="max-w-5xl mx-auto text-center">
            <div className="mb-10">
              <span className="text-ted-red text-xs font-bold tracking-[0.3em] uppercase mb-4 block">TED Global Idea Search 2025</span>
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                Amman to the <span className="text-ted-red">World</span>
              </h2>
            </div>

            <div className="relative aspect-video rounded-2xl overflow-hidden shadow-[0_0_40px_rgba(230,43,30,0.15)] border border-white/10 mb-8 bg-black group">
              <img src={slide4} srcSet={`${ideaSearchPreview} 768w, ${slide4} 1600w`} sizes="(max-width: 1072px) calc(100vw - 48px), 1024px" width={1600} height={1067} fetchPriority="high" alt="Global Idea Search" className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:scale-105 transition-transform duration-700" />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <a
                  aria-label="Watch TED Global Idea Search in Amman on YouTube"
                  href="https://www.youtube.com/watch?v=zj1gx0yrz8o"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-20 h-20 rounded-full bg-ted-red flex items-center justify-center hover:scale-110 transition-transform shadow-[0_0_30px_rgba(230,43,30,0.6)] cursor-pointer"
                >
                  <FiPlay className="w-8 h-8 text-white ml-1" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            HIGHLIGHT VIDEO
        ═══════════════════════════════════════════════════════════════ */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-16 px-6 bg-[#0a0a0a]"
        >
          <div className="max-w-5xl mx-auto text-center">
            <motion.div variants={itemVariants} className="mb-10">
              <span className="text-ted-red text-xs font-bold tracking-[0.3em] uppercase mb-4 block">The Experience</span>
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                2025 <span className="text-ted-red">Highlight Reel</span>
              </h2>
            </motion.div>

            <motion.div variants={itemVariants} className="relative aspect-video rounded-2xl overflow-hidden shadow-2xl border border-white/10 mx-auto">
              <video
                src={highlightVideo}
                className="w-full h-full object-cover bg-black"
                controls
                playsInline
                preload="none"
                poster={highlightPoster}
              />
            </motion.div>
          </div>
        </motion.section>

        <section id="performances" className="media-performances" aria-labelledby="media-performances-title">
          <div className="media-performances-shell">
            <div className="media-performances-heading">
              <div><p className="media-performances-eyebrow">TEDxAmman 2025 / Live performances</p><h2 id="media-performances-title">Ideas met <span>artistry.</span></h2></div>
              <p>Music, light and shared moments from an unforgettable evening, seen from above.</p>
            </div>
            <div className="media-performances-grid">
              {performances2025.map(performance => <article key={performance.id}>
                <div className="media-performance-film"><AmbientVideo src={performance.video} poster={performance.poster} description={performance.description} /></div>
                <div className="media-performance-caption"><span>{performance.label}</span><h3>{performance.title}</h3></div>
                <p className="media-performance-description">{performance.text}</p>
              </article>)}
            </div>
          </div>
        </section>

        <section id="in-motion" className="event-film-collection" aria-labelledby="media-films-title"><div className="event-film-collection__shell"><div className="event-film-collection__heading"><div><p>TEDxAmman 2025 / Beyond the stage</p><h2 id="media-films-title">An evening of ideas.<br /><span>A community in motion.</span></h2></div><p>From the first welcome to The Afters. Six short films capture the people and moments around the ideas.</p></div><EventFilmGallery films={newFilms2025} /></div></section>

        {/* ═══════════════════════════════════════════════════════════════
            PHOTO GALLERY
        ═══════════════════════════════════════════════════════════════ */}
        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={containerVariants}
          className="py-20 px-6"
        >
          <div className="max-w-6xl mx-auto">
            <motion.div variants={itemVariants} className="text-center mb-12">
              <span className="text-ted-red text-xs font-bold tracking-[0.3em] uppercase mb-4 block">Photo Gallery</span>
              <h2 className="text-3xl md:text-4xl font-bold mb-4">
                Captured <span className="text-ted-red">Memories</span>
              </h2>
            </motion.div>

            <div className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 gap-4 space-y-4">
              {galleryImages.map((img, i) => (
                <motion.button
                  key={img}
                  ref={element => { thumbnails.current[i] = element; }}
                  type="button"
                  aria-label={`Enlarge TEDxAmman photograph ${i + 1}`}
                  aria-haspopup="dialog"
                  variants={itemVariants}
                  className="relative block w-full aspect-[4/3] bg-zinc-900 rounded-xl overflow-hidden cursor-pointer group break-inside-avoid focus-visible:outline focus-visible:outline-2 focus-visible:outline-ted-red focus-visible:outline-offset-4"
                  onClick={() => { setFailedIndex(null); setSelectedIndex(i); }}
                >
                  <img src={img} alt={`TEDxAmman 2025 Moment ${i + 1}`} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-300" />
                </motion.button>
              ))}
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
            <h2 className="text-3xl font-bold mb-8">
              Explore More of <span className="text-ted-red">TEDxAmman</span>
            </h2>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/past-talks"
                className="px-8 py-3.5 bg-white/5 backdrop-blur-sm text-white rounded-full font-semibold border border-white/15 hover:bg-white/10 transition-all duration-300 inline-flex items-center gap-2"
              >
                <FiVideo className="w-4 h-4 text-ted-red" />
                Watch 2025 Talks
              </Link>
              <Link
                to="/legacy"
                className="px-8 py-3.5 bg-white/5 backdrop-blur-sm text-white rounded-full font-semibold border border-white/15 hover:bg-white/10 transition-all duration-300"
              >
                2025 Legacy Overview
              </Link>
              <Link
                to="/"
                className="px-8 py-3.5 bg-ted-red hover:bg-red-700 text-white rounded-full font-semibold transition-all duration-300 shadow-[0_10px_30px_rgba(230,43,30,0.3)]"
              >
                Go to Home
              </Link>
            </div>
          </motion.div>
        </section>

        <dialog
          ref={imageDialog}
          className="media-image-dialog"
          aria-label="TEDxAmman photograph"
          onClose={() => {
            if (selectedIndex !== null) thumbnails.current[selectedIndex]?.focus();
            setSelectedIndex(null);
            touchStart.current = null;
          }}
          onKeyDown={event => {
            if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              stepPhoto(event.key === 'ArrowRight' ? 1 : -1);
            }
          }}
          onClick={event => { if (event.target === event.currentTarget) imageDialog.current?.close(); }}
        >
          <div className="media-image-dialog__toolbar">
            <span role="status" aria-live="polite" aria-atomic="true">{selectedIndex !== null && `Photo ${selectedIndex + 1} of ${galleryImages.length}`}</span>
            <button type="button" aria-label="Previous photograph" onClick={() => stepPhoto(-1)}><FiChevronLeft size={20} aria-hidden="true" /></button>
            <button type="button" aria-label="Next photograph" onClick={() => stepPhoto(1)}><FiChevronRight size={20} aria-hidden="true" /></button>
            <button type="button" autoFocus aria-label="Close photograph" onClick={() => imageDialog.current?.close()}>
              <svg width="22" height="22" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          {selectedIndex !== null && failedIndex !== selectedIndex && <img
            key={selectedIndex}
            src={galleryImages[selectedIndex]}
            alt={`Expanded TEDxAmman 2025 photograph ${selectedIndex + 1}`}
            onError={() => setFailedIndex(selectedIndex)}
            onTouchStart={event => {
              const first = event.touches[0];
              touchStart.current = event.touches.length === 1 ? { x: first.clientX, y: first.clientY } : null;
            }}
            onTouchCancel={() => { touchStart.current = null; }}
            onTouchEnd={event => {
              const start = touchStart.current;
              touchStart.current = null;
              if (!start || event.touches.length || event.changedTouches.length !== 1) return;
              const dx = event.changedTouches[0].clientX - start.x;
              const dy = event.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) stepPhoto(dx < 0 ? 1 : -1);
            }}
          />}
          {selectedIndex !== null && failedIndex === selectedIndex && <div className="media-image-dialog__error" role="alert">
            <p>This photograph couldn’t load. Please try again.</p>
            <button type="button" onClick={() => setFailedIndex(null)}>Try again</button>
          </div>}
        </dialog>
      </div>
    </>
  );
}
