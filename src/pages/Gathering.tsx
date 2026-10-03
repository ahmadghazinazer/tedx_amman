import { motion } from 'framer-motion';
import { useState } from 'react';
import { FiUsers, FiHeart, FiStar, FiUser, FiCalendar, FiClock, FiMapPin, FiMail, FiPhone, FiAward, FiCoffee, FiZap, FiMessageCircle, FiPlay, FiMic, FiGlobe } from 'react-icons/fi';
import { SEO } from '../components/SEO';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

const Gathering = () => {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const gatheringDate = new Date(new Date(settings.conferenceDate).getTime() + 24 * 60 * 60 * 1000);
  const gatheringDateLabel = settings.dateSurpriseMode
    ? (settings.dateSurpriseText || '2027 \u00b7 The Countdown Begins')
    : new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: settings.conferenceTimezone }).format(gatheringDate);
  const [tedxEvent, setTedxEvent] = useState('');
  const [role, setRole] = useState('');
  const [year, setYear] = useState('');

  const roles = [
    'Licensee', 'Co-Organizer', 'Event Manager', 'Speaker Curator', 'Marketing Lead',
    'Technical Director', 'Volunteer Coordinator', 'Partnership Manager', 'Creative Director', 'Other'
  ];

  const years = Array.from({ length: 15 }, (_, i) => (conferenceYear - i).toString());

  return (
    <>
      <SEO title="Community Gathering - TEDxAmman" description="Join the TEDxAmman community gathering. Network, connect, and be part of the TEDx experience beyond the main event." />
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-gray-100 to-gray-50 relative overflow-hidden transition-colors duration-500 text-gray-900">
        {/* Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden">


          {/* Animated Circles */}
          <motion.div
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.3, 0.6, 0.3],
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className="absolute top-1/4 left-1/4 w-32 h-32 bg-ted-red/20 rounded-full blur-xl"
          />

          <motion.div
            animate={{
              scale: [1.2, 1, 1.2],
              opacity: [0.4, 0.7, 0.4],
            }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className="absolute top-1/3 right-1/3 w-24 h-24 bg-ted-red/30 rounded-full blur-xl"
          />

          <motion.div
            animate={{
              scale: [1, 1.3, 1],
              opacity: [0.2, 0.5, 0.2],
            }}
            transition={{
              duration: 5,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className="absolute bottom-1/4 left-1/3 w-40 h-40 bg-ted-red/15 rounded-full blur-xl"
          />

          {/* Moving Particles */}
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              animate={{
                x: [0, Math.random() * 200 - 100],
                y: [0, Math.random() * 200 - 100],
                opacity: [0, 1, 0],
              }}
              transition={{
                duration: Math.random() * 10 + 10,
                repeat: Infinity,
                ease: "linear"
              }}
              className="absolute w-2 h-2 bg-white/30 rounded-full"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
              }}
            />
          ))}

          {/* Gradient Mesh */}
          <div className="absolute inset-0 bg-gradient-to-r from-ted-red/10 via-transparent to-ted-red/5" />
          <div className="absolute inset-0 bg-gradient-to-b from-ted-red/5 via-transparent to-gray-500/10" />
        </div>

        <div className="relative z-10 pt-24 pb-20">
          <div className="container-padding">
            {/* Header Section */}
            <motion.div
              initial={{ opacity: 0, y: -50 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center mb-16"
            >
              <motion.div
                animate={{
                  scale: [1, 1.05, 1],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
                className="inline-block mb-6"
              >
                <h1 className="text-6xl md:text-7xl font-bold bg-gradient-to-r from-ted-red via-white to-ted-red bg-clip-text text-transparent mb-4">
                  TEDx Regional Workshop: Jordan
                </h1>
              </motion.div>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="text-xl text-gray-700 max-w-4xl mx-auto leading-relaxed"
              >
                Greetings TEDx organizers of Jordan! 🎉 The TEDxAmman team is thrilled to invite you to the
                <span className="text-ted-red font-semibold"> exclusive Regional Workshop</span>, a magical evening designed
                specifically for TEDx organizers from across Jordan. This isn't just a workshop, it's a
                <span className="text-gray-900 font-semibold"> celebration of ideas</span>, a chance to connect face-to-face
                with fellow visionaries, share experiences, swap brilliant ideas, and spark collaborations that could
                shape the future of TEDx in our region.
              </motion.p>
            </motion.div>

            {/* Special Announcement */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mb-12"
            >
              <div className="relative overflow-hidden rounded-2xl border border-ted-red/40 bg-gradient-to-r from-ted-red/20 via-ted-red/10 to-transparent p-6 text-center backdrop-blur-lg">
                <motion.div
                  animate={{ x: ['-10%', '110%'] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                  className="pointer-events-none absolute inset-y-0 -left-1/4 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-12"
                />
                <h3 className="text-2xl md:text-3xl font-extrabold text-gray-900">
                  Will Davis (Director of TEDx) is coming to town!
                </h3>
                <p className="mt-2 text-gray-700 max-w-3xl mx-auto">
                  Get ready for an exclusive peek into what's next-Will will share the future of
                  <span className="text-ted-red font-semibold"> TED</span> and
                  <span className="text-ted-red font-semibold"> TEDx</span>, and answer your burning questions.
                </p>
              </div>
            </motion.div>

            {/* Event Details Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16"
            >
              <motion.div
                whileHover={{ scale: 1.05, y: -5 }}
                className="bg-white/5 backdrop-blur-md rounded-2xl p-8 border border-white/10 hover:border-ted-red/50 transition-all duration-300"
              >
                <div className="text-center">
                  <motion.div
                    animate={{ rotate: [0, 360] }}
                    transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                    className="inline-flex items-center justify-center w-16 h-16 bg-ted-red/20 rounded-full mb-4"
                  >
                    <FiCalendar className="text-3xl text-ted-red" />
                  </motion.div>
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Date & Time</h3>
                  <p className="text-gray-700">{gatheringDateLabel}</p>
                  <p className="text-ted-red font-semibold">6:30 PM – 9:30 PM</p>
                  <p className="text-sm text-gray-600">(GMT+3 / Amman Time)</p>
                </div>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.05, y: -5 }}
                className="bg-white/5 backdrop-blur-md rounded-2xl p-8 border border-white/10 hover:border-gray-400/50 transition-all duration-300"
              >
                <div className="text-center">
                  <motion.div
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="inline-flex items-center justify-center w-16 h-16 bg-gray-500/20 rounded-full mb-4"
                  >
                    <FiMapPin className="text-3xl text-gray-600" />
                  </motion.div>
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Venue</h3>
                  <p className="text-gray-700">Friendship Auditorium</p>
                  <p className="text-gray-600 font-semibold">Princess Sumaya University for Technology</p>
                  <p className="text-sm text-gray-600">Amman, Jordan</p>
                </div>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.05, y: -5 }}
                className="bg-white/5 backdrop-blur-md rounded-2xl p-8 border border-white/10 hover:border-ted-red/50 transition-all duration-300"
              >
                <div className="text-center">
                  <motion.div
                    animate={{
                      scale: [1, 1.1, 1],
                      opacity: [0.7, 1, 0.7],
                    }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    className="inline-flex items-center justify-center w-16 h-16 bg-ted-red/20 rounded-full mb-4"
                  >
                    <FiMail className="text-3xl text-ted-red" />
                  </motion.div>
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">Contact</h3>
                  <p className="text-gray-700">Point of Contact</p>
                  <p className="text-ted-red font-semibold">gathering@TEDxAmman.org</p>
                  <p className="text-sm text-gray-600">Registration Fee: Free</p>
                </div>
              </motion.div>
            </motion.div>

            {/* Highlights Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="mb-16"
            >
              <h2 className="text-4xl font-bold text-center text-gray-900 mb-12">
                Why You Shouldn't Miss This Experience! ✨
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <motion.div
                  whileHover={{ scale: 1.05, rotateY: 5 }}
                  className="bg-gradient-to-br from-ted-red/20 to-ted-red/30 backdrop-blur-lg rounded-2xl p-6 border border-ted-red/30 hover:border-ted-red/60 transition-all duration-300"
                >
                  <div className="text-center">
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                      className="inline-flex items-center justify-center w-12 h-12 bg-ted-red/30 rounded-full mb-4"
                    >
                      <FiCoffee className="text-2xl text-ted-red" />
                    </motion.div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Delicious Dinner</h3>
                    <p className="text-gray-700 text-sm">Savor a gourmet meal while engaging in inspiring conversations about big ideas</p>
                  </div>
                </motion.div>

                <motion.div
                  whileHover={{ scale: 1.05, rotateY: 5 }}
                  className="bg-gradient-to-br from-gray-500/20 to-gray-600/20 backdrop-blur-lg rounded-2xl p-6 border border-gray-400/30 hover:border-gray-400/60 transition-all duration-300"
                >
                  <div className="text-center">
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                      className="inline-flex items-center justify-center w-12 h-12 bg-gray-500/30 rounded-full mb-4"
                    >
                      <FiUsers className="text-2xl text-gray-600" />
                    </motion.div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Meet the Teams</h3>
                    <p className="text-gray-700 text-sm">Connect with TEDx organizers from all over Jordan in one vibrant room</p>
                  </div>
                </motion.div>

                <motion.div
                  whileHover={{ scale: 1.05, rotateY: 5 }}
                  className="bg-gradient-to-br from-ted-red/15 to-ted-red/25 backdrop-blur-lg rounded-2xl p-6 border border-ted-red/20 hover:border-ted-red/50 transition-all duration-300"
                >
                  <div className="text-center">
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                      className="inline-flex items-center justify-center w-12 h-12 bg-ted-red/25 rounded-full mb-4"
                    >
                      <FiZap className="text-2xl text-ted-red" />
                    </motion.div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Lightning Talks</h3>
                    <p className="text-gray-700 text-sm">Hear rapid-fire insights from organizers about their proudest moments</p>
                  </div>
                </motion.div>

                <motion.div
                  whileHover={{ scale: 1.05, rotateY: 5 }}
                  className="bg-gradient-to-br from-gray-600/20 to-gray-700/20 backdrop-blur-lg rounded-2xl p-6 border border-gray-500/30 hover:border-gray-500/60 transition-all duration-300"
                >
                  <div className="text-center">
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
                      className="inline-flex items-center justify-center w-12 h-12 bg-gray-600/30 rounded-full mb-4"
                    >
                      <FiMessageCircle className="text-2xl text-gray-600" />
                    </motion.div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Group Breakouts</h3>
                    <p className="text-gray-700 text-sm">Dive into focused discussions on key challenges and opportunities</p>
                  </div>
                </motion.div>
              </div>
            </motion.div>

            {/* Interactive Sessions Section */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="mb-16"
            >
              <h2 className="text-4xl font-bold text-center text-gray-900 mb-8">
                Interactive Sessions & Topics 🚀
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  className="bg-white/80 backdrop-blur-lg rounded-2xl p-8 border border-gray-200"
                >
                  <h3 className="text-2xl font-bold text-ted-red mb-4 flex items-center gap-3">
                    <FiMic className="text-3xl" />
                    Strategic Sessions
                  </h3>
                  <ul className="space-y-3 text-gray-700">
                    <li className="flex items-start gap-2">
                      <FiStar className="text-ted-red mt-1 flex-shrink-0" />
                      <span>Hear from Will Davis about the future of TED and recent innovations across TEDx platforms</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <FiStar className="text-ted-red mt-1 flex-shrink-0" />
                      <span>Creative approaches to audience engagement pre, during, and post-event</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <FiStar className="text-ted-red mt-1 flex-shrink-0" />
                      <span>Ticketing strategies and managing demand</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <FiStar className="text-ted-red mt-1 flex-shrink-0" />
                      <span>Sponsorship best practices and maintaining sponsor relationships</span>
                    </li>
                  </ul>
                </motion.div>

                <motion.div
                  whileHover={{ scale: 1.02 }}
                  className="bg-white/80 backdrop-blur-lg rounded-2xl p-8 border border-gray-200"
                >
                  <h3 className="text-2xl font-bold text-gray-600 mb-4 flex items-center gap-3">
                    <FiGlobe className="text-3xl" />
                    Creative Workshops
                  </h3>
                  <ul className="space-y-3 text-gray-700">
                    <li className="flex items-start gap-2">
                      <FiStar className="text-gray-600 mt-1 flex-shrink-0" />
                      <span>Volunteer management and team motivation</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <FiStar className="text-gray-600 mt-1 flex-shrink-0" />
                      <span>Speaker curation and coaching techniques</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <FiStar className="text-gray-600 mt-1 flex-shrink-0" />
                      <span>Sharing successful case studies from local TEDx events</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <FiStar className="text-gray-600 mt-1 flex-shrink-0" />
                      <span>Lightning talks highlighting innovative ideas and unique challenges</span>
                    </li>
                  </ul>
                </motion.div>
              </div>
            </motion.div>

            {/* Registration Form */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.0 }}
              className="max-w-4xl mx-auto"
            >
              <div className="bg-white/5 backdrop-blur-md rounded-3xl shadow-2xl overflow-hidden border border-gray-300">
                <div className="bg-gradient-to-r from-ted-red to-red-600 p-8 text-center relative overflow-hidden">
                  <motion.div
                    animate={{
                      scale: [1, 1.1, 1],
                      rotate: [0, 5, 0],
                    }}
                    transition={{
                      duration: 3,
                      repeat: Infinity,
                      ease: "easeInOut"
                    }}
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent transform -skew-x-12"
                  />
                  <div className="relative z-10">
                    <h2 className="text-3xl font-bold text-gray-900 mb-2">
                      Register for Free
                    </h2>
                    <p className="text-red-100">
                      Exclusive registration for TEDx organizers in Jordan
                    </p>
                  </div>
                </div>

                <form
                  name="tedx-workshop-registration"
                  method="POST"
                  data-netlify="true"
                  netlify-honeypot="bot-field"
                  className="p-8 space-y-8"
                >
                  <input type="hidden" name="form-name" value="tedx-workshop-registration" />
                  <input type="hidden" name="bot-field" />

                  {/* Personal Information */}
                  <div className="space-y-6">
                    <h3 className="text-2xl font-bold flex items-center gap-3 text-gray-900">
                      <FiUser className="text-ted-red" />
                      Personal Information
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          name="fullName"
                          required
                          className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white placeholder-gray-300 focus:ring-2 focus:ring-ted-red focus:border-ted-red transition-all duration-200"
                          placeholder="Your full name"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          name="phone"
                          required
                          className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white placeholder-gray-300 focus:ring-2 focus:ring-ted-red focus:border-ted-red transition-all duration-200"
                          placeholder="+962 7X XXX XXXX"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2 text-gray-700">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        name="email"
                        required
                        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white placeholder-gray-300 focus:ring-2 focus:ring-red-400 focus:border-red-400 transition-all duration-200"
                        placeholder="your.email@example.com"
                      />
                    </div>
                  </div>

                  {/* TEDx Event Information */}
                  <div className="space-y-6">
                    <h3 className="text-2xl font-bold flex items-center gap-3 text-gray-900">
                      <FiAward className="text-ted-red" />
                      Your TEDx Event Information
                    </h3>

                    <div>
                      <label className="block text-sm font-medium mb-2 text-gray-700">
                        Your TEDx Event Name *
                      </label>
                      <input
                        type="text"
                        name="tedxEvent"
                        value={tedxEvent}
                        onChange={(e) => setTedxEvent(e.target.value)}
                        required
                        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white placeholder-gray-300 focus:ring-2 focus:ring-red-400 focus:border-red-400 transition-all duration-200"
                        placeholder="e.g., TEDxAmman, TEDxZarqa, TEDxIrbid"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Your Role at the Event *
                        </label>
                        <select
                          name="role"
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                          required
                          className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white focus:ring-2 focus:ring-red-400 focus:border-red-400 transition-all duration-200"
                        >
                          <option value="">Select your role</option>
                          {roles.map((roleOption) => (
                            <option key={roleOption} value={roleOption} className="bg-gray-800">
                              {roleOption}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2 text-gray-700">
                          Year Organized *
                        </label>
                        <select
                          name="year"
                          value={year}
                          onChange={(e) => setYear(e.target.value)}
                          required
                          className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white focus:ring-2 focus:ring-red-400 focus:border-red-400 transition-all duration-200"
                        >
                          <option value="">Select year</option>
                          {years.map((yearOption) => (
                            <option key={yearOption} value={yearOption} className="bg-gray-800">
                              {yearOption}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Additional Information */}
                  <div className="space-y-6">
                    <h3 className="text-2xl font-bold flex items-center gap-3 text-gray-900">
                      <FiMessageCircle className="text-ted-red" />
                      Additional Information
                    </h3>

                    <div>
                      <label className="block text-sm font-medium mb-2 text-gray-700">
                        Topics of Interest
                      </label>
                      <textarea
                        name="interests"
                        rows={3}
                        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white placeholder-gray-300 focus:ring-2 focus:ring-red-400 focus:border-red-400 transition-all duration-200"
                        placeholder="What specific topics would you like to discuss or learn more about?"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2 text-gray-700">
                        Dietary Restrictions (if any)
                      </label>
                      <textarea
                        name="dietaryRestrictions"
                        rows={2}
                        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-white placeholder-gray-300 focus:ring-2 focus:ring-red-400 focus:border-red-400 transition-all duration-200"
                        placeholder="Any dietary restrictions or preferences for the dinner?"
                      />
                    </div>
                  </div>

                  {/* Important Notice */}
                  <div className="bg-gradient-to-r from-ted-red/20 to-gray-500/20 border border-ted-red/30 rounded-xl p-6">
                    <div className="flex items-start space-x-3">
                      <FiHeart className="text-2xl text-ted-red mt-1 flex-shrink-0" />
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-2">Important Information</h4>
                        <ul className="text-gray-700 text-sm space-y-1">
                          <li>• Hosted in Arabic, with English support where needed</li>
                          <li>• Delicious dinner provided (no cost to attend)</li>
                          <li>• Registration fee: Free (let's keep the focus on connection and shared wisdom)</li>
                          <li>• We can't wait to welcome you to Amman for an evening of collaboration, inspiration, and genuine connection</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-6">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="submit"
                      className="w-full bg-gradient-to-r from-red-500 to-red-600 text-gray-900 px-8 py-4 rounded-xl font-bold text-lg hover:from-red-600 hover:to-red-700
                               transition-all duration-300 shadow-lg hover:shadow-xl relative overflow-hidden group"
                    >
                      <motion.div
                        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-1000"
                      />
                      <span className="relative z-10">Register for TEDx Regional Workshop: Jordan
                      </span>
                    </motion.button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        </div >
      </div >
    </>
  );

};

export default Gathering;
