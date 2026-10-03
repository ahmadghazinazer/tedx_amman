import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { is2027Edition, formatConferenceDate, useSiteSettings } from '../../context/SiteSettingsContext';

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.2, delayChildren: 0.3 }
    }
};

const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.6, ease: [0.4, 0, 0.2, 1] }
    }
};

const SchedulePreviewSection = () => {
    const { settings } = useSiteSettings();
    // This component contains the fixed 2025 program, not a published 2027 schedule.
    if (is2027Edition(settings)) return null;

    const conferenceDate = new Date(settings.conferenceDate);
    const dayBefore = new Date(conferenceDate.getTime() - 24 * 60 * 60 * 1000);
    const conferenceDateLabel = formatConferenceDate(settings, { month: 'long', day: 'numeric', year: 'numeric' });
    const shortLabel = (date: Date, isDayBefore?: boolean) => {
        if (settings.dateSurpriseMode) return isDayBefore ? 'DAY 1' : 'DAY 2';
        return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: settings.conferenceTimezone }).format(date).toUpperCase();
    };
    return (
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="py-24 bg-white relative overflow-hidden"
        >
            {/* Background dot pattern */}
            <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

            <div className="container-padding max-w-6xl mx-auto relative z-10">

                {/* Header Section */}
                <motion.div variants={itemVariants} className="text-center mb-20 max-w-3xl mx-auto flex flex-col items-center">
                    <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center text-ted-red mb-6 border-8 border-white outline outline-1 outline-gray-100">
                        <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                    </div>
                    <h2 className="text-5xl md:text-6xl font-bold text-gray-900 mb-4">
                        Event Schedule
                    </h2>
                    <p className="text-xl text-gray-500">
                        {conferenceDateLabel} · A day of inspiration, innovation, and unforgettable moments
                    </p>
                </motion.div>

                {/* Timeline Container */}
                <div className="relative border-l-2 border-gray-200 ml-4 md:ml-8 pl-8 md:pl-16 space-y-16">

                    {/* OCT 3-The Day Before */}
                    <motion.div variants={itemVariants} className="relative">

                        {/* Timeline node-OCT 3 */}
                        <div className="absolute -left-[4.5rem] md:-left-[6.5rem] top-0 flex items-center justify-center">
                            <div className="w-16 h-16 rounded-full bg-orange-50 border-2 border-orange-400 text-orange-500 flex items-center justify-center font-bold text-sm z-10 shadow-sm">
                                {shortLabel(dayBefore, true)}
                            </div>
                        </div>

                        <div className="flex items-center gap-4 mb-6">
                            <h3 className="text-2xl font-bold text-orange-500 tracking-wider uppercase">
                                The Day Before
                            </h3>
                        </div>

                        <div className="bg-orange-50/50 border border-orange-200 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-8 shadow-sm relative overflow-hidden group">

                            {/* Decorative faint background star */}
                            <div className="absolute -right-8 -bottom-8 text-orange-200 w-48 h-48 opacity-50 transform rotate-12 pointer-events-none">
                                <svg fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                            </div>

                            {/* Icon */}
                            <div className="w-16 h-16 shrink-0 rounded-2xl bg-orange-500 text-white flex items-center justify-center shadow-lg relative z-10">
                                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
                            </div>

                            <div className="flex-1 w-full relative z-10 text-center md:text-left">
                                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-3 text-xs md:text-sm font-semibold text-orange-600">
                                    <span className="bg-orange-100 px-3 py-1 rounded-md">07:00 PM-10:00 PM</span>
                                    <span className="hidden md:inline">•</span>
                                    <span className="bg-orange-100 px-3 py-1 rounded-md">Signia by Hilton Hotel</span>
                                </div>
                                <h4 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
                                    Special Luxury Gala Dinner
                                </h4>
                                <p className="text-gray-600 max-w-2xl">
                                    An exclusive evening of networking and fine dining with our speakers and VIP guests.
                                </p>
                            </div>

                            <div className="flex flex-col items-center justify-center shrink-0 relative z-10">
                                <span className="bg-orange-500 text-white font-bold py-2 px-6 rounded-full shadow-md text-sm whitespace-nowrap">
                                    VIP Access
                                </span>
                            </div>

                        </div>
                    </motion.div>

                    {/* OCT 4-Main Event Highlights */}
                    <motion.div variants={itemVariants} className="relative">

                        {/* Timeline node-OCT 4 */}
                        <div className="absolute -left-[4.5rem] md:-left-[6.5rem] -top-2 flex items-center justify-center bg-white py-2">
                            <div className="w-16 h-16 rounded-full bg-red-50 border-2 border-ted-red text-ted-red flex items-center justify-center font-bold text-sm z-10 shadow-sm relative">
                                {shortLabel(conferenceDate, false)}
                            </div>
                        </div>

                        <div className="flex items-center gap-4 mb-8">
                            <h3 className="text-2xl font-bold text-gray-900 tracking-wider uppercase">
                                Main Event Highlights
                            </h3>
                        </div>

                        {/* Scrollable Highlight Cards */}
                        <div className="flex overflow-x-auto pb-8 -mx-4 px-4 md:mx-0 md:px-0 gap-6 snap-x snap-mandatory hide-scrollbar">

                            {[
                                { time: "Afternoon", title: "Doors Open", desc: "Networking & Experiences", icon: "heart", color: "gray" },
                                { time: "Evening", title: "Global Idea Search", desc: "TED-Curated Session", icon: "star", color: "ted-red" },
                                { time: "Sunset", title: "Dinner & Entertainment", desc: "Live Performances", icon: "music", color: "purple" },
                                { time: "Night", title: "TEDxAmman Talks", desc: "Featured Speakers", icon: "mic", color: "ted-red" },
                                { time: "Late Night", title: "Musical Show", desc: "Special Performance", icon: "music", color: "blue" },
                                { time: "Finale", title: "Grand Finale", desc: "Unforgettable Closing", icon: "star", color: "yellow" }
                            ].map((item, idx) => (
                                <div key={idx} className="bg-white border border-gray-100 rounded-3xl p-6 min-w-[280px] w-[280px] shrink-0 snap-start shadow-sm hover:shadow-md transition-shadow relative group cursor-pointer">

                                    {/* Time Badge */}
                                    <div className="absolute top-6 right-6 bg-gray-100 text-gray-600 text-xs font-bold px-3 py-1.5 rounded-full">
                                        {item.time}
                                    </div>

                                    {/* Icon */}
                                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-6 bg-gray-50 mt-2`}>
                                        {item.icon === 'heart' && <svg className="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>}
                                        {item.icon === 'star' && <svg className="w-6 h-6 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>}
                                        {item.icon === 'music' && <svg className="w-6 h-6 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" /></svg>}
                                        {item.icon === 'mic' && <svg className="w-6 h-6 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>}
                                    </div>

                                    <h4 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-ted-red transition-colors">
                                        {item.title}
                                    </h4>
                                    <p className="text-gray-500 text-sm">
                                        {item.desc}
                                    </p>
                                </div>
                            ))}
                        </div>

                    </motion.div>

                </div>

                {/* Floating CTA Button */}
                <motion.div variants={itemVariants} className="text-center mt-12">
                    <Link
                        to="/schedule"
                        className="inline-flex items-center text-ted-red hover:text-red-700 font-bold text-lg"
                    >
                        View Complete Schedule
                        <svg className="w-5 h-5 ml-2 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                        </svg>
                    </Link>
                </motion.div>

            </div>
        </motion.section>
    );
};

export default SchedulePreviewSection;
