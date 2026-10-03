import { motion } from 'framer-motion';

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

const HistoricCollaborationSection = () => {
    return (
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="py-24 md:py-32 bg-ted-black text-white relative overflow-hidden"
        >
            {/* Decorative glow */}
            <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-ted-red/5 blur-[200px] pointer-events-none" />

            <div className="container-padding max-w-7xl mx-auto relative z-10">
                <div className="flex flex-col lg:flex-row gap-16 lg:items-center">

                    {/* Left Column Content */}
                    <motion.div variants={itemVariants} className="flex-1 space-y-8">
                        <div>
                            <span className="inline-block px-4 py-1.5 rounded-full border border-ted-red/30 bg-ted-red/10 text-ted-red text-sm font-semibold mb-6">
                                Global Partnership
                            </span>
                            <h2 className="text-5xl lg:text-7xl font-bold mb-8 leading-tight">
                                Historic <br />
                                <span className="text-ted-red">Collaboration</span>
                            </h2>
                            <h3 className="text-xl lg:text-2xl font-semibold mb-4 text-gray-200">
                                First MENA Partner with TED Global Team
                            </h3>
                            <p className="text-gray-400 text-lg leading-relaxed max-w-xl">
                                TEDxAmman is one of only <strong className="text-white">9 TEDx conferences</strong> selected worldwide across <strong className="text-white">6 continents</strong> for this groundbreaking collaboration.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-12">
                            <motion.div
                                whileHover={{ y: -5, transition: { duration: 0.2 } }}
                                className="bg-[#1A1A1A] border border-gray-800 p-6 rounded-2xl hover:border-ted-red/30 hover:shadow-lg transition-all duration-300 group"
                            >
                                <div className="w-10 h-10 rounded-lg bg-ted-red/10 flex items-center justify-center text-ted-red mb-4">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                </div>
                                <h4 className="text-xl font-bold mb-2 group-hover:text-ted-red transition-colors">How It Works</h4>
                                <p className="text-sm text-gray-400 leading-relaxed">
                                    Handpicked speakers, 6 minutes each. One winner was selected for TED 2026 Vancouver.
                                </p>
                            </motion.div>

                            <motion.div
                                whileHover={{ y: -5, transition: { duration: 0.2 } }}
                                className="bg-[#1A1A1A] border border-gray-800 p-6 rounded-2xl hover:border-ted-red/30 hover:shadow-lg transition-all duration-300 group"
                            >
                                <div className="w-10 h-10 rounded-lg bg-ted-red/10 flex items-center justify-center text-ted-red mb-4">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                                </div>
                                <h4 className="text-xl font-bold mb-2 group-hover:text-ted-red transition-colors">Global Impact</h4>
                                <p className="text-sm text-gray-400 leading-relaxed">
                                    Talks published on official TEDx channels, reaching millions worldwide.
                                </p>
                            </motion.div>
                        </div>
                    </motion.div>

                    {/* Right Column Content-The Big Card */}
                    <motion.div
                        variants={itemVariants}
                        className="flex-1"
                    >
                        <div className="bg-gradient-to-br from-[#2D1616] to-[#120909] border border-red-900/30 rounded-[2rem] p-12 lg:p-16 aspect-square flex flex-col items-center justify-center relative overflow-hidden group shadow-2xl hover:shadow-red-900/20 transition-shadow duration-500">

                            {/* Background glow effect */}
                            <div className="absolute inset-0 bg-ted-red/5 opacity-50 transition-opacity duration-700 group-hover:opacity-100 mix-blend-screen" />

                            <div className="flex-1 flex items-center justify-center">
                                {/* Big wireframe globe icon SVG */}
                                <motion.svg
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
                                    className="w-48 h-48 md:w-64 md:h-64 text-ted-red/40 group-hover:text-ted-red/60 transition-colors duration-500"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                    strokeWidth="0.5"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                                </motion.svg>
                            </div>

                            <div className="mt-auto w-full text-left relative z-10 pt-12">
                                <blockquote className="text-3xl md:text-4xl font-bold text-white mb-3">
                                    "Ideas Change Everything"
                                </blockquote>
                                <p className="text-gray-400 text-lg">
                                    Join us for this historic moment.
                                </p>
                            </div>
                        </div>
                    </motion.div>

                </div>
            </div>
        </motion.section>
    );
};

export default HistoricCollaborationSection;
