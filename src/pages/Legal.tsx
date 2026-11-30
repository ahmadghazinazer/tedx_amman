import { motion } from 'framer-motion';
import { SEO } from '../components/SEO';
import { FiShield, FiFileText, FiCamera, FiLock, FiAlertCircle, FiMail, FiBookOpen, FiTag } from 'react-icons/fi';

/* ──────────────── SECTION DATA ──────────────── */
const sections = [
    {
        icon: FiFileText,
        id: 'terms',
        title: '1. Acceptance of Terms',
        content:
            'By accessing and using the TEDxAmman website and attending our events, you accept and agree to be bound by the terms and provisions of this agreement. If you do not agree to abide by these terms, please discontinue use of this website immediately.',
    },
    {
        icon: FiShield,
        title: '2. TEDx License & Rules',
        content:
            'This independent TEDx event is operated under license from TED. TEDxAmman and all associated content, conferences, and materials strictly adhere to the TEDx rules and guidelines as set forth by TED Conferences LLC. The use of the TEDx name, logo, and branding is governed by the TED licensing agreement.',
    },
    {
        icon: FiLock,
        id: 'privacy',
        title: '3. Privacy Policy',
        content:
            'We respect your privacy and are committed to protecting your personal information. Data collected through our website forms-such as speaker nominations, team applications, partnership call requests, and contact inquiries-is used exclusively for event organization and communication purposes. We will never share, sell, or distribute your personal information to third-party marketers without your explicit consent. All form submissions are securely stored and processed in compliance with applicable data protection regulations.',
    },
    {
        icon: FiCamera,
        title: '4. Media & Photography Consent',
        content:
            'By attending TEDxAmman, you consent to being photographed, filmed, and/or otherwise recorded. Your entry to the event constitutes your consent to such photography, filming, and/or recording and to any use, in any and all media throughout the universe in perpetuity, without compensation or notification. TEDxAmman reserves the right to use attendee images and recordings for promotional materials, social media, and future event marketing.',
    },
    {
        icon: FiBookOpen,
        title: '5. Intellectual Property',
        content:
            'All content presented at TEDxAmman events, including but not limited to talks, presentations, graphics, videos, and written materials, is the intellectual property of the respective speakers and TEDxAmman unless otherwise noted. Unauthorized reproduction, distribution, or commercial use of this content without written permission is strictly prohibited. TED Talks and TEDx Talks recorded at our events may be published on the TED.com platform under TED\'s content distribution terms.',
    },
    {
        icon: FiAlertCircle,
        title: '6. Limitation of Liability',
        content:
            'TEDxAmman, its organizers, volunteers, sponsors, and partners shall not be liable for any direct, indirect, incidental, consequential, or punitive damages arising from your attendance at our events or use of this website. Attendees participate at their own risk. While we take every reasonable precaution to ensure a safe and enjoyable experience, TEDxAmman does not guarantee against unforeseen circumstances including but not limited to weather conditions, technical difficulties, or schedule changes.',
    },
    {
        icon: FiTag,
        title: '7. Ticket Terms & Refund Policy',
        content:
            'All ticket purchases for TEDxAmman events are final and non-refundable unless the event is cancelled entirely by the organizers. Tickets are non-transferable without prior written approval from the TEDxAmman team. TEDxAmman reserves the right to refuse admission or remove any attendee who fails to comply with event rules or disrupts the experience for other attendees. Ticket prices are inclusive of all applicable taxes and fees where noted.',
    },
];

const Legal = () => {

    return (
        <>
            <SEO
                path="/legal"
                title="Legal & Terms - TEDxAmman"
                description="Legal information, terms and conditions, and privacy policy for TEDxAmman."
            />

            <div className="min-h-screen bg-[#f5f5f5] flex flex-col font-sans">

                {/* ═══════════ HERO ═══════════ */}
                <section className="relative bg-ted-black pt-32 pb-24 px-4 text-center overflow-hidden">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(230,43,30,0.06),transparent_70%)] pointer-events-none" />

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                        className="relative max-w-3xl mx-auto z-10"
                    >
                        <div className="mb-7 inline-flex items-center gap-2.5 select-none">
                            <FiShield className="text-ted-red w-4 h-4" />
                            <span className="text-gray-300 text-sm font-semibold tracking-wide">Transparency & Trust</span>
                        </div>

                        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white mb-5 tracking-tight">
                            Legal & <span className="text-ted-red">Terms</span>
                        </h1>
                        <p className="text-base sm:text-lg text-gray-400 font-light leading-relaxed max-w-xl mx-auto">
                            Everything you need to know about our terms of service, privacy practices, and event policies.
                        </p>
                    </motion.div>
                </section>

                {/* ═══════════ LEGAL SECTIONS ═══════════ */}
                <section className="py-16 md:py-20">
                    <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
                        {sections.map((section, i) => (
                            <motion.div
                                id={section.id}
                                key={section.title}
                                initial={{ opacity: 0, y: 16 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.4, delay: i * 0.05 }}
                                className="scroll-mt-28 bg-white rounded-2xl p-7 md:p-9 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.04)] hover:shadow-[0_6px_24px_rgba(0,0,0,0.07)] transition-shadow duration-300"
                            >
                                <div className="flex items-start gap-4 mb-4">
                                    <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0 mt-0.5">
                                        <section.icon className="w-5 h-5 text-ted-red" />
                                    </div>
                                    <h2 className="text-lg md:text-xl font-bold text-gray-900 leading-snug">{section.title}</h2>
                                </div>
                                <p className="text-gray-600 text-sm md:text-[0.92rem] leading-relaxed pl-14">
                                    {section.content}
                                </p>
                            </motion.div>
                        ))}
                    </div>
                </section>

                {/* ═══════════ CONTACT FOR LEGAL ═══════════ */}
                <section className="pb-20 md:pb-24 px-4">
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5 }}
                        className="max-w-4xl mx-auto"
                    >
                        <div className="bg-gradient-to-br from-gray-900 to-ted-black rounded-3xl p-8 md:p-12 text-center border border-gray-800 shadow-xl">
                            <div className="w-14 h-14 bg-ted-red/10 rounded-2xl flex items-center justify-center mx-auto mb-5">
                                <FiMail className="w-6 h-6 text-ted-red" />
                            </div>
                            <h3 className="text-2xl md:text-3xl font-bold text-white mb-3">Have Legal Questions?</h3>
                            <p className="text-gray-400 mb-8 text-sm md:text-base max-w-lg mx-auto leading-relaxed">
                                For any legal inquiries, questions about our terms, or to request additional information about our policies, please reach out to our legal team.
                            </p>
                            <a
                                href="mailto:legal@TEDxAmman.org"
                                className="inline-flex items-center gap-2.5 px-8 py-3.5 bg-ted-red hover:bg-[#c9241a] text-white rounded-full font-bold transition-all duration-300 shadow-[0_8px_20px_rgba(230,43,30,0.25)] hover:shadow-[0_12px_30px_rgba(230,43,30,0.35)] hover:-translate-y-0.5"
                            >
                                <FiMail className="w-4 h-4" />
                                legal@TEDxAmman.org
                            </a>
                        </div>
                    </motion.div>
                </section>

                {/* ═══════════ FOOTER NOTE ═══════════ */}
                <section className="pb-16 px-4 text-center">
                    <p className="text-gray-600 text-xs max-w-2xl mx-auto leading-relaxed">
                        This independent TEDx event is operated under license from TED. TEDx, x = independently organized event. These terms were last updated in March 2026. TEDxAmman reserves the right to update these terms at any time without prior notice.
                    </p>
                </section>

            </div>
        </>
    );
};

export default Legal;
