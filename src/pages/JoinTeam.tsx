import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiUsers, FiHeart, FiStar, FiAlertCircle, FiGift, FiArrowRight, FiSend, FiCheckCircle } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

const ROLES = [
  'Operations & Logistics',
  'Marketing & Social Media',
  'Speaker Hospitality',
  'Technical & AV',
  'Registration & Ushering',
  'Sponsorship & Partnerships',
  'Design & Creative',
  'Other',
];

const JoinTeam = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const isOpen = settings.statusVolunteerApplications === 'OPEN';

  const [formStatus, setFormStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', phone: '',
    role: '', motivation: '', linkedin: '',
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (formStatus === 'submitting' || !isOpen) return;
    setFormStatus('submitting');
    const data = new URLSearchParams(new FormData(e.currentTarget) as any).toString();
    fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: data })
      .then(response => { if (!response.ok) throw new Error('Submission failed'); setFormStatus('success'); })
      .catch(() => setFormStatus('error'));
  };

  return (
    <>
      <SEO
        title={`Join Our Team - TEDxAmman ${conferenceYear}`}
        description={`Become part of the TEDxAmman ${conferenceYear} organizing team. Join passionate volunteers making the largest TEDx in the MENA region possible.`}
      />

      {/* ─── Hero ─── */}
      <section className="relative min-h-[55vh] flex items-center justify-center overflow-hidden bg-[#0a0a0a] pt-24 pb-16">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(230,43,30,0.18),transparent_55%)] pointer-events-none" />
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px)', backgroundSize: '28px 28px' }} />

        <div className="relative z-10 text-center px-6 max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-ted-red/10 border border-ted-red/30 text-white text-sm font-medium tracking-wide mb-6"
          >
            <span className="w-2 h-2 rounded-full bg-ted-red animate-pulse" />
            {isOpen ? `Applications Open · ${conferenceYear}` : `TEDxAmman ${conferenceYear}`}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="text-5xl md:text-7xl font-bold text-white mb-4 tracking-tight"
          >
            Join Our <span className="text-ted-red">Team</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="text-lg md:text-xl text-gray-400 font-light max-w-xl mx-auto"
          >
            {isOpen
              ? `Help shape the largest TEDx in the MENA region. Apply now to be part of the ${conferenceYear} organizing team.`
              : 'Our team applications are currently closed. Follow us on social media for future opportunities.'}
          </motion.p>
        </div>
      </section>

      <div className="bg-white min-h-screen font-sans text-gray-900 pb-24">

        {isOpen ? (
          /* ─── APPLICATION FORM ─── */
          <section className="py-20 px-6">
            <div className="max-w-2xl mx-auto">

              <AnimatePresence mode="wait">
                {formStatus === 'success' ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-16 bg-green-50 rounded-3xl border border-green-200 shadow-lg"
                  >
                    <FiCheckCircle className="w-16 h-16 text-green-500 mx-auto mb-6" />
                    <h2 className="text-3xl font-bold text-gray-900 mb-3">Application Received!</h2>
                    <p className="text-gray-600 max-w-md mx-auto leading-relaxed">
                      Thank you for your interest in joining the TEDxAmman {conferenceYear} team. We'll review your application and be in touch soon.
                    </p>
                    <Link
                      to="/"
                      className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-ted-red text-white font-bold hover:bg-red-700 transition-colors"
                    >
                      Back to Home <FiArrowRight />
                    </Link>
                  </motion.div>
                ) : (
                  <motion.div
                    key="form"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <div className="mb-10 text-center">
                      <h2 className="text-3xl font-bold text-gray-900 mb-2">Team Application</h2>
                      <p className="text-gray-500">All fields marked * are required</p>
                    </div>

                    <form
                      name="join-team"
                      method="POST"
                      data-netlify="true"
                      onSubmit={handleSubmit}
                      className="space-y-6 bg-white rounded-3xl border border-gray-200 shadow-xl p-8 md:p-12"
                    >
                      <input type="hidden" name="form-name" value="join-team" />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1.5">First Name *</label>
                          <input
                            type="text"
                            name="firstName"
                            required
                            value={form.firstName}
                            onChange={handleChange}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 bg-gray-50 transition-all"
                            placeholder="Ahmad"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1.5">Last Name *</label>
                          <input
                            type="text"
                            name="lastName"
                            required
                            value={form.lastName}
                            onChange={handleChange}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 bg-gray-50 transition-all"
                            placeholder="Al-Nazer"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1.5">Email Address *</label>
                        <input
                          type="email"
                          name="email"
                          required
                          value={form.email}
                          onChange={handleChange}
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 bg-gray-50 transition-all"
                          placeholder="you@example.com"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1.5">Phone Number</label>
                        <input
                          type="tel"
                          name="phone"
                          value={form.phone}
                          onChange={handleChange}
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 bg-gray-50 transition-all"
                          placeholder="+962 79 ..."
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1.5">Preferred Role *</label>
                        <select
                          name="role"
                          required
                          value={form.role}
                          onChange={handleChange}
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 bg-gray-50 transition-all"
                        >
                          <option value="">Select a role...</option>
                          {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1.5">LinkedIn Profile (optional)</label>
                        <input
                          type="url"
                          name="linkedin"
                          value={form.linkedin}
                          onChange={handleChange}
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 bg-gray-50 transition-all"
                          placeholder="https://linkedin.com/in/yourname"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1.5">
                          Why do you want to join the TEDxAmman team? *
                        </label>
                        <textarea
                          name="motivation"
                          required
                          rows={5}
                          value={form.motivation}
                          onChange={handleChange}
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-ted-red/30 focus:border-ted-red text-gray-900 bg-gray-50 transition-all resize-none"
                          placeholder="Tell us about your motivation, relevant experience, and what you'd bring to the team..."
                        />
                      </div>

                      {formStatus === 'error' && (
                        <div className="flex items-center gap-2 text-red-600 bg-red-50 rounded-xl px-4 py-3 text-sm font-medium">
                          <FiAlertCircle className="flex-shrink-0" />
                          Something went wrong. Please email us directly at <a href={`mailto:${settings.contactEmail || 'info@tedxamman.org'}`} className="underline">{settings.contactEmail || 'info@tedxamman.org'}</a>
                        </div>
                      )}

                      <motion.button
                        type="submit"
                        disabled={formStatus === 'submitting'}
                        whileHover={{ scale: formStatus === 'submitting' ? 1 : 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-ted-red text-white font-bold text-lg hover:bg-red-700 disabled:opacity-60 transition-all shadow-[0_0_30px_rgba(230,43,30,0.3)]"
                      >
                        {formStatus === 'submitting' ? (
                          <>
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            Submitting...
                          </>
                        ) : (
                          <>
                            <FiSend /> Submit Application
                          </>
                        )}
                      </motion.button>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>
        ) : (
          /* ─── CLOSED STATE ─── */
          <div className="pt-16 pb-20 container-padding">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center mb-16"
            >
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center justify-center w-20 h-20 bg-red-100 rounded-full mb-6"
              >
                <FiAlertCircle className="text-3xl text-ted-red" />
              </motion.div>

              <h2 className="text-4xl md:text-6xl font-bold mb-6">
                <span className="text-gray-800">Applications</span>{' '}
                <span className="text-ted-red">Closed</span>
              </h2>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="max-w-4xl mx-auto"
              >
                <div className="bg-white rounded-2xl shadow-xl p-8 mb-8 border border-red-100">
                  <div className="flex items-start space-x-4">
                    <FiHeart className="text-2xl text-ted-red mt-1 flex-shrink-0" />
                    <div className="text-left">
                      <h3 className="text-2xl font-bold mb-4 text-gray-800">
                        Thank You for Your Interest! 🎉
                      </h3>
                      <p className="text-lg text-gray-600 mb-4 leading-relaxed">
                        We've been overwhelmed by the incredible response for team positions and usher applications. All positions have been successfully filled and applications are now closed.
                      </p>
                      <p className="text-lg text-gray-600 leading-relaxed">
                        Follow our social channels to be notified when applications open for the next edition.
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>

            {/* Attend Instead CTA */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="max-w-4xl mx-auto mb-16"
            >
              <div className="bg-gradient-to-r from-ted-red to-red-600 rounded-2xl shadow-xl p-8 text-white">
                <div className="flex items-center space-x-4 mb-6">
                  <FiGift className="text-3xl" />
                  <h3 className="text-3xl font-bold">Still Want to Be Part of TEDxAmman?</h3>
                </div>
                <p className="text-xl mb-6 leading-relaxed">
                  Get your tickets and join 4,000+ attendees at the largest TEDx in MENA.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center mb-8">
                  <div className="bg-white/10 rounded-lg p-4">
                    <FiUsers className="text-2xl mx-auto mb-2" />
                    <h4 className="font-semibold">Join 4,000+ Attendees</h4>
                    <p className="text-sm opacity-90">Largest TEDx in MENA</p>
                  </div>
                  <div className="bg-white/10 rounded-lg p-4">
                    <FiStar className="text-2xl mx-auto mb-2" />
                    <h4 className="font-semibold">World-Class Speakers</h4>
                    <p className="text-sm opacity-90">Inspiring talks and ideas</p>
                  </div>
                  <div className="bg-white/10 rounded-lg p-4">
                    <FiHeart className="text-2xl mx-auto mb-2" />
                    <h4 className="font-semibold">Historic Venue</h4>
                    <p className="text-sm opacity-90">Roman Theater, Amman</p>
                  </div>
                </div>
                <div className="text-center">
                  <Link
                    to="/tickets"
                    className="inline-flex items-center space-x-2 bg-white text-ted-red px-8 py-4 rounded-xl font-bold text-lg hover:bg-gray-100 transition-all duration-300 transform hover:scale-[1.02] shadow-lg"
                  >
                    <span>Get Your Tickets Now</span>
                    <FiArrowRight className="text-xl" />
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Social Follow */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="max-w-4xl mx-auto"
            >
              <div className="bg-gradient-to-r from-blue-50 to-indigo-100 rounded-2xl shadow-xl p-8 border border-blue-200 text-center">
                <h3 className="text-2xl font-bold mb-4 text-blue-800">Stay Updated for Future Opportunities</h3>
                <p className="text-lg text-blue-700 mb-6">Follow us to be the first to know when applications open next time.</p>
                <div className="flex flex-wrap justify-center gap-3">
                  {settings.socialInstagram && (
                    <a href={settings.socialInstagram} target="_blank" rel="noopener noreferrer" className="bg-white rounded-lg px-6 py-3 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
                      <span className="text-blue-800 font-semibold">Instagram</span>
                    </a>
                  )}
                  {settings.socialLinkedin && (
                    <a href={settings.socialLinkedin} target="_blank" rel="noopener noreferrer" className="bg-white rounded-lg px-6 py-3 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
                      <span className="text-blue-800 font-semibold">LinkedIn</span>
                    </a>
                  )}
                  {settings.socialX && (
                    <a href={settings.socialX} target="_blank" rel="noopener noreferrer" className="bg-white rounded-lg px-6 py-3 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
                      <span className="text-blue-800 font-semibold">Twitter / X</span>
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </>
  );
};

export default JoinTeam;
