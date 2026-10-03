import { motion } from 'framer-motion';
import { FiStar, FiAward, FiGlobe } from 'react-icons/fi';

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

const MilestonesSection = () => {
    const milestones = [
        {
            icon: FiStar,
            title: "TED Global Idea Search",
            description: "First in the Middle East and one of only 9 collaborations worldwide. One speaker was selected for TED 2026 Vancouver."
        },
        {
            icon: FiAward,
            title: "Royal Patronage",
            description: "Under the Royal Patronage of HRH Princess Sumaya bint El Hassan, recognizing the event's significance and impact."
        },
        {
            icon: FiGlobe,
            title: "Historic Venue",
            description: "Hosted at the 2,000-year-old Roman Theatre, a landmark in downtown Amman, creating a unique blend of history and innovation."
        }
    ];

    return (
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="py-20 md:py-28 bg-white relative overflow-hidden"
        >
            {/* Subtle background pattern */}
            <div className="absolute inset-0 opacity-[0.015]" style={{ backgroundImage: 'radial-gradient(circle, #e62b1e 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

            <div className="container-padding max-w-7xl mx-auto relative z-10">
                <motion.div variants={itemVariants} className="text-center mb-16 max-w-3xl mx-auto">
                    <div className="text-ted-red font-bold text-sm tracking-widest uppercase mb-3">Milestones</div>
                    <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
                        Key <span className="text-ted-red">Achievements</span>
                    </h2>
                    <p className="text-lg text-gray-600">
                        Highlights from the 2025 TEDxAmman conference.
                    </p>
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
                    {milestones.map((milestone, index) => {
                        const Icon = milestone.icon;
                        return (
                            <motion.div
                                key={index}
                                variants={itemVariants}
                                whileHover={{ y: -8, transition: { duration: 0.3 } }}
                                className="bg-gray-50 border border-gray-100 p-8 md:p-10 rounded-2xl flex flex-col items-start hover:shadow-xl hover:border-ted-red/20 transition-all duration-300 group"
                            >
                                <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center text-ted-red mb-6 group-hover:scale-110 transition-transform duration-300">
                                    <Icon className="w-7 h-7" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-3 group-hover:text-ted-red transition-colors duration-300">
                                    {milestone.title}
                                </h3>
                                <p className="text-gray-600 leading-relaxed text-sm">
                                    {milestone.description}
                                </p>
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </motion.section>
    );
};

export default MilestonesSection;
