import { motion } from "framer-motion";
import { is2027Edition, formatConferenceDate, isPublishedSetting, useSiteSettings } from '../../context/SiteSettingsContext';

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.15, delayChildren: 0.2 },
    },
};

const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.7, ease: [0.4, 0, 0.2, 1] },
    },
};

const WhatToExpectSection = () => {
    const { settings } = useSiteSettings();
    if (is2027Edition(settings)) return (
      <section className="py-16 bg-gray-50">
        <div className="container-padding max-w-5xl mx-auto">
          <p className="text-sm font-semibold tracking-wide text-ted-red mb-3">TEDxAmman 2027</p>
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">The next conference</h2>
          <p className="text-lg leading-relaxed text-gray-600 max-w-2xl">The 2027 program, speakers, and ticket details will be announced here when confirmed. Explore our 2025 talks while we prepare the next edition.</p>
          <a href="/past-talks" className="inline-block mt-6 font-semibold text-ted-red underline underline-offset-4">Watch past talks</a>
        </div>
      </section>
    );

    const conferenceDateLabel = formatConferenceDate(settings);
    const venueLabel = isPublishedSetting(settings.venueName) ? settings.venueName : 'Venue To Be Announced';
    return (
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="py-24 bg-gray-50"
        >
            <div className="container-padding max-w-7xl mx-auto">
                {/* Header Section */}
                <motion.div variants={itemVariants} className="text-center mb-16 max-w-4xl mx-auto">
                    <h2 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
                        What to Expect
                    </h2>
                    <p className="text-xl md:text-2xl text-gray-600 font-light leading-relaxed mb-8">
                        TEDxAmman brings curious minds together for bold ideas, human stories, and meaningful connection.
                        Join dreamers, builders, and doers from across Jordan and the region for an unforgettable conference experience.
                    </p>

                    {/* Event Meta Bar */}
                    <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-12 text-sm md:text-base text-gray-700 font-semibold uppercase tracking-wide">
                        <span className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                            {venueLabel}
                        </span>
                        <span className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            {conferenceDateLabel}
                        </span>
                        <span className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            Doors: {settings.doorsOpen || '12:00 PM'} | Ends: {settings.doorsClose || '11:45 PM'}
                        </span>
                    </div>
                </motion.div>

                {/* Top Row: 3 Main Feature Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">

                    {/* Main Feature Card 1 */}
                    <motion.div variants={itemVariants} className="bg-white rounded-[2rem] p-10 shadow-lg border border-gray-100 hover:shadow-xl hover:border-ted-red/20 transition-all duration-300 flex flex-col group">
                        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center text-ted-red mb-8">
                            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-4">TEDxAmman Conference</h3>
                        <p className="text-gray-600 mb-6 leading-relaxed">
                            Experience the power of ideas with <strong className="text-gray-900">world-class TEDxAmman talks</strong> from thought leaders, innovators, and visionaries shaping the future of the MENA region.
                        </p>
                        <ul className="space-y-4 mt-auto">
                            <li className="flex gap-3 text-sm text-gray-600 items-start"><span className="text-ted-red font-bold">•</span> Live talks from distinguished speakers</li>
                            <li className="flex gap-3 text-sm text-gray-600 items-start"><span className="text-ted-red font-bold">•</span> Original ideas delivered on the TEDxAmman stage</li>
                            <li className="flex gap-3 text-sm text-gray-600 items-start"><span className="text-ted-red font-bold">•</span> Interactive Q&A and engagement</li>
                        </ul>
                    </motion.div>

                    {/* Main Feature Card 2 (Highlight) */}
                    <motion.div variants={itemVariants} className="bg-white rounded-[2rem] p-10 shadow-lg border border-red-100 ring-1 ring-ted-red/10 hover:shadow-xl hover:ring-ted-red/30 transition-all duration-300 relative flex flex-col group">
                        <div className="absolute top-6 right-6 bg-ted-red text-white text-xs font-bold px-3 py-1 rounded-full">
                            Historic First
                        </div>
                        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center text-ted-red mb-8">
                            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-4">TEDx Global Idea Search</h3>
                        <p className="text-gray-600 mb-6 leading-relaxed">
                            A <strong className="text-gray-900">TED-curated program</strong> run inside our conference. Handpicked speakers delivering powerful 6-minute talks, all coached and curated by TED's global team.
                        </p>
                        <ul className="space-y-4">
                            <li className="flex gap-3 text-sm text-gray-600 items-start"><span className="text-ted-red font-bold">•</span> <strong className="text-gray-900">One winner</strong> earns a spot at TED Global</li>
                            <li className="flex gap-3 text-sm text-gray-600 items-start"><span className="text-ted-red font-bold">•</span> <strong className="text-gray-900">TED Global Team</strong> in Amman</li>
                        </ul>
                        <div className="mt-auto pt-8">
                            <p className="text-ted-red italic font-serif opacity-80 decoration-ted-red underline decoration-wavy underline-offset-4">"Makes Amman a launchpad for regional ideas"</p>
                        </div>
                    </motion.div>

                    {/* Main Feature Card 3 */}
                    <motion.div variants={itemVariants} className="bg-white rounded-[2rem] p-10 shadow-lg border border-gray-100 hover:shadow-xl hover:border-ted-red/20 transition-all duration-300 flex flex-col group">
                        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center text-ted-red mb-8">
                            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" /></svg>
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-4">Entertainment & Experiences</h3>
                        <p className="text-gray-600 mb-6 leading-relaxed">
                            Beyond the talks, immerse yourself in a full-day experience of music, food, art, and connection.
                        </p>
                        <ul className="space-y-4 mt-auto">
                            <li className="flex gap-3 text-sm text-gray-600 items-start"><span className="text-ted-red font-bold">•</span> <strong className="text-gray-900">AutoStrad Band</strong> special show</li>
                            <li className="flex gap-3 text-sm text-gray-600 items-start"><span className="text-ted-red font-bold">•</span> All-inclusive food & beverages</li>
                            <li className="flex gap-3 text-sm text-gray-600 items-start"><span className="text-ted-red font-bold">•</span> Local art engagement</li>
                        </ul>
                    </motion.div>
                </div>

                {/* Bottom Row: 3 Secondary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

                    {/* Card 4 */}
                    <motion.div variants={itemVariants} className="bg-white rounded-[2rem] p-8 shadow-md border border-gray-100 hover:shadow-lg transition-shadow">
                        <h3 className="text-xl font-bold text-gray-900 mb-6">What You'll Experience</h3>
                        <ul className="space-y-3">
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> All official TEDxAmman talks live</li>
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> TED-curated session led by TED Global team</li>
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> Immersive F&B experiences and activations</li>
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> Immersive lighting and stage atmosphere</li>
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> Participation certificate for attendees</li>
                        </ul>
                    </motion.div>

                    {/* Card 5 */}
                    <motion.div variants={itemVariants} className="bg-white rounded-[2rem] p-8 shadow-md border border-gray-100 hover:shadow-lg transition-shadow flex flex-col">
                        <h3 className="text-xl font-bold text-gray-900 mb-4">Who Comes to TEDxAmman?</h3>
                        <p className="text-sm text-gray-600 leading-relaxed mb-8">
                            Entrepreneurs, educators, artists, students, policy shapers, makers, and the simply-curious. Come to <strong className="text-gray-900">learn</strong>. Stay for the conversations that start something new.
                        </p>
                        <div className="flex flex-wrap gap-2 mt-auto">
                            {['Innovation', 'Culture', 'Design', 'Impact'].map(tag => (
                                <span key={tag} className="bg-red-50 text-ted-red text-xs font-bold px-3 py-1 rounded-full">
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </motion.div>

                    {/* Card 6 */}
                    <motion.div variants={itemVariants} className="bg-white rounded-[2rem] p-8 shadow-md border border-gray-100 hover:shadow-lg transition-shadow">
                        <h3 className="text-xl font-bold text-gray-900 mb-6">The Day at a Glance</h3>
                        <ul className="space-y-3">
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> Gates & experiences open from noon</li>
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> Afternoon sessions & speaker talks</li>
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> Sunset interlude & live sets</li>
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> Evening talks under the stars</li>
                            <li className="flex gap-2 text-sm text-gray-600 items-start"><span className="text-gray-400">•</span> TEDxAmman grand finale</li>
                        </ul>
                    </motion.div>

                </div>
            </div>
        </motion.section>
    );
};

export default WhatToExpectSection;
