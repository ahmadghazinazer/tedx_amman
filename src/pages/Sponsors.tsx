import { PILLAR_DETAILS } from '../content/conference2027';
import CurrentPartners from '../components/partners/CurrentPartners';
import SponsorCallRequest from '../components/SponsorCallRequest';
import './Sponsors.css';
import { motion } from 'framer-motion';
import { FiArrowDown, FiArrowUpRight } from 'react-icons/fi';

import ingotLogo from '../assets/ingot.png?optimized';
import psutLogo from '../assets/psut.png?optimized';
import smartLogo from '../assets/smart_logo_horizontal_regular_p_rgb.png?optimized';
import mercedesLogo from '../assets/mercedes.png?optimized';
import jeenyLogo from '../assets/jeeny.jpg?optimized';
import almamlakaLogo from '../assets/almamlaka-tv-logo-png_seeklogo-615668.png?optimized';
import signiaLogo from '../assets/signiaamman.jpg?optimized';
import uncleOsakaLogo from '../assets/uncleosaka.png?optimized';
import quillLogo from '../assets/quill-dga4d77-.png?optimized';
import sponsorHero from '../assets/romanethaeteratnight.jpg?optimized';
import { SEO } from '../components/SEO';
import { formatConferenceDate, getConferenceYear, getActivePillars, isPlanned2027Conference, useSiteSettings } from '../context/SiteSettingsContext';

type ArchivePartner = {
  name: string;
  role: string;
  logo: string;
  description: string;
  thanks: string;
};

const officialPartners: ArchivePartner[] = [
  { name: 'Princess Sumaya University for Technology (PSUT)', role: 'Educational Partner', logo: psutLogo,
    description: "Jordan’s premier technology university, nurturing the next generation of innovators, leaders and entrepreneurs.",
    thanks: 'For bringing academic insight and a spirit of innovation to the conversation.' },
  { name: 'Mercedes-Benz by T. Gargour & Fils', role: 'Automotive Sponsor', logo: mercedesLogo,
    description: 'Automotive excellence in Jordan, with a legacy of engineering, innovation and thoughtful experiences.',
    thanks: 'For supporting an experience shaped by ambition, care and attention to detail.' },
  { name: 'Signia by Hilton Amman', role: 'Hospitality Partner', logo: signiaLogo,
    description: 'Exceptional hospitality in the heart of Amman, welcoming our speakers and guests with warmth and care.',
    thanks: 'For creating a welcoming setting for meaningful connections and conversations.' },
  { name: 'Smart by Mercedes-Benz', role: 'Automotive Sponsor', logo: smartLogo,
    description: 'A fresh perspective on urban mobility through smart, sustainable and innovative transportation.',
    thanks: 'For sharing our curiosity about smarter, more connected communities.' },
  { name: 'Al Mamlaka TV', role: 'Media Partner', logo: almamlakaLogo,
    description: 'Jordanian journalism and storytelling, bringing ideas and conversations to audiences across the region.',
    thanks: 'For helping ideas travel beyond the stage and into the wider community.' },
];

const supportingPartners: ArchivePartner[] = [
  { name: 'Uncle Osaka', role: 'Coffee & Sweets Sponsor', logo: uncleOsakaLogo,
    description: 'Coffee, sweets and a warm welcome — bringing people together between the ideas.',
    thanks: 'For the small moments of hospitality that made the evening feel shared.' },
  { name: 'Jeeny', role: 'Transportation Sponsor', logo: jeenyLogo,
    description: 'Accessible, technology-driven mobility, connecting people with the places and experiences that matter.',
    thanks: 'For helping our community connect with the TEDxAmman experience.' },
  { name: 'Quill', role: 'Robotics Sponsor', logo: quillLogo,
    description: 'Innovative solutions and dedicated service, empowering businesses and communities.',
    thanks: 'For bringing a collaborative spirit and a belief in the possibilities of innovation.' },
];

function ArchivePartnerCard({ partner }: { partner: ArchivePartner }) {
  return (
    <article className="sponsors-archive-card">
      <div className="sponsors-archive-logo">
        <img src={partner.logo} alt={partner.name} loading="lazy" decoding="async" />
      </div>
      <div className="sponsors-archive-card-body">
        <p className="sponsors-archive-role">{partner.role}</p>
        <h3>{partner.name}</h3>
        <p className="sponsors-archive-description">{partner.description}</p>
        <div className="sponsors-archive-thanks">
          <span>Our thanks</span>
          <p>{partner.thanks}</p>
        </div>
      </div>
    </article>
  );
}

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

        <section className="sponsors-hero sponsors-hero--editorial" aria-labelledby="sponsors-hero-heading">
          <div className="sponsors-hero-image" aria-hidden="true">
            <img src={sponsorHero} alt="" decoding="async" fetchPriority="high" />
          </div>
          <div className="sponsors-hero-shell">
            <p className="sponsors-kicker">TEDxAmman {conferenceYear} / Partnerships</p>
            <h1 id="sponsors-hero-heading">Partners in<br /><span>what comes next.</span></h1>
            <p className="sponsors-hero-description">{planned ? 'Great ideas need people who believe in them. Together, we’re bringing Beyond Why to life in the heart of Amman.' : 'Ideas, people and organizations coming together to create something meaningful in Amman.'}</p>
            <div className="sponsors-hero-meta">
              <span>{conferenceDateLabel}</span><span>Amman, Jordan</span>
              <span>{settings.statusSponsorships === 'OPEN' ? 'Partnership enquiries open' : 'Partnership information'}</span>
            </div>
            <div className="sponsors-hero-actions" id="sponsor-contact">
              <a className="sponsors-button sponsors-button-red" href={planned ? '#partners-2027' : '#legacy'}>{planned ? 'Meet our 2027 partners' : 'View 2025 Partners'} <FiArrowDown aria-hidden="true" /></a>
              <SponsorCallRequest label="Start a conversation" className="sponsors-button sponsors-button-outline" />
            </div>
          </div>
          <a className="sponsors-hero-scroll" href={planned ? '#partners-2027' : '#legacy'}>
            <span>Scroll to explore</span><FiArrowDown aria-hidden="true" />
          </a>
          <span className="sponsors-hero-caption">A shared experience. An enduring connection.</span>
        </section>

        {planned && <CurrentPartners />}

        {planned && (
          <section className="sponsors-collaboration" aria-labelledby="sponsors-collaboration-heading">
            <div className="sponsors-current-shell">
              <header className="sponsors-collaboration-heading">
                <div><p className="sponsors-current-eyebrow">Beyond Why / Shared purpose</p><h2 id="sponsors-collaboration-heading">Three pillars.<br /><span>Lasting possibilities.</span></h2></div>
                <p>From youth and peace to technology and community, explore where your organization can contribute. These are potential collaboration areas, separate from the confirmed partners above.</p>
              </header>
              <div className="sponsors-pillar-grid">
                {getActivePillars(settings).map((pillar, index) => (
                  <article key={pillar.id}>
                    <span className="sponsors-pillar-index">0{index + 1}</span>
                    <h3>{pillar.title}</h3><p>{pillar.description}</p>
                    <details><summary>Potential collaborators</summary><p>{PILLAR_DETAILS[pillar.id].partners}.</p></details>
                  </article>
                ))}
              </div>
              <a className="sponsors-text-link" href="/theme">Explore Beyond Why <FiArrowUpRight aria-hidden="true" /></a>
            </div>
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════
          HISTORICAL PARTNERSHIP TIERS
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

        <section className="sponsors-impact" aria-labelledby="sponsors-impact-heading">
          <div className="sponsors-current-shell">
            <header className="sponsors-impact-heading">
              <div><p className="sponsors-kicker">Our foundation / TEDxAmman 2025</p><h2 id="sponsors-impact-heading">Rooted in Amman.<br /><span>Connected to the world.</span></h2></div>
              <p>Our 2025 edition brought a community together at the Roman Theatre. That shared experience is the foundation for what comes next.</p>
            </header>
            <dl className="sponsors-impact-figures" aria-label="TEDxAmman 2025 in numbers">
              {[{value:'4,000+',label:'People brought together'},{value:'6',label:'TEDxAmman main-stage speakers'},{value:'8',label:'Regional Global Idea Search speakers'},{value:'9',label:'Global Idea Search host cities worldwide'}].map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
            </dl>
            <div className="sponsors-impact-stories">
              <article><span>01 / A global stage</span><h3>Ideas that travel.</h3><p>Amman joined nine TED Global Idea Search host cities. Nelly Attar’s journey continued from our stage to TED2026 in Vancouver.</p></article>
              <article><span>02 / A shared setting</span><h3>History meets possibility.</h3><p>The Roman Theatre, Odeon Theatre and Hashemite Square brought ideas and community into the heart of Amman.</p></article>
            </div>
            <a className="sponsors-text-link" href="/legacy">Discover the 2025 story <FiArrowUpRight aria-hidden="true" /></a>
          </div>
        </section>

        <div className="sponsors-archive" id="legacy">
          <header className="sponsors-archive-heading sponsors-archive-shell">
            <div className="sponsors-archive-meta">
              <p className="sponsors-archive-eyebrow">TEDxAmman 2025 / Our partners</p>
              <span>Amman, Jordan · 4 October 2025</span>
            </div>
            <div className="sponsors-archive-intro">
              <h2>Our 2025<br /><span>Visionary partners.</span></h2>
              <p>A shared vision. An unforgettable gathering.<br />Meet the organizations that helped bring ideas to life at the Roman Theatre.</p>
            </div>
          </header>

          <div id="partners" className="sponsors-archive-shell">
            <section className="sponsors-archive-category" aria-labelledby="vip-partner-heading">
              <div className="sponsors-archive-category-heading">
                <span className="sponsors-archive-index">01</span>
                <h2 id="vip-partner-heading">VIP Premium Sponsor</h2>
                <p>A shared ambition</p>
              </div>
              <article className="sponsors-archive-feature">
                <div className="sponsors-archive-feature-logo">
                  <img src={ingotLogo} alt="INGOT Financial Brokers" loading="lazy" decoding="async" />
                  <span>VIP Premium / 2025</span>
                </div>
                <div className="sponsors-archive-feature-body">
                  <p className="sponsors-archive-eyebrow">VIP Premium Sponsor</p>
                  <h3>INGOT<br />Financial Brokers</h3>
                  <p>A leading global financial services company committed to empowering investors and fostering financial literacy across the MENA region.</p>
                  <div className="sponsors-archive-feature-thanks">
                    <span>Our thanks</span>
                    <p>For believing in the power of ideas and supporting a platform where ambition, innovation and community meet.</p>
                  </div>
                </div>
              </article>
              <p className="sponsors-archive-note"><span>Industry Exclusive</span> No partners in this category for the 2025 edition.</p>
            </section>

            <section className="sponsors-archive-category" aria-labelledby="official-partners-heading">
              <div className="sponsors-archive-category-heading">
                <span className="sponsors-archive-index">02</span>
                <h2 id="official-partners-heading">Official Sponsors</h2>
                <p>Strategic partnerships</p>
              </div>
              <div className="sponsors-archive-grid sponsors-archive-grid-official">
                {officialPartners.map(partner => <ArchivePartnerCard key={partner.name} partner={partner} />)}
              </div>
            </section>

            <section className="sponsors-archive-category" aria-labelledby="supporting-partners-heading">
              <div className="sponsors-archive-category-heading">
                <span className="sponsors-archive-index">03</span>
                <h2 id="supporting-partners-heading">Supporting Sponsors</h2>
                <p>Every contribution matters</p>
              </div>
              <div className="sponsors-archive-grid">
                {supportingPartners.map(partner => <ArchivePartnerCard key={partner.name} partner={partner} />)}
              </div>
            </section>
          </div>

          <section className="sponsors-archive-gratitude" aria-labelledby="partner-gratitude-heading">
            <span className="sponsors-archive-watermark" aria-hidden="true">2025</span>
            <div className="sponsors-archive-shell sponsors-archive-gratitude-layout">
              <div>
                <p className="sponsors-archive-eyebrow">To every partner / Thank you</p>
                <h2 id="partner-gratitude-heading">You helped<br /><span>make it happen.</span></h2>
              </div>
              <div className="sponsors-archive-gratitude-copy">
                <p>From the first conversation to the final applause, your support made TEDxAmman 2025 a shared experience. Thank you for believing in ideas — and the people behind them.</p>
                <p className="sponsors-archive-closing">The question was only the beginning.</p>
                <a href="#sponsor-contact">Start a conversation <span aria-hidden="true">↗</span></a>
              </div>
            </div>
          </section>
        </div>

      </div>
    </>
  );

}
