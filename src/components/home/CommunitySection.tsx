import { motion } from 'framer-motion';
import { FiUsers, FiMic, FiGlobe, FiAward } from 'react-icons/fi';
import { useState, useEffect, useRef } from 'react';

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

const useCountUp = (end: number, duration: number = 1800) => {
    const [count, setCount] = useState(0);
    const [hasStarted, setHasStarted] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting && !hasStarted) {
                    setHasStarted(true);
                }
            },
            { threshold: 0.3 }
        );

        if (ref.current) observer.observe(ref.current);
        return () => observer.disconnect();
    }, [hasStarted]);

    useEffect(() => {
        if (!hasStarted) return;

        let startTime: number | null = null;
        let animationFrame: number;

        const animate = (currentTime: number) => {
            if (!startTime) startTime = currentTime;
            const progress = Math.min((currentTime - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setCount(Math.floor(end * eased));

            if (progress < 1) {
                animationFrame = requestAnimationFrame(animate);
            }
        };

        animationFrame = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(animationFrame);
    }, [hasStarted, end, duration]);

    return { count, ref };
};

const CommunitySection = () => {
    const stats = [
        { icon: FiUsers, value: 4000, suffix: '+', label: 'ATTENDEES' },
        { icon: FiMic, value: 14, suffix: '', label: 'SPEAKERS' },
        { icon: FiGlobe, value: 9, suffix: '', label: 'GLOBAL SPEAKERS' },
        { icon: FiAward, value: 1, suffix: 'st', label: 'IN MENA' },
    ];

    // The stat list is fixed. Keep hook calls at the component's top level so
    // React can guarantee the same hook order on every render.
    const counters = [
        useCountUp(stats[0].value),
        useCountUp(stats[1].value),
        useCountUp(stats[2].value),
        useCountUp(stats[3].value),
    ];

    return (
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={containerVariants}
            className="py-20 md:py-28 bg-white relative overflow-hidden"
        >
            {/* Subtle background pattern */}
            <div className="absolute inset-0 opacity-[0.015]" style={{ backgroundImage: 'radial-gradient(circle, #e62b1e 1px, transparent 1px)', backgroundSize: '32px 32px' }} />

            <div className="container-padding max-w-7xl mx-auto relative z-10">
                <div className="flex flex-col lg:flex-row gap-16 lg:gap-20 items-start">

                    {/* Left: Text Content */}
                    <motion.div variants={itemVariants} className="flex-1 max-w-xl">
                        <span className="inline-block px-4 py-1.5 rounded-full border border-ted-red/30 bg-ted-red/10 text-ted-red text-sm font-semibold mb-6">
                            Community
                        </span>
                        <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6 leading-tight">
                            Thank You for<br />
                            <span className="text-ted-red">Joining the Movement</span>
                        </h2>
                        <p className="text-gray-600 text-lg leading-relaxed mb-8">
                            Thank you for being part of the largest and most impactful TEDx conference in the MENA region. Together, we are celebrating ideas that change everything at the historic Roman Theatre.
                        </p>

                        {/* Quote */}
                        <div className="border-l-4 border-ted-red pl-5 py-2 bg-red-50/50 rounded-r-xl">
                            <p className="text-gray-700 italic text-base leading-relaxed">
                                "Creating unforgettable moments and inspiring connections that will shape our future."
                            </p>
                        </div>
                    </motion.div>

                    {/* Right: Stats Grid */}
                    <motion.div variants={itemVariants} className="flex-1 w-full">
                        <div className="grid grid-cols-2 gap-5">
                            {stats.map((stat, index) => {
                                const Icon = stat.icon;
                                const { count, ref } = counters[index];
                                return (
                                    <motion.div
                                        key={index}
                                        ref={ref}
                                        whileHover={{ y: -6, transition: { duration: 0.2 } }}
                                        className="bg-gray-50 border border-gray-100 rounded-2xl p-6 md:p-8 flex flex-col items-center text-center hover:shadow-xl hover:border-ted-red/20 transition-all duration-300 group"
                                    >
                                        <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center text-ted-red mb-4 group-hover:scale-110 transition-transform duration-300">
                                            <Icon className="w-6 h-6" />
                                        </div>
                                        <div className="text-3xl md:text-4xl font-bold text-gray-900 mb-1">
                                            {stat.suffix === 'st'
                                                ? (count > 0 ? count : stat.value)
                                                : count}{stat.suffix}
                                        </div>
                                        <div className="text-xs font-semibold tracking-widest text-gray-500 uppercase">
                                            {stat.label}
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </motion.div>

                </div>
            </div>
        </motion.section>
    );
};

export default CommunitySection;
