import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiGlobe } from 'react-icons/fi';

interface TalkInfo {
  title: string;
  description: string;
  language: string;
  topic: string;
  tags: string[];
}

interface SpeakerPopupProps {
  isOpen: boolean;
  onClose: () => void;
  speaker: {
    name: string;
    title: string;
    description: string;
    image: string;
    website?: string;
    videoUrl?: string;
    talk?: TalkInfo;
  } | null;
}

const SpeakerPopup = ({ isOpen, onClose, speaker }: SpeakerPopupProps) => {
  const getEmbedUrl = (url?: string) => {
    if (!url) return null;
    let videoId = '';
    if (url.includes('youtube.com/watch?v=')) {
      videoId = url.split('v=')[1].split('&')[0];
    } else if (url.includes('youtu.be/')) {
      videoId = url.split('youtu.be/')[1].split('?')[0];
    }
    return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
  };

  const embedUrl = getEmbedUrl(speaker?.videoUrl);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Panel-slides in from right */}
          <motion.div
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full md:w-[600px] bg-white shadow-2xl z-50 overflow-y-auto"
          >
            {/* Close Button */}
            <button
              onClick={onClose}
              className="absolute top-5 right-5 z-20 bg-white/20 backdrop-blur-md text-white hover:bg-white/40 p-2 rounded-full transition-colors"
            >
              <FiX size={22} />
            </button>

            {/* ── Image Header ── */}
            <div className="relative h-[40vh] bg-gray-900">
              <motion.img
                initial={{ scale: 1.1, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.4 }}
                src={speaker?.image}
                alt={speaker?.name || ''}
                className="w-full h-full object-cover object-center"
                style={{ objectPosition: 'center 30%' }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              {/* Name overlay */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="absolute bottom-0 left-0 right-0 p-8"
              >
                <h2 className="text-3xl md:text-4xl font-bold text-white mb-1">{speaker?.name}</h2>
                <p className="text-gray-200 text-base leading-relaxed">{speaker?.title}</p>
              </motion.div>
            </div>

            {/* ── Content ── */}
            <div className="p-8 space-y-8">

              {/* Talk Info Section */}
              {speaker?.talk && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="space-y-5"
                >
                  {/* Meta pills row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-ted-red text-white text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wider">
                      Talk Info
                    </span>
                    <span className="inline-flex items-center gap-1.5 border border-gray-200 text-gray-600 text-xs font-semibold px-3 py-1.5 rounded-full">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                      {speaker.talk.language}
                    </span>
                    <span className="border border-gray-200 text-gray-600 text-xs font-semibold px-3 py-1.5 rounded-full uppercase">
                      Topic: {speaker.talk.topic}
                    </span>
                  </div>

                  {/* Talk title */}
                  <h3 className="text-2xl font-bold text-gray-900">
                    {speaker.talk.title}
                  </h3>

                  {/* Talk description */}
                  <p className="text-gray-600 leading-relaxed italic">
                    "{speaker.talk.description}"
                  </p>

                  {/* Video Section */}
                  {embedUrl ? (
                    <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-lg border border-gray-100">
                      <iframe
                        src={embedUrl}
                        title={`${speaker?.name}'s TEDx Talk`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="absolute inset-0 w-full h-full"
                      ></iframe>
                    </div>
                  ) : (
                    <button className="inline-flex items-center gap-2 bg-ted-red/10 text-ted-red font-semibold px-6 py-3 rounded-full hover:bg-ted-red/20 transition-colors">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                      Watch Talk (Coming Soon)
                    </button>
                  )}

                  {/* Tags */}
                  <div className="flex flex-wrap gap-2">
                    {speaker.talk.tags.map((tag, i) => (
                      <span
                        key={i}
                        className="border border-gray-200 text-gray-500 text-xs px-3 py-1.5 rounded-full"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Divider */}
              {speaker?.talk && <hr className="border-gray-100" />}

              {/* Visit Website Link */}
              {speaker?.website && (
                <motion.a
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  href={speaker.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-ted-red hover:text-red-700 font-medium transition-colors"
                >
                  <FiGlobe size={18} />
                  <span>Visit Website</span>
                </motion.a>
              )}

              {/* About Section */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                <h3 className="text-2xl font-bold text-gray-900 mb-4">About</h3>
                <p className="text-gray-600 leading-relaxed">
                  {speaker?.description}
                </p>
              </motion.div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SpeakerPopup;