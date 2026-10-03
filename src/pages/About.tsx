import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiUsers, FiGlobe, FiAward } from 'react-icons/fi';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';

import heroBg from '../assets/venue_night_2.jpg?optimized';

export default function About() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings);

  return (
    <>
      <SEO title="About TEDxAmman - Where Ideas Meet History" description="Learn about TEDxAmman, the largest independently organized TEDx event in the MENA region. 4,000+ attendees, world-class speakers, at the historic Roman Theater in Amman." />
      <div className="bg-white min-h-screen font-sans text-gray-800 pb-24 overflow-x-hidden">

        {/* ─── 1. Hero Section ─── */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 z-0">
            <img
              src={heroBg}
              alt="TEDxAmman at Roman Theater"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/50 to-black/90" />
          </div>

          <div className="relative z-10 text-center px-6 max-w-4xl mx-auto flex flex-col items-center mt-20">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="inline-flex flex-row items-center gap-2 px-6 py-2 rounded-full bg-black/60 backdrop-blur-md border border-ted-red/50 text-white text-sm md:text-base font-semibold tracking-wide mb-6 shadow-2xl"
            >
              <span className="w-2 h-2 rounded-full bg-ted-red animate-pulse" />
              TEDxAmman -Largest in MENA
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-5xl md:text-7xl font-bold text-white mb-4 drop-shadow-[0_10px_35px_rgba(0,0,0,0.8)] tracking-tight"
            >
              About <span className="text-ted-red">TEDx</span>Amman
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.2 }}
              className="text-lg md:text-2xl text-white font-light max-w-2xl leading-relaxed mb-10"
            >
              Where Ideas Meet History
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-6 text-sm md:text-base text-white"
            >
              <div className="flex items-center gap-2">
                <FiUsers className="text-ted-red w-5 h-5" />
                <span>4,000+ Attendees</span>
              </div>
              <div className="flex items-center gap-2">
                <FiGlobe className="text-ted-red w-5 h-5" />
                <span>Largest in MENA</span>
              </div>
              <div className="flex items-center gap-2">
                <FiAward className="text-ted-red w-5 h-5" />
                <span>Global Recognition</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─── 2. The Power of Why ─── */}
        <section className="py-20 md:py-24 bg-white relative">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red to-transparent" />
          <div className="max-w-4xl mx-auto px-6 text-center">
            {/* Target icon above heading */}
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-8 border border-red-100">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </div>

            <h2 className="text-4xl md:text-5xl font-bold mb-12">
              The Power of <span className="text-ted-red">Why</span>
            </h2>

            <div className="bg-ted-red/10 border-l-4 border-ted-red p-8 md:p-10 rounded-lg text-left mb-10 backdrop-blur-sm">
              <p className="text-gray-700 text-lg md:text-xl font-medium mb-6">
                Behind every decision, breakthrough, or change lies one simple but profound question: <span className="font-bold">Why?</span>
              </p>
              <p className="text-gray-600 text-base md:text-lg leading-relaxed">
                This question drives us to look closer, think deeper, and understand better. It's what pushes us to challenge what we know, to step into the unfamiliar, and to uncover the unknown. "Why?" isn't just curiosity, it's a force that moves us forward, sparking ideas, motivating action, and creating connections.
              </p>
            </div>

            <div className="text-left">
              <p className="text-gray-600 text-base md:text-lg leading-relaxed">
                Through personal stories and shared experiences, we will explore how asking "Why?" shapes our lives, redefines what's possible, and builds our future.
              </p>
            </div>
          </div>
        </section>

        {/* ─── 3. Stats Row ─── */}
        <section className="py-10 bg-gray-50">
          <div className="max-w-5xl mx-auto px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Stat 1 */}
              <div className="bg-white rounded-3xl p-10 text-center border border-gray-200 hover:border-ted-red/30 hover:-translate-y-1 transition-all duration-300 shadow-sm hover:shadow-xl">
                <FiUsers className="w-10 h-10 text-ted-red mx-auto mb-6" />
                <div className="text-5xl font-black text-ted-red mb-3">4,000+</div>
                <div className="text-base text-gray-500 font-medium">Expected Attendees</div>
              </div>

              {/* Stat 2 */}
              <div className="bg-white rounded-3xl p-10 text-center border border-gray-200 hover:border-ted-red/30 hover:-translate-y-1 transition-all duration-300 shadow-sm hover:shadow-xl">
                <FiGlobe className="w-10 h-10 text-ted-red mx-auto mb-6" />
                <div className="text-5xl font-black text-ted-red mb-3">2,000+</div>
                <div className="text-base text-gray-600 font-medium">Years of History</div>
              </div>

              {/* Stat 3 */}
              <div className="bg-white rounded-3xl p-10 text-center border border-gray-200 hover:border-ted-red/30 hover:-translate-y-1 transition-all duration-300 shadow-sm hover:shadow-xl">
                <FiAward className="w-10 h-10 text-ted-red mx-auto mb-6" />
                <div className="text-5xl font-black text-ted-red mb-3 tracking-tight">Global</div>
                <div className="text-base text-gray-600 font-medium">Speaker Lineup</div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── 4. The First TEDxAmman ─── */}
        <section className="py-20 md:py-24 bg-white">
          <div className="max-w-4xl mx-auto px-6 text-center">
            <h2 className="text-4xl md:text-5xl font-bold mb-10">
              The First <span className="text-ted-red">TEDxAmman</span>
            </h2>

            <div className="bg-white rounded-3xl p-8 md:p-12 border border-gray-200 hover:border-ted-red/20 text-left shadow-sm hover:shadow-xl transition-all duration-300">
              <p className="text-gray-600 text-lg leading-relaxed mb-6">
                In 2025, we proudly hosted the inaugural TEDxAmman event, marking a historic moment for our city. With more than 4,000 attendees at the iconic Roman Theater - a 2,000-year-old UNESCO World Heritage site - this groundbreaking gathering featured a remarkable lineup of 14 globally recognized speakers, carefully chosen to bring diverse perspectives and transformative ideas to our stage.
              </p>
              <p className="text-gray-600 text-lg leading-relaxed mb-6">
                The event was distinguished by hosting the <strong className="text-gray-900">TEDx Global Idea Search</strong> - one of only nine worldwide - where one of our speakers was selected as an official speaker at <strong className="text-gray-900">TED 2026 in Vancouver</strong>, a historic first for any TEDx event in the MENA region.
              </p>
              <p className="text-gray-600 text-lg leading-relaxed">
                Now, we're preparing for an even bigger return for TEDxAmman {conferenceYear} (<strong className="text-ted-red">{conferenceDateLabel}</strong>), with an expanded speaker lineup, enhanced production, and the same iconic venue that captivated the world.
              </p>
            </div>
          </div>
        </section>

        {/* ─── 5. Venue of Historical Significance ─── */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold">
                A Venue of <span className="text-ted-red">Historical Significance</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
              >
                <img
                  src={heroBg}
                  alt="Roman Theatre"
                  className="w-full aspect-[4/3] object-cover rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.08)] border border-gray-200"
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="flex flex-col justify-center space-y-8 text-gray-600 text-lg leading-relaxed"
              >
                <p>
                  The choice of the Roman Theater as our venue is no coincidence. This ancient amphitheater, which has stood for nearly two millennia, represents the perfect fusion of past and future. Just as this historic venue once hosted important gatherings that shaped society, it will now serve as the backdrop for ideas that will shape our future.
                </p>
                <p>
                  The theater's remarkable acoustics and grand architecture will amplify not just the voices of our speakers, but the impact of their ideas. In this space where history meets innovation, we'll create an unforgettable experience that honors our rich heritage while embracing the possibilities of tomorrow.
                </p>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ─── 6. What is TEDx? ─── */}
        <section className="py-20 md:py-32 bg-white">
          <div className="max-w-5xl mx-auto px-6 text-center">
            <h2 className="text-4xl md:text-5xl font-bold mb-12">
              What is <span className="text-ted-red">TEDx</span>?
            </h2>

            <div className="bg-white rounded-[2rem] p-10 md:p-14 border border-gray-200 text-left space-y-8 relative z-10 overflow-hidden group shadow-sm hover:shadow-xl hover:border-ted-red/20 transition-all duration-500">
              <div className="absolute top-0 right-0 w-80 h-80 bg-ted-red/5 rounded-full blur-3xl -mx-20 -my-20 -z-10 group-hover:bg-ted-red/10 transition-colors duration-500" />
              <p className="text-gray-600 text-lg leading-relaxed">
                In the spirit of discovering and spreading ideas, TED has created a program called TEDx. TEDx is a program of local, self-organized events that bring people together to share a TED-like experience. Our event is called TEDxAmman, where x = independently organized TED event. At our TEDxAmman event, TED Talks video and live speakers will combine to spark deep discussion and connection in a small group. The TED Conference provides general guidance for the TEDx program, but individual TEDx events, including ours, are self-organized. (Subject to certain rules and regulations.)
              </p>
            </div>
          </div>
        </section>

        {/* ─── 7. About TED ─── */}
        <section className="py-20 md:py-32 bg-gray-50 border-t border-gray-100">
          <div className="max-w-6xl mx-auto px-6 text-center">
            <h2 className="text-4xl md:text-5xl font-bold mb-12">
              About <span className="text-ted-red">TED</span>
            </h2>

            <div className="bg-white rounded-[2.5rem] p-10 md:p-16 border border-gray-200 text-left space-y-8 relative z-10 overflow-hidden group transition-all duration-500 hover:border-ted-red/20 shadow-sm hover:shadow-xl">
              <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-ted-red/5 rounded-full blur-[80px] -mx-40 -my-40 -z-10 group-hover:bg-ted-red/10 transition-colors duration-700" />
              <p className="text-gray-600 text-base md:text-lg leading-relaxed">
                TED is a nonprofit, nonpartisan organization dedicated to discovering, debating and spreading ideas that spark conversation, deepen understanding and drive meaningful change. Our organization is devoted to curiosity, reason, wonder and the pursuit of knowledge, without an agenda. We welcome people from every discipline and culture who seek a deeper understanding of the world and connection with others, and we invite everyone to engage with ideas and activate them in your community.
              </p>
              <p className="text-gray-600 text-base md:text-lg leading-relaxed">
                TED began in 1984 as a conference where Technology, Entertainment and Design converged, but today it spans a multitude of worldwide communities and initiatives exploring everything from science and business to education, arts and global issues. In addition to the TED Talks curated from our annual conferences and published on TED.com, we produce original podcasts, short video series, animated educational lessons (TED-Ed) and TV programs that are translated into more than 100 languages and distributed via partnerships around the world.
              </p>
              <p className="text-gray-600 text-base md:text-lg leading-relaxed">
                Each year, thousands of independently run TEDx events bring people together to share ideas and bridge divides in communities on every continent. Through the Audacious Project, TED has helped catalyze more than $3 billion in funding for projects that seek to make the world more beautiful, sustainable and just. In 2020, TED launched Countdown, an initiative to accelerate solutions to the climate crisis and mobilize a movement for a net-zero future, and in 2023 TED launched TED Democracy to spark a new kind of conversation focused on realistic pathways towards a more vibrant and equitable future.
              </p>
            </div>
          </div>
        </section>

      </div>
    </>
  );
}
