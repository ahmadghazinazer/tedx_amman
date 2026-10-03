import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { getConferenceYear, useSiteSettings } from '../../context/SiteSettingsContext';
import { fetchNetlifyFunction } from '../../utils/api';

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

const NewsletterSignup = () => {
    const { settings } = useSiteSettings();
    const conferenceYear = getConferenceYear(settings);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSubmitting(true);
        const form = e.currentTarget;
        const formData = new FormData(form);

        try {
            const response = await fetchNetlifyFunction('newsletter-subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: formData.get('email') })
            });
            if (!response.ok) {
                throw new Error('Failed to subscribe');
            }
            setIsSubmitted(true);
        } catch (error) {
            console.error('Newsletter subscription error:', error);
            // Even on error, we might show success to not break UX, or handle it
            setIsSubmitted(true);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="py-24 md:py-32 bg-gray-50 border-t border-gray-100 relative overflow-hidden"
        >
            {/* Decorative accent */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full bg-ted-red/5 blur-[150px] pointer-events-none" />

            <div className="container-padding max-w-4xl mx-auto text-center relative z-10">
                <motion.div variants={itemVariants}>
                    <div className="text-ted-red font-bold text-sm tracking-widest uppercase mb-4">Newsletter</div>
                    <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
                        Stay <span className="text-ted-red">Updated</span>
                    </h2>
                    <p className="text-lg text-gray-600 mb-10 max-w-2xl mx-auto">
                        Be the first to know about TEDxAmman {conferenceYear}: speaker announcements, ticket releases, and exclusive content.
                    </p>
                </motion.div>

                {isSubmitted ? (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="max-w-xl mx-auto bg-green-50 p-6 rounded-2xl border border-green-200 text-center"
                    >
                        <h3 className="text-xl font-bold text-green-800 mb-2">Thank you for subscribing!</h3>
                        <p className="text-green-600">You're now on the list for exclusive TEDxAmman updates.</p>
                    </motion.div>
                ) : (
                    <motion.form
                        onSubmit={handleSubmit}
                        name="newsletter"
                        variants={itemVariants}
                        className="max-w-xl mx-auto bg-white p-2 rounded-2xl shadow-lg border border-gray-100 flex flex-col sm:flex-row focus-within:ring-2 focus-within:ring-ted-red/50 focus-within:border-ted-red transition-all"
                    >

                        <input
                            type="email"
                            name="email"
                            required
                            placeholder="Enter your email address"
                            className="flex-1 bg-transparent border-none focus:ring-0 px-6 py-4 text-gray-900 placeholder-gray-400 outline-none text-base"
                            disabled={isSubmitting}
                        />
                        <motion.button
                            whileHover={isSubmitting ? {} : { scale: 1.02 }}
                            whileTap={isSubmitting ? {} : { scale: 0.98 }}
                            type="submit"
                            disabled={isSubmitting}
                            className={`font-bold py-4 px-8 rounded-xl transition-colors whitespace-nowrap m-1 shadow-md text-white ${isSubmitting
                                ? 'bg-gray-400 cursor-not-allowed shadow-none'
                                : 'bg-ted-red hover:bg-red-700 shadow-red-900/20'
                                }`}
                        >
                            {isSubmitting ? 'Subscribing...' : 'Subscribe →'}
                        </motion.button>
                    </motion.form>
                )}

                <motion.p variants={itemVariants} className="mt-6 text-sm text-gray-400">
                    No spam, ever. Unsubscribe anytime.
                </motion.p>

                <motion.div variants={itemVariants} className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-sm">
                    <Link
                        to="/contact"
                        className="inline-flex items-center gap-2 text-gray-500 hover:text-ted-red transition-colors font-semibold group"
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-ted-red" />
                        Waitlist & Questions page
                        <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                    </Link>
                    <span className="hidden sm:block text-gray-300">·</span>
                    <Link
                        to="/contact#ai-agent"
                        className="inline-flex items-center gap-2 text-gray-500 hover:text-ted-red transition-colors font-semibold group"
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Ask our AI Agent
                        <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                    </Link>
                </motion.div>
            </div>
        </motion.section>
    );
};

export default NewsletterSignup;
