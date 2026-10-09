import { PILLAR_DETAILS } from '../content/conference2027';
import React from 'react';
import SponsorCallRequest from '../components/SponsorCallRequest';
import './Sponsors.css';
import { motion } from 'framer-motion';
import { FiClock, FiUsers, FiGlobe, FiAward } from 'react-icons/fi';

import ingotLogo from '../assets/ingot.png?optimized';
import psutLogo from '../assets/psut.png?optimized';
import smartLogo from '../assets/smart_logo_horizontal_regular_p_rgb.png?optimized';
import mercedesLogo from '../assets/mercedes.png?optimized';
import jeenyLogo from '../assets/jeeny.jpg?optimized';
import almamlakaLogo from '../assets/almamlaka-tv-logo-png_seeklogo-615668.png?optimized';
import signiaLogo from '../assets/signiaamman.jpg?optimized';
import uncleOsakaLogo from '../assets/uncleosaka.png?optimized';
import quillLogo from '../assets/quill-dga4d77-.png?optimized';
import sponsorHero from '../assets/hero_venue.jpg?optimized';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, getActivePillars, isPlanned2027Conference, useSiteSettings } from '../context/SiteSettingsContext';

export default function Sponsors() {
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const conferenceDateLabel = formatConferenceDate(settings, { month: 'long', day: 'numeric', year: 'numeric' });
  const planned = isPlanned2027Conference(settings);
  const sponsorshipSubject = `Sponsorship Inquiry - TEDxAmman ${conferenceYear}`;

  return (
    <>
      <SEO title="Our Sponsors & Partners - TEDxAmman" description="Meet the sponsors and partners who make TEDxAmman possible. Join leading organizations supporting Ideas Change Everything." />
      <div className="sponsors-page bg-[#0a0a0a] font-sans text-gray-100 overflow-x-hidden">

        {/* ═══════════════════════════════════════════════════════════════
          2026 PARTNERSHIP HERO
          ═══════════════════════════════════════════════════════════════ */}
        <section className="sponsors-hero relative min-h-[100dvh] flex flex-col items-center justify-center text-center px-6 bg-[#0a0a0a] text-white overflow-hidden">
          {/* Background Image */}
          <div className="absolute inset-0 w-full h-full">
            <img src={sponsorHero} alt="TEDxAmman Venue" className="w-full h-full object-cover opacity-30" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0a]/50 via-[#0a0a0a]/80 to-[#0a0a0a]" />
          </div>

          {/* Decorative glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-ted-red/20 blur-[200px] pointer-events-none" />

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="relative z-10 inline-flex items-center gap-2 text-white text-sm font-medium mb-8"
          >
            <FiGlobe className="w-4 h-4 text-ted-red" />
            {conferenceDateLabel} · {settings.statusSponsorships === 'OPEN' ? 'Partnership enquiries open' : 'Partnership information'}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="relative z-10 text-5xl md:text-7xl font-bold mb-6 tracking-tight text-white"
          >
            Partner With <span className="bg-clip-text text-transparent bg-gradient-to-r from-ted-red to-red-500">TEDxAmman</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative z-10 text-lg md:text-xl text-gray-400 font-light max-w-2xl leading-relaxed mb-10"
          >
            {planned ? 'Partner with the largest TEDx conference in MENA. Connect your work with BEYOND WHY: youth, technology and community. Our developing 2027 conference plans to welcome 4,000+ attendees across three spaces in downtown Amman.' : 'Connect your organization with ideas and conversations at TEDxAmman. Explore partnership opportunities for the upcoming conference.'}
          </motion.p>

          {/* Stats row */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="sponsors-hero-stats relative z-10 flex flex-wrap items-center justify-center gap-6 mb-12"
          >
            {[
              { icon: FiUsers, label: planned ? '4,000+ expected attendees' : '4,000+ attendees in 2025' },
              { icon: FiGlobe, label: 'Three conference pillars' },
              { icon: FiAward, label: '2025 Global Idea Search host' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2 text-sm text-gray-300">
                <item.icon className="text-ted-red w-4 h-4" />
                <span>{item.label}</span>
              </div>
            ))}
          </motion.div>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="relative z-10 flex flex-wrap items-center justify-center gap-4"
          >
            <a
              href={`mailto:sponsorship@tedxamman.org?subject=${encodeURIComponent(sponsorshipSubject)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ted-action flex items-center gap-2 px-8 py-3.5 bg-ted-red hover:bg-[#e62b1e]/90 text-white rounded-full font-semibold transition-all duration-300 shadow-[0_10px_30px_rgba(230,43,30,0.3)] hover:shadow-[0_15px_40px_rgba(230,43,30,0.4)] hover:-translate-y-0.5"
            >
              <span className="ted-action-label">Become a {conferenceYear} Partner</span>
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </a>
            <a
              href="#legacy"
              className="ted-action flex items-center gap-2 px-8 py-3.5 bg-transparent border border-gray-600 hover:border-gray-400 text-gray-300 hover:text-white rounded-full font-semibold transition-colors duration-300"
            >
              <span className="ted-action-label">View 2025 Partners</span>
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </a>
            <SponsorCallRequest />
          </motion.div>
        </section>

        {planned && <section className="sponsors-collaboration bg-white text-zinc-950 px-6 py-20"><div className="max-w-6xl mx-auto"><p className="text-ted-red text-sm font-bold uppercase tracking-[0.15em]">Potential collaboration</p><h2 className="mt-4 text-4xl font-bold tracking-tight">A purpose for every partnership.</h2><p className="mt-5 max-w-3xl text-zinc-600 leading-relaxed">Help create conversations, practical experiences and lasting community connections. These are proposed collaboration areas; organizations are not being presented as confirmed 2027 partners.</p><div className="grid gap-10 lg:grid-cols-3 mt-12">{getActivePillars(settings).map(pillar => <article key={pillar.id} className="border-t border-zinc-300 pt-6"><h3 className="text-xl font-black">{pillar.title}</h3><p className="mt-4 text-zinc-600 leading-relaxed">{pillar.description}</p><h4 className="mt-6 font-bold">Potential collaborators</h4><p className="mt-2 text-zinc-600">{PILLAR_DETAILS[pillar.id].partners}.</p></article>)}</div></div></section>}

        {/* ═══════════════════════════════════════════════════════════════
          2026 SPONSORSHIP TIERS
          ═══════════════════════════════════════════════════════════════ */}
        {!planned && (
        <section className="sponsors-section py-24 bg-white border-t border-gray-100 relative">
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red to-transparent" />
          <div className="max-w-6xl mx-auto px-6">
            <div className="sponsors-section-heading text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
                {conferenceYear} Partnership <span className="text-ted-red">Tiers</span>
              </h2>
              <p className="text-lg text-gray-500 max-w-2xl mx-auto">
                Premium opportunities to position your brand at the forefront of innovation in the MENA region.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
              {[
                {
                  tier: 'VIP Premium', num: '01', spots: '1 Spot Available',
                  accent: 'from-yellow-400 to-amber-500', border: 'border-yellow-400/50',
                  glow: 'hover:shadow-[0_20px_60px_rgba(245,158,11,0.18)]',
                  badgeBg: 'bg-gradient-to-r from-yellow-400 to-amber-500', badgeText: 'Exclusive',
                  desc: 'The most prestigious sponsorship. Sole ownership of the highest visibility category at MENA\'s largest TEDx event.',
                  perks: ['Exclusive naming rights - "Presented by [Brand]"', 'Stage & screen branding throughout the event', 'VIP table for 10 at exclusive speakers\' dinner', 'Premium logo placement on all materials', '30-sec brand video during main program', 'Social media feature campaign (pre & post event)'],
                },
                {
                  tier: 'Industry Exclusive', num: '02', spots: 'Limited Spots',
                  accent: 'from-violet-500 to-indigo-500', border: 'border-violet-500/50',
                  glow: 'hover:shadow-[0_20px_60px_rgba(139,92,246,0.18)]',
                  badgeBg: 'bg-gradient-to-r from-violet-500 to-indigo-500', badgeText: 'Limited',
                  desc: `Own your industry category. Be the only brand from your sector associated with TEDxAmman ${conferenceYear}.`,
                  perks: ['Exclusive category ownership (no competitor brands)', 'Branded activation zone in the Roman Theater', 'Speaking opportunity or panel slot', 'VIP tickets (8 seats)', 'Logo on all digital & print assets', 'Dedicated email blast to attendee list'],
                },
                {
                  tier: 'Official Sponsor', num: '03', spots: 'Open',
                  accent: 'from-ted-red to-red-500', border: 'border-ted-red/50',
                  glow: 'hover:shadow-[0_20px_60px_rgba(230,43,30,0.18)]',
                  badgeBg: 'bg-gradient-to-r from-ted-red to-red-500', badgeText: 'Open',
                  desc: 'A core partnership that places your brand at the center of one of the region\'s most impactful events.',
                  perks: ['Prominent logo on stage backdrop & screens', 'Branded booth or activation at the venue', 'VIP tickets (6 seats)', 'Logo on website, social media & event app', 'Post-event recap video brand mention', 'Press release co-branding'],
                },
                {
                  tier: 'Supporting Sponsor', num: '04', spots: 'Open',
                  accent: 'from-sky-500 to-cyan-500', border: 'border-sky-500/50',
                  glow: 'hover:shadow-[0_20px_60px_rgba(14,165,233,0.15)]',
                  badgeBg: 'bg-gradient-to-r from-sky-500 to-cyan-500', badgeText: 'Open',
                  desc: `Showcase your brand's commitment to ideas, innovation, and community at TEDxAmman ${conferenceYear}.`,
                  perks: ['Logo on event website & materials', 'Social media acknowledgement', 'VIP tickets (4 seats)', 'Brand mention in opening remarks', 'Digital goodie bag inclusion', 'Post-event thank you post'],
                },
              ].map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1, duration: 0.5 }}
                  whileHover={{ y: -6, transition: { duration: 0.3 } }}
                  className={`relative bg-white rounded-[2rem] border-2 ${item.border} ${item.glow} transition-all duration-500 overflow-hidden flex flex-col shadow-sm`}
                >
                  {/* Top gradient bar */}
                  <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${item.accent}`} />

                  <div className="p-8 flex flex-col h-full">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-6">
                      <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${item.accent} flex items-center justify-center shadow-lg`}>
                        <span className="text-white text-sm font-black tracking-tight">{item.num}</span>
                      </div>
                      <span className={`${item.badgeBg} text-white text-[10px] font-black px-3 py-1.5 rounded-full tracking-widest uppercase shadow-lg`}>
                        {item.badgeText}
                      </span>
                    </div>

                    <h3 className="text-2xl font-bold text-gray-900 mb-2">{item.tier}</h3>
                    <p className="text-[10px] font-bold tracking-[0.2em] text-gray-400 uppercase mb-4">{item.spots}</p>
                    <p className="text-gray-600 text-sm leading-relaxed mb-6 border-b border-gray-100 pb-6">{item.desc}</p>

                    {/* Perks */}
                    <ul className="space-y-2.5 flex-grow mb-8">
                      {item.perks.map((perk, j) => (
                        <li key={j} className="flex items-start gap-2.5 text-sm text-gray-400">
                          <span className={`mt-0.5 w-4 h-4 rounded-full bg-gradient-to-br ${item.accent} flex-shrink-0 flex items-center justify-center`}>
                            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                          </span>
                          <span className="text-gray-700">{perk}</span>
                        </li>
                      ))}
                    </ul>

                    {/* CTA */}
                    <a
                      href={`mailto:sponsorship@tedxamman.org?subject=${encodeURIComponent(sponsorshipSubject)}`}
                      className={`block w-full py-3.5 rounded-xl bg-gradient-to-r ${item.accent} text-white text-sm font-bold tracking-wider text-center transition-all duration-300 hover:opacity-90 shadow-lg`}
                    >
                      Inquire Now →
                    </a>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════
          2025 IMPACT BRIDGE - Proven Results → 2026 Opportunity
          ═══════════════════════════════════════════════════════════════ */}
        <section className="sponsors-impact sponsors-section py-24 bg-[#0a0a0a] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_50%,rgba(230,43,30,0.06),transparent_60%)] pointer-events-none" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/40 to-transparent" />

          <div className="max-w-6xl mx-auto px-6">
            {/* Section Header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="sponsors-section-heading text-center mb-16"
            >
              <div className="inline-flex items-center gap-2 text-xs font-bold text-ted-red uppercase mb-6">
                <FiAward className="w-3.5 h-3.5" />
                Proven Impact
              </div>
              <h2 className="text-4xl md:text-5xl font-black text-white mb-5">
                What Our 2025 Sponsors <span className="text-ted-red">Achieved</span>
              </h2>
              <p className="text-gray-400 text-lg max-w-2xl mx-auto leading-relaxed">
                The inaugural TEDxAmman wasn't just an event - it was a movement. Here's the measurable impact our partners gained.
              </p>
            </motion.div>

            {/* Impact Stats Grid */}
            <div className="sponsors-impact-stats grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-16">
              {[
                { stat: '4,000+', label: 'Live Attendees', sub: 'Sold-out capacity' },
                { stat: '14', label: 'World-Class Speakers', sub: 'Including TED Global finalists' },
                { stat: '200M+', label: 'Social Media Reach', sub: 'Organic impressions' },
                { stat: '15+', label: 'Countries Represented', sub: 'Global audience diversity' },
              ].map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1, duration: 0.5 }}
                  className="bg-white/[0.03] backdrop-blur-sm border border-white/[0.08] rounded-2xl p-6 text-center group hover:border-ted-red/30 transition-all duration-300"
                >
                  <div className="text-3xl md:text-4xl font-black text-ted-red mb-2 group-hover:scale-110 transition-transform duration-300">{item.stat}</div>
                  <div className="text-sm font-bold text-white mb-1">{item.label}</div>
                  <div className="text-[10px] text-gray-500 uppercase tracking-wider">{item.sub}</div>
                </motion.div>
              ))}
            </div>

            {/* Highlights */}
            <div className="sponsors-impact-highlights grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
              {[
                {
                  icon: '🌍',
                  title: 'TED Global Recognition',
                  desc: 'One of our 2025 Global Idea Search speakers was selected as an official speaker at TED 2026 in Vancouver.',
                },
                {
                  icon: '📺',
                  title: 'Media Coverage',
                  desc: 'Featured by Al Mamlaka TV, Jordan Times, and major regional outlets. Sponsors received extensive brand visibility across all media coverage.',
                },
                {
                  icon: '🎪',
                  title: 'Historic Amman Venue',
                  desc: 'The Roman Theatre brought the 2025 conference into a historic setting in downtown Amman.',
                },
              ].map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.15, duration: 0.5 }}
                  className="bg-white/[0.02] border border-white/[0.08] rounded-2xl p-8 hover:border-ted-red/20 transition-all duration-300"
                >
                  <div className="text-3xl mb-4">{item.icon}</div>
                  <h3 className="text-lg font-bold text-white mb-3">{item.title}</h3>
                  <p className="text-gray-400 text-sm leading-relaxed">{item.desc}</p>
                </motion.div>
              ))}
            </div>

            {/* Why 2026 is Even Bigger */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="sponsors-opportunity bg-gradient-to-r from-ted-red/10 via-ted-red/5 to-ted-red/10 border border-ted-red/20 rounded-2xl p-8 md:p-12 text-center"
            >
              <h3 className="text-2xl md:text-3xl font-black text-white mb-4">
                Why {conferenceYear} is an <span className="text-ted-red">Even Bigger</span> Opportunity
              </h3>
              <p className="text-gray-300 text-base max-w-3xl mx-auto leading-relaxed mb-8">
                After a sold-out inaugural conference, TEDxAmman {conferenceYear} has unprecedented demand. We're expecting expanded media partnerships,
                an even larger speaker lineup, and the global spotlight that comes with being <strong className="text-white">the proven #1 TEDx event in MENA</strong>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 mb-8">
                {[
                  '📈 Expanded Media Reach',
                  '🎤 Bigger Speaker Lineup',
                  '🌐 International Sponsor Interest',
                  '🏛️ Same Iconic Venue'
                ].map((item, i) => (
                  <span key={i} className="text-sm text-gray-300">
                    {item}
                  </span>
                ))}
              </div>
              <a
                href={`mailto:sponsorship@tedxamman.org?subject=${encodeURIComponent(sponsorshipSubject)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ted-action inline-flex items-center gap-2 px-10 py-4 bg-ted-red hover:bg-red-700 text-white rounded-full font-bold text-lg tracking-wide transition-all duration-300 shadow-[0_10px_30px_rgba(230,43,30,0.4)] hover:shadow-[0_16px_40px_rgba(230,43,30,0.5)] hover:-translate-y-1"
              >
                <span className="ted-action-label">Secure Your {conferenceYear} Partnership</span>
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
              </a>
            </motion.div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
          2025 ARCHIVE DIVIDER
          ═══════════════════════════════════════════════════════════════ */}
        <div id="legacy" className="sponsors-legacy pt-24 bg-gray-50 border-t-2 border-ted-red/20">
          <div className="max-w-4xl mx-auto px-6 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <div className="inline-flex items-center gap-2 text-xs font-bold text-gray-500 uppercase mb-6">
                <FiClock className="w-3.5 h-3.5 text-ted-red" />
                2025 Edition
              </div>
              <h2 className="text-4xl md:text-5xl font-black mb-5 text-gray-900">
                Our 2025 <span className="text-ted-red">Visionary Partners</span>
              </h2>
              <p className="text-gray-500 text-lg max-w-2xl mx-auto leading-relaxed">
                The brands that made the inaugural TEDxAmman a reality. Their vision and support proved the immense value of Ideas Change Everything.
              </p>
            </motion.div>
          </div>
        </div>

        {/* Main 2025 Partners Container */}
        <div id="partners" className="bg-gray-50">

          {/* 3. VIP Premium Sponsor */}
          <section className="sponsors-vip py-12 px-6 max-w-6xl mx-auto">
            <div className="flex items-center justify-center gap-4 mb-10">
              <div className="w-20 md:w-32 h-px bg-gradient-to-r from-transparent to-yellow-400" />
              <span className="text-xl md:text-2xl font-bold text-yellow-600">VIP Premium Sponsor</span>
              <div className="w-20 md:w-32 h-px bg-gradient-to-l from-transparent to-yellow-400" />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="relative bg-white rounded-[2rem] border border-amber-200 overflow-hidden shadow-[0_8px_40px_rgba(212,160,23,0.12)] hover:shadow-[0_16px_60px_rgba(212,160,23,0.22)] transition-all duration-500"
            >
              <div className="h-1.5 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500" />
              <div className="absolute top-1.5 right-0 bg-gradient-to-br from-amber-500 to-yellow-600 text-white text-xs font-black px-5 py-2.5 rounded-bl-2xl tracking-widest uppercase shadow-md">
                VIP PREMIUM
              </div>

              <div className="sponsors-vip-layout p-8 md:p-14 flex flex-col md:flex-row gap-10 md:gap-14 items-center">
                {/* Logo */}
                <div className="w-full md:w-1/3 flex-shrink-0">
                  <div className="sponsors-vip-logo bg-gray-50 border border-gray-100 w-full aspect-square rounded-2xl shadow-sm flex items-center justify-center p-8">
                    <img src={ingotLogo} alt="INGOT Financial Brokers" className="w-full h-auto max-w-[200px] object-contain" />
                  </div>
                </div>

                {/* Content */}
                <div className="w-full md:w-2/3 flex flex-col text-left space-y-5">
                  <div>
                    <span className="text-xs font-black tracking-[0.2em] text-amber-600 uppercase">VIP Premium Sponsor - 2025</span>
                    <h3 className="text-3xl md:text-4xl font-bold text-gray-900 mt-1">INGOT Financial Brokers</h3>
                  </div>
                  <p className="text-gray-600 text-base leading-relaxed">
                    A leading global financial services company committed to empowering investors and fostering financial literacy across the MENA region.
                  </p>
                  <blockquote className="border-l-4 border-amber-400 bg-amber-50 pl-5 py-4 pr-4 rounded-r-xl">
                    <p className="text-gray-700 italic leading-relaxed text-sm">"We are deeply honored to have INGOT Financial Brokers as our exclusive VIP Premium Sponsor. Your unwavering commitment to financial excellence and innovation perfectly aligns with our mission to spread ideas worth sharing."</p>
                  </blockquote>
                </div>
              </div>
            </motion.div>
          </section>

          <section className="sponsors-empty-category py-12 px-6 max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-4 mb-8">
              <div className="w-16 h-px bg-gradient-to-r from-transparent to-gray-300" />
              <h2 className="text-xl md:text-2xl font-bold text-gray-400 tracking-wide">Industry Exclusive</h2>
              <div className="w-16 h-px bg-gradient-to-l from-transparent to-gray-300" />
            </div>
            <div className="border-2 border-dashed border-gray-200 rounded-3xl p-10 py-14 bg-white text-center">
              <p className="text-gray-400 text-base italic">No Industry Exclusive Partners for TEDxAmman 2025.</p>
            </div>
          </section>

          {/* 5. Official Sponsors */}
          <section className="sponsors-partner-section py-16 px-6 max-w-6xl mx-auto">
            <div className="flex items-center justify-center gap-4 mb-10">
              <div className="w-20 md:w-32 h-px bg-gradient-to-r from-transparent to-ted-red" />
              <span className="text-xl md:text-2xl font-bold text-ted-red">Official Sponsors</span>
              <div className="w-20 md:w-32 h-px bg-gradient-to-l from-transparent to-ted-red" />
            </div>
            <p className="text-center text-gray-500 mb-14 -mt-8">Strategic Partnerships</p>

            <div className="sponsors-partner-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 auto-rows-fr">
              {/* PSUT */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                className="h-full group bg-white rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_12px_40px_rgba(230,43,30,0.10)] transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="sponsors-partner-logo w-full aspect-[16/7] bg-gray-50 border-b border-gray-100 flex items-center justify-center p-8">
                  <img src={psutLogo} alt="Princess Sumaya University for Technology (PSUT)" className="w-auto h-20 max-w-[80%] object-contain" />
                </div>
                <div className="sponsors-partner-content p-6 flex flex-col flex-grow">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Princess Sumaya University for Technology (PSUT)</h3>
                  <p className="text-ted-red text-xs font-black tracking-[0.18em] uppercase mb-3">Educational Partner</p>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed flex-grow">
                    Jordan's premier technology university, dedicated to advancing innovation and nurturing the next generation of tech leaders and entrepreneurs.
                  </p>
                  <blockquote className="border-l-3 border-ted-red bg-red-50 pl-4 py-3 pr-3 rounded-r-xl">
                    <p className="text-xs text-gray-600 italic leading-relaxed">
                      "Thank you, PSUT, for being our Educational Partner. Your commitment to technological advancement and academic excellence enriches our event with cutting-edge insights and inspires the next generation of innovators to think boldly and act purposefully."
                    </p>
                  </blockquote>
                </div>
              </motion.div>

              {/* Mercedes */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}
                className="h-full group bg-white rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_12px_40px_rgba(230,43,30,0.10)] transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="sponsors-partner-logo w-full aspect-[16/7] bg-gray-50 border-b border-gray-100 flex items-center justify-center p-8">
                  <img src={mercedesLogo} alt="Mercedes-Benz by T. Gargour & Fils" className="w-auto h-20 max-w-[80%] object-contain" />
                </div>
                <div className="sponsors-partner-content p-6 flex flex-col flex-grow">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Mercedes-Benz by T. Gargour & Fils</h3>
                  <p className="text-ted-red text-xs font-black tracking-[0.18em] uppercase mb-3">Automotive Sponsor</p>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed flex-grow">
                    Leading automotive excellence in Jordan, representing the pinnacle of luxury, innovation, and engineering precision.
                  </p>
                  <blockquote className="border-l-3 border-ted-red bg-red-50 pl-4 py-3 pr-3 rounded-r-xl">
                    <p className="text-xs text-gray-600 italic leading-relaxed">
                      "We are grateful to Mercedes-Benz by T. Gargour & Fils for their partnership. Your legacy of automotive excellence and innovation mirrors our commitment to delivering exceptional experiences and driving forward with purpose and precision."
                    </p>
                  </blockquote>
                </div>
              </motion.div>

              {/* Signia */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 }}
                className="h-full group bg-white rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_12px_40px_rgba(230,43,30,0.10)] transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="sponsors-partner-logo w-full aspect-[16/7] bg-gray-50 border-b border-gray-100 flex items-center justify-center p-8">
                  <img src={signiaLogo} alt="Signia by Hilton Amman" className="w-auto h-20 max-w-[80%] object-contain" />
                </div>
                <div className="sponsors-partner-content p-6 flex flex-col flex-grow">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Signia by Hilton Amman</h3>
                  <p className="text-ted-red text-xs font-black tracking-[0.18em] uppercase mb-3">Hospitality Partner</p>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed flex-grow">
                    Luxury hospitality redefined, offering world-class accommodations and exceptional service in the heart of Amman.
                  </p>
                  <blockquote className="border-l-3 border-ted-red bg-red-50 pl-4 py-3 pr-3 rounded-r-xl">
                    <p className="text-xs text-gray-600 italic leading-relaxed">
                      "We extend our deepest appreciation to Signia by Hilton Amman for their exceptional hospitality partnership. Your commitment to luxury and excellence ensures our speakers and attendees experience the finest in comfort and service, creating the perfect environment for meaningful connections and inspiring conversations."
                    </p>
                  </blockquote>
                </div>
              </motion.div>

              {/* Smart */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                className="h-full group bg-white rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_12px_40px_rgba(230,43,30,0.10)] transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="sponsors-partner-logo w-full aspect-[16/7] bg-gray-50 border-b border-gray-100 flex items-center justify-center p-8">
                  <img src={smartLogo} alt="Smart by Mercedes-Benz" className="w-auto h-20 max-w-[80%] object-contain" />
                </div>
                <div className="sponsors-partner-content p-6 flex flex-col flex-grow">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Smart by Mercedes-Benz</h3>
                  <p className="text-ted-red text-xs font-black tracking-[0.18em] uppercase mb-3">Automotive Sponsor</p>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed flex-grow">
                    Revolutionizing urban mobility with smart, sustainable, and innovative transportation solutions.
                  </p>
                  <blockquote className="border-l-3 border-ted-red bg-red-50 pl-4 py-3 pr-3 rounded-r-xl">
                    <p className="text-xs text-gray-600 italic leading-relaxed">
                      "Thank you, Smart by Mercedes-Benz, for supporting TEDxAmman 2025. Your innovative approach to urban mobility and sustainability perfectly complements our vision of creating smarter, more connected communities through the power of ideas."
                    </p>
                  </blockquote>
                </div>
              </motion.div>

              {/* Al Mamlaka TV */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}
                className="h-full group bg-white rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_12px_40px_rgba(230,43,30,0.10)] transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="sponsors-partner-logo w-full aspect-[16/7] bg-gray-50 border-b border-gray-100 flex items-center justify-center p-8">
                  <img src={almamlakaLogo} alt="Al Mamlaka TV" className="w-auto h-20 max-w-[80%] object-contain" />
                </div>
                <div className="sponsors-partner-content p-6 flex flex-col flex-grow">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Al Mamlaka TV</h3>
                  <p className="text-ted-red text-xs font-black tracking-[0.18em] uppercase mb-3">Media Partner</p>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed flex-grow">
                    Jordan's premier television network, dedicated to delivering quality content and fostering cultural dialogue across the region.
                  </p>
                  <blockquote className="border-l-3 border-ted-red bg-red-50 pl-4 py-3 pr-3 rounded-r-xl">
                    <p className="text-xs text-gray-600 italic leading-relaxed">
                      "Thank you, Al Mamlaka TV, for being our Media Partner. Your commitment to quality journalism and cultural dialogue amplifies our message and helps us reach audiences across the region, spreading ideas that matter and stories that inspire."
                    </p>
                  </blockquote>
                </div>
              </motion.div>

            </div>
          </section>

          {/* 6. Supporting Sponsors */}
          <section className="sponsors-partner-section py-16 px-6 max-w-6xl mx-auto">
            <div className="flex items-center justify-center gap-4 mb-10">
              <div className="w-20 md:w-32 h-px bg-gradient-to-r from-transparent to-ted-red" />
              <span className="text-xl md:text-2xl font-bold text-ted-red">Supporting Sponsors</span>
              <div className="w-20 md:w-32 h-px bg-gradient-to-l from-transparent to-ted-red" />
            </div>
            <p className="text-center text-gray-500 mb-14 -mt-8">Valuable Contributors</p>

            <div className="sponsors-partner-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 auto-rows-fr">
              {/* Uncle Osaka */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                className="h-full group bg-white rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_12px_40px_rgba(230,43,30,0.10)] transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="sponsors-partner-logo w-full aspect-[16/7] bg-gray-50 border-b border-gray-100 flex items-center justify-center p-8">
                  <img src={uncleOsakaLogo} alt="Uncle Osaka" className="w-auto h-20 max-w-[80%] object-contain" />
                </div>
                <div className="sponsors-partner-content p-6 flex flex-col flex-grow">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Uncle Osaka</h3>
                  <p className="text-ted-red text-xs font-black tracking-[0.18em] uppercase mb-3">Coffee & Sweets Sponsor</p>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed flex-grow">Jordan's beloved coffee brand, bringing authentic Arabic coffee culture and premium quality to every cup.</p>
                  <blockquote className="border-l-3 border-ted-red bg-red-50 pl-4 py-3 pr-3 rounded-r-xl">
                    <p className="text-xs text-gray-600 italic leading-relaxed">"We are delighted to have Uncle Osaka as our Coffee & Sweets Sponsor. Your authentic Arabic coffee culture and commitment to quality create the perfect atmosphere for meaningful conversations."</p>
                  </blockquote>
                </div>
              </motion.div>

              {/* Jeeny */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}
                className="h-full group bg-white rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_12px_40px_rgba(230,43,30,0.10)] transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="sponsors-partner-logo w-full aspect-[16/7] bg-gray-50 border-b border-gray-100 flex items-center justify-center p-8">
                  <img src={jeenyLogo} alt="Jeeny" className="w-auto h-20 max-w-[80%] object-contain" />
                </div>
                <div className="sponsors-partner-content p-6 flex flex-col flex-grow">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Jeeny</h3>
                  <p className="text-ted-red text-xs font-black tracking-[0.18em] uppercase mb-3">Transportation Sponsor</p>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed flex-grow">Revolutionizing urban transportation with smart, accessible, and community-focused mobility solutions.</p>
                  <blockquote className="border-l-3 border-ted-red bg-red-50 pl-4 py-3 pr-3 rounded-r-xl">
                    <p className="text-xs text-gray-600 italic leading-relaxed">"Thank you, Jeeny, for supporting TEDxAmman 2025. Your innovative approach to urban transportation and commitment to accessibility demonstrates how technology can bridge gaps and connect communities."</p>
                  </blockquote>
                </div>
              </motion.div>

              {/* Quill */}
              <motion.div
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.2 }}
                className="h-full group bg-white rounded-2xl border border-gray-200 hover:border-ted-red/40 hover:shadow-[0_12px_40px_rgba(230,43,30,0.10)] transition-all duration-300 flex flex-col overflow-hidden"
              >
                <div className="sponsors-partner-logo w-full aspect-[16/7] bg-gray-50 border-b border-gray-100 flex items-center justify-center p-8">
                  <img src={quillLogo} alt="Quill" className="w-auto h-20 max-w-[80%] object-contain" />
                </div>
                <div className="sponsors-partner-content p-6 flex flex-col flex-grow">
                  <h3 className="text-lg font-bold text-gray-900 mb-1">Quill</h3>
                  <p className="text-ted-red text-xs font-black tracking-[0.18em] uppercase mb-3">Robotics Sponsor</p>
                  <p className="text-sm text-gray-500 mb-5 leading-relaxed flex-grow">
                    Empowering businesses and communities through innovative solutions and dedicated service excellence.
                  </p>
                  <blockquote className="border-l-3 border-ted-red bg-red-50 pl-4 py-3 pr-3 rounded-r-xl">
                    <p className="text-xs text-gray-600 italic leading-relaxed">
                      "Thank you, Quill, for your supporting sponsorship. Your dedication to empowering businesses and communities through innovative solutions reflects the collaborative spirit that makes TEDxAmman a platform for positive change and meaningful impact."
                    </p>
                  </blockquote>
                </div>
              </motion.div>
            </div>
          </section>

          {/* 7. Closing Gratitude -2025 Edition */}
          <section className="sponsors-gratitude sponsors-section py-20 px-6 bg-gray-50">
            <div className="max-w-4xl mx-auto text-center">
              <h2 className="text-3xl font-bold text-gray-900 mb-8">Thank You - <span className="text-ted-red">2025 Edition</span></h2>
              <div className="space-y-4 text-gray-600 text-lg leading-relaxed">
                <p>We extend our deepest gratitude to all our partners who made the inaugural TEDxAmman 2025 possible. Your unwavering support, innovative spirit, and shared commitment to spreading ideas worth sharing created an extraordinary platform where vision met impact.</p>
                <p className="italic text-gray-400">Thank you for believing in the power of ideas to change everything.</p>
              </div>
            </div>
          </section>

          {/* 8. Final CTA -2026 */}
          <section className="sponsors-final sponsors-section py-24 px-6 bg-gradient-to-br from-[#0a0a0a] via-[#150303] to-[#0a0a0a] relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(230,43,30,0.15),transparent_70%)] pointer-events-none" />
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ted-red/60 to-transparent" />
            <div className="max-w-4xl mx-auto text-center relative z-10">
              <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
                {settings.statusSponsorships === 'CLOSED' ? 'Thank You to Our Partners' : (
                  <>Ready to Join the <span className="text-ted-red">{conferenceYear} Lineup?</span></>
                )}
              </h2>
              <p className="text-gray-400 text-lg mb-10 max-w-2xl mx-auto">
                {settings.statusSponsorships === 'CLOSED'
                  ? 'Sponsorship opportunities for the upcoming conference are now officially closed. We look forward to seeing you at the event!'
                  : 'Partner with us to create the largest TEDx event in the MENA region and help spread ideas worth sharing to 4,000+ changemakers.'}
              </p>
              {settings.statusSponsorships !== 'CLOSED' && (
                <a href={`mailto:sponsorship@tedxamman.org?subject=${encodeURIComponent(sponsorshipSubject)}`} target="_blank" rel="noopener noreferrer"
                  className="ted-action inline-flex items-center gap-2 px-10 py-4 bg-ted-red hover:bg-red-700 text-white rounded-full font-bold text-lg tracking-wide transition-all duration-300 shadow-[0_10px_30px_rgba(230,43,30,0.4)] hover:shadow-[0_16px_40px_rgba(230,43,30,0.5)] hover:-translate-y-1">
                  <span className="ted-action-label">Become a {conferenceYear} Partner</span>
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                </a>
              )}
            </div>
          </section>

        </div>
      </div>
    </>
  );

}
