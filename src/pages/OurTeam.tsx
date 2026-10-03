import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { SEO } from '../components/SEO';
import { FiLinkedin, FiMail, FiGlobe, FiGithub } from 'react-icons/fi';
import { GitFork, Shield, Layers, UserCheck, Users, Briefcase } from 'lucide-react';

// Fallback Local Organizers imagery
import ahmadNazerImg from '../assets/organizers/Ahmad Al Nazer_20260319_144520_0000.webp';
import tareqSarayjiImg from '../assets/organizers/Tareq Sarayji.webp';
import tayaJarraImg from '../assets/organizers/Taya jarra_20260319_144311_0000.webp';
import sanadShahatitImg from '../assets/organizers/SANAD SHAHATIT_20260319_144846_0000.webp';
import kenzyDwiekImg from '../assets/organizers/KENZY DWIEK_20260319_144255_0000.webp';
import yaraSiddigImg from '../assets/organizers/Yara Siddig_card.webp';
import faisalMasriImg from '../assets/organizers/Faisal Al Masri_card.webp';
import miraHelewaImg from '../assets/organizers/Mira Helewa_card.webp';

/* ──────────────── TED Icon ──────────────── */
const TedIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 100 36" fill="currentColor">
    <path d="M0 0h13.2v7.2H8.4V36H4.8V7.2H0V0zm16.8 0h16.8v7.2H21.6v7.2h10.8v7.2H21.6v7.2h12V36H16.8V0zm20.4 0h10.8c5.4 0 9.6 3.6 9.6 9.6v16.8c0 6-4.2 9.6-9.6 9.6H37.2V0zm4.8 28.8h6c2.4 0 4.8-1.2 4.8-4.8V12c0-3.6-2.4-4.8-4.8-4.8h-6v21.6z" />
  </svg>
);

/* ──────────────── Static Fallback Data ──────────────── */
const DEFAULT_FOUNDERS = [
  {
    id: 'f-1',
    name: 'Ahmad Al-Nazer',
    role: 'Managing Director & Founder',
    badges: ['CISM', 'Google ML Engineer', 'GenAI'],
    image: ahmadNazerImg,
    bio: [
      'Computer Scientist, IT Internal Auditor, CISM, and Google Professional Machine Learning Engineer specializing in ML, LLMs, and Generative AI for risk intelligence and cybersecurity. He designs production-grade AI systems powering fraud detection, anomaly detection, and automated control validation.',
      'His expertise spans NLP frameworks, prompt engineering, RAG, semantic search, and LLM evaluation. Previously at Scale AI, he trained and evaluated large language models focused on performance, robustness, and safety. As a CISM professional, he ensures AI systems align with CBJ, ISO, and NIST standards.',
      'As Managing Director of TEDxAmman, Ahmad orchestrated the largest TEDx conference in the MENA region, hosting 4,000+ attendees at the historic Roman Theatre under the Royal Patronage of HRH Princess Sumaya bint El Hassan.'
    ],
    links: [
      { icon: 'linkedin', href: 'https://www.linkedin.com/in/ahmadghazinazer/' },
      { icon: 'mail', href: 'mailto:a.alnazer@tedxamman.org' },
      { icon: 'globe', href: 'https://ahmadalnazer.com/' },
      { icon: 'github', href: 'https://github.com/ahmadghazinazer' },
      { icon: 'ted', href: 'https://www.ted.com/profiles/39982565' }
    ]
  },
  {
    id: 'f-2',
    name: 'Tareq Sarayji',
    role: 'Executive Director & Founder',
    badges: ['Data Scientist', 'ML Engineer', 'GenAI'],
    image: tareqSarayjiImg,
    bio: [
      'Highly skilled Data Scientist proficient in Python, R, C++, software development methodologies, and database management. Tareq combines strong problem-solving skills with a collaborative approach, focusing on data-driven decision-making and Generative AI.',
      'As Executive Director of TEDxAmman, he co-led the largest TEDx conference in the MENA region, bringing technical expertise and a passion for curating diverse speakers and fostering meaningful community connections.',
      'Together with Ahmad, Tareq has set new standards for TEDx quality in the region, from multi-camera 4K filming and immersive stage design to interactive experiences and the historic TEDx Global Idea Search session.'
    ],
    links: [
      { icon: 'linkedin', href: 'https://www.linkedin.com/in/tareq-sarayji/' },
      { icon: 'mail', href: 'mailto:t.sarayji@tedxamman.org' },
      { icon: 'github', href: 'https://github.com/TareqSarayji' },
      { icon: 'ted', href: 'https://www.ted.com/profiles/41405520/about' }
    ]
  }
];

const DEFAULT_EXECUTIVE_LEADERS = [
  {
    id: 'cm-1',
    name: 'Taya Jarra',
    role: 'Conference Manager',
    department: 'Conference Operations & Leadership',
    image: tayaJarraImg,
    bio: 'Conference Manager orchestrating brand storytelling, campaign strategy, and overall conference operations across all department streams.',
    links: [{ icon: 'mail', href: 'mailto:taya@tedxamman.org' }]
  }
];

const DEFAULT_DEPARTMENTS = [
  {
    id: 'lead-ops',
    leader: {
      id: 'sanad-1',
      name: 'Sanad Shahatit',
      role: 'Leader of Operations',
      department: 'Operations Stream',
      image: sanadShahatitImg,
      bio: 'Directing event logistics, venue coordination, stage builds, and seamless on-ground attendee flow.',
      links: [{ icon: 'mail', href: 'mailto:operations@tedxamman.org' }]
    },
    subTeam: [
      {
        id: 'faisal-1',
        name: 'Faisal Al Masri',
        role: 'Logistics & Stage Production Sub-Lead',
        image: faisalMasriImg,
        bio: 'Managing audio/visual integration, backstage operations, and technical stage coordination.',
        links: [{ icon: 'mail', href: 'mailto:faisal@tedxamman.org' }]
      }
    ]
  },
  {
    id: 'lead-pr',
    leader: {
      id: 'kenzy-1',
      name: 'Kenzy Dwiek',
      role: 'Leader of Public Relations & Media',
      department: 'PR & Media Stream',
      image: kenzyDwiekImg,
      bio: 'Directing PR campaigns, press relations, and media communications for TEDxAmman.',
      links: [{ icon: 'mail', href: 'mailto:pr@tedxamman.org' }]
    },
    subTeam: []
  },
  {
    id: 'lead-part',
    leader: {
      id: 'yara-1',
      name: 'Yara Siddig',
      role: 'Leader of Partnerships & Sponsorships',
      department: 'Partnerships Stream',
      image: yaraSiddigImg,
      bio: 'Spearheading strategic corporate partnerships, institutional alliances, and sponsorship acquisition.',
      links: [{ icon: 'mail', href: 'mailto:partnerships@tedxamman.org' }]
    },
    subTeam: [
      {
        id: 'mira-1',
        name: 'Mira Helewa',
        role: 'Stakeholder Experience Sub-Lead',
        image: miraHelewaImg,
        bio: 'Managing VIP speaker hospitality, guest journey touchpoints, and audience experience excellence.',
        links: [{ icon: 'mail', href: 'mailto:mira@tedxamman.org' }]
      }
    ]
  }
];

/* ──────────────── TED Journey Milestones ──────────────── */
const milestones = [
  { year: '2023', event: 'TEDxWeekend Verona', location: 'Verona, Italy', icon: '🇮🇹' },
  { year: '2024', event: 'TED Next 2024', location: 'Atlanta, USA', icon: '🇺🇸' },
  { year: '2025', event: 'TED AI San Francisco', location: 'San Francisco, USA', icon: '🤖' },
  { year: '2025', event: 'TEDxAmman, Largest TEDx in MENA', location: 'Amman, Jordan', icon: '🇯🇴' },
  { year: '2026', event: 'TED 2026', location: 'Vancouver, Canada', icon: '🇨🇦' }
];

/* ──────────────── Main Component ──────────────── */
const OurTeam = () => {
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');

  useEffect(() => {
    window.scrollTo(0, 0);

    fetch('/.netlify/functions/admin-team')
      .then((res) => res.json())
      .then((data) => {
        if (data && Array.isArray(data.team) && data.team.length > 0) {
          setTeamMembers(data.team);
        }
      })
      .catch((err) => console.warn('Dynamic team load fallback to default:', err));
  }, []);

  const getMemberImage = (imageUrl?: string, fallback: string = '') => {
    if (!imageUrl) return fallback;
    if (imageUrl.startsWith('http')) return imageUrl;
    if (imageUrl.startsWith('/team_photos/')) {
      return `${supabaseUrl}/storage/v1/object/public${imageUrl}`;
    }
    return fallback;
  };

  // Build Dynamic Nested Tree for all tiers
  const founders = teamMembers.length > 0
    ? teamMembers.filter((m) => m.tier === 0)
    : DEFAULT_FOUNDERS;

  const executiveLeaders = teamMembers.length > 0
    ? teamMembers.filter((m) => m.tier === 1)
    : DEFAULT_EXECUTIVE_LEADERS;

  const departmentLeaders = teamMembers.length > 0
    ? teamMembers.filter((m) => m.tier === 2)
    : [];

  const subLeadsAndOfficers = teamMembers.length > 0
    ? teamMembers.filter((m) => m.tier >= 3)
    : [];

  // Group sub-leads under their respective leaders
  const assignedChildIds = new Set<string>();
  const departments = departmentLeaders.length > 0
    ? departmentLeaders.map((lead) => {
        const children = subLeadsAndOfficers.filter((sub) => {
          const parentId = sub.reports_to_id || sub.links?.find((l: any) => l.icon === 'reports_to')?.href;
          if (parentId === lead.id) {
            assignedChildIds.add(sub.id);
            return true;
          }
          return false;
        });
        return {
          id: lead.id,
          leader: lead,
          subTeam: children,
        };
      })
    : DEFAULT_DEPARTMENTS;

  // Any unassigned members who don't report to a tier 2 lead
  const standaloneOfficers = subLeadsAndOfficers.filter((m) => !assignedChildIds.has(m.id));

  return (
    <>
      <SEO path="/ourteam" title="Our Team - TEDxAmman" description="Meet the passionate organizing team behind TEDxAmman." />

      <main className="min-h-screen bg-[#f5f5f5] flex flex-col font-sans">

        {/* ═══════════ 1. HERO ═══════════ */}
        <section className="relative bg-ted-black pt-32 pb-28 px-4 text-center overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(230,43,30,0.08),transparent_70%)] pointer-events-none" />
          <div className="absolute top-24 left-[10%] w-2 h-2 bg-ted-red/30 rounded-full animate-pulse" />
          <div className="absolute top-40 right-[15%] w-1.5 h-1.5 bg-ted-red/20 rounded-full animate-pulse" />
          <div className="absolute bottom-16 left-[20%] w-1 h-1 bg-white/10 rounded-full animate-pulse" />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="relative max-w-4xl mx-auto flex flex-col items-center z-10"
          >
            <div className="border border-gray-700 rounded-full px-5 py-2.5 mb-7 inline-flex items-center gap-2.5 select-none">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span className="text-gray-300 text-sm font-semibold tracking-wide">The Team Behind The Vision</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white mb-5 tracking-tight leading-tight">
              Meet Our <span className="text-ted-red">Team</span>
            </h1>
            <p className="text-base sm:text-lg md:text-xl text-gray-400 max-w-2xl mx-auto font-light leading-relaxed">
              The dedicated leadership and nested organizing team driving TEDxAmman and representing Jordan on the global stage.
            </p>
          </motion.div>
        </section>

        {/* ═══════════ 2. FOUNDERS & VISIONARIES (TOP LEVEL) ═══════════ */}
        <section className="py-20 md:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-center mb-14"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-red-200 bg-red-50 text-xs font-bold tracking-[0.2em] text-ted-red uppercase mb-4">
                <Shield className="w-3.5 h-3.5" /> Directorial Leadership
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
                Founders & <span className="text-ted-red">Managing Directors</span>
              </h2>
              <p className="text-gray-500 font-medium text-base">The leaders who founded and architected TEDxAmman</p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
              {founders.map((founder: any, idx) => {
                const img = getMemberImage(founder.image_url, idx === 0 ? ahmadNazerImg : tareqSarayjiImg);
                const badges = founder.badges || (idx === 0 ? ['CISM', 'Google ML Engineer', 'GenAI'] : ['Data Scientist', 'ML Engineer', 'GenAI']);
                const bioParagraphs = Array.isArray(founder.bio)
                  ? founder.bio
                  : typeof founder.bio === 'string'
                  ? [founder.bio]
                  : idx === 0 ? DEFAULT_FOUNDERS[0].bio : DEFAULT_FOUNDERS[1].bio;

                return (
                  <motion.div
                    key={founder.id || founder.name}
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.3 }}
                    className="bg-white rounded-3xl p-6 sm:p-8 md:p-9 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.06)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.1)] transition-all duration-300 flex flex-col h-full"
                  >
                    <div className="flex flex-col sm:flex-row gap-6 mb-5 items-center sm:items-start text-center sm:text-left">
                      {/* High-Impact Portrait Frame (4:5 Uniform Ratio) */}
                      <div className="relative shrink-0">
                        <div className="w-32 h-40 sm:w-36 sm:h-44 rounded-2xl overflow-hidden border-2 border-red-100 shadow-xl bg-black/90 mx-auto">
                          <img
                            src={img}
                            alt={founder.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-ted-red rounded-full flex items-center justify-center border-2 border-white shadow-md">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                          </svg>
                        </div>
                      </div>

                      <div className="pt-1 w-full">
                        <h3 className="text-xl sm:text-2xl font-black text-gray-900 mb-1">{founder.name}</h3>
                        <p className="text-ted-red text-sm font-bold mb-3">{founder.role}</p>
                        <div className="flex flex-wrap justify-center sm:justify-start gap-1.5">
                          {badges.map((b: string) => (
                            <span key={b} className="px-2.5 py-0.5 bg-gray-100 text-gray-700 text-xs font-semibold rounded-full border border-gray-200">
                              {b}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2.5 text-gray-600 text-sm leading-relaxed mb-6 grow text-left">
                      {bioParagraphs.map((p: string, pIdx: number) => (
                        <p key={pIdx}>{p}</p>
                      ))}
                    </div>

                    {/* Social Links */}
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-gray-400 mt-auto pt-3 border-t border-gray-100">
                      {idx === 0 ? (
                        <>
                          <a href="https://www.linkedin.com/in/ahmadghazinazer/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <FiLinkedin className="w-4 h-4" />
                          </a>
                          <a href="mailto:a.alnazer@tedxamman.org" aria-label="Email" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <FiMail className="w-4 h-4" />
                          </a>
                          <a href="https://ahmadalnazer.com/" target="_blank" rel="noopener noreferrer" aria-label="Website" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <FiGlobe className="w-4 h-4" />
                          </a>
                          <a href="https://github.com/ahmadghazinazer" target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <FiGithub className="w-4 h-4" />
                          </a>
                          <a href="https://www.ted.com/profiles/39982565" target="_blank" rel="noopener noreferrer" aria-label="TED Profile" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <TedIcon className="w-4 h-4" />
                          </a>
                        </>
                      ) : (
                        <>
                          <a href="https://www.linkedin.com/in/tareq-sarayji/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <FiLinkedin className="w-4 h-4" />
                          </a>
                          <a href="mailto:t.sarayji@tedxamman.org" aria-label="Email" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <FiMail className="w-4 h-4" />
                          </a>
                          <a href="https://github.com/TareqSarayji" target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <FiGithub className="w-4 h-4" />
                          </a>
                          <a href="https://www.ted.com/profiles/41405520/about" target="_blank" rel="noopener noreferrer" aria-label="TED Profile" className="hover:text-ted-red transition-colors p-1.5 bg-gray-50 rounded-lg hover:bg-red-50">
                            <TedIcon className="w-4 h-4" />
                          </a>
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ═══════════ 3. NESTED ORGANIZATIONAL ARCHITECTURE (TREE) ═══════════ */}
        <section className="py-20 md:py-28 bg-[#fafafa] border-t border-gray-200/60 relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-center mb-16"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-red-200 bg-red-50 text-xs font-bold tracking-[0.2em] text-ted-red uppercase mb-4">
                <GitFork className="w-3.5 h-3.5" /> Nested Hierarchy Architecture
              </div>
              <h2 className="text-3xl md:text-5xl font-black text-gray-900 mb-4 tracking-tight">
                Organizing <span className="text-ted-red">Tree</span>
              </h2>
              <p className="text-gray-500 font-medium text-base max-w-xl mx-auto">
                Structured leadership departments with dedicated stream leaders and specialized sub-teams.
              </p>
            </motion.div>

            {/* ── Level 1: Executive Leadership (Renders ALL Tier 1 Leaders) ── */}
            <div className="flex flex-col items-center relative mb-16">
              <div className="flex flex-wrap items-center justify-center gap-8 w-full max-w-5xl relative z-20">
                {executiveLeaders.map((leader: any, lIdx: number) => {
                  const img = getMemberImage(leader.image_url, tayaJarraImg);

                  return (
                    <motion.div
                      key={leader.id || lIdx}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      whileHover={{ y: -4 }}
                      className="bg-white rounded-3xl p-8 border-2 border-red-100 shadow-[0_12px_40px_rgba(230,43,30,0.08)] hover:shadow-[0_16px_50px_rgba(230,43,30,0.14)] transition-all duration-300 flex flex-col items-center text-center max-w-sm w-full"
                    >
                      {/* 4:5 Uniform Portrait Frame */}
                      <div className="relative mb-5">
                        <div className="w-36 h-44 md:w-40 md:h-50 rounded-2xl overflow-hidden border-2 border-red-200 shadow-xl bg-black/90">
                          <img
                            src={img}
                            alt={leader.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-ted-red border-2 border-white shadow-md flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-white" />
                        </div>
                      </div>

                      <span className="text-[11px] font-extrabold uppercase tracking-widest text-ted-red px-3.5 py-1 bg-red-50 rounded-full border border-red-100 mb-2">
                        Level 1 • Executive Leadership
                      </span>
                      <h3 className="text-xl md:text-2xl font-black text-gray-900 mb-1">{leader.name}</h3>
                      <p className="text-xs md:text-sm font-bold text-ted-red mb-3">{leader.role}</p>
                      {leader.bio && (
                        <p className="text-xs text-gray-500 max-w-xs leading-relaxed">
                          {leader.bio}
                        </p>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {/* Vertical Trunk Line to Department Branches */}
              <div className="w-0.5 h-14 bg-gradient-to-b from-ted-red via-red-300 to-red-200 hidden md:block" />
            </div>

            {/* ── Level 2 & 3: Department Branches & Followers (Reporting to Level 1) ── */}
            <div className="relative">
              {/* Horizontal Connecting Branch Bar */}
              <div className="hidden lg:block absolute -top-0 left-[8%] right-[8%] h-0.5 bg-red-200" />

              <div className={`grid grid-cols-1 sm:grid-cols-2 ${departments.length >= 4 ? 'lg:grid-cols-4' : departments.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-6 relative z-10 items-start`}>
                {departments.map((dept: any, idx: number) => {
                  const fallbackLeaderImg = idx === 0 ? sanadShahatitImg : idx === 1 ? kenzyDwiekImg : yaraSiddigImg;
                  const leaderImg = getMemberImage(dept.leader?.image_url, fallbackLeaderImg);

                  return (
                    <div key={dept.id || idx} className="flex flex-col items-center space-y-5 w-full">
                      {/* Vertical connector from top horizontal bar */}
                      <div className="w-0.5 h-6 bg-red-200 hidden lg:block" />

                      {/* ── Department Leader Card (Level 2) ── */}
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: idx * 0.1 }}
                        whileHover={{ y: -4 }}
                        className="bg-white rounded-3xl p-6 border border-gray-100 shadow-[0_8px_30px_rgba(0,0,0,0.06)] hover:shadow-[0_12px_40px_rgba(230,43,30,0.1)] transition-all duration-300 flex flex-col items-center text-center w-full min-h-[340px]"
                      >
                        {/* 4:5 Uniform Portrait Frame */}
                        <div className="relative mb-4">
                          <div className="w-28 h-36 sm:w-32 sm:h-40 rounded-2xl overflow-hidden border-2 border-red-100 shadow-lg bg-black/90 mx-auto">
                            <img
                              src={leaderImg}
                              alt={dept.leader?.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-ted-red border-2 border-white shadow-sm" />
                        </div>

                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 px-3 py-0.5 bg-indigo-50 rounded-full border border-indigo-100 mb-2">
                          Department Leader
                        </span>
                        <h4 className="text-base font-black text-gray-900 mb-1">{dept.leader?.name}</h4>
                        <p className="text-xs font-bold text-ted-red mb-2">{dept.leader?.role}</p>
                        {dept.leader?.bio && (
                          <p className="text-[11px] text-gray-500 leading-relaxed line-clamp-3">
                            {dept.leader?.bio}
                          </p>
                        )}
                      </motion.div>

                      {/* ── Sub-Team Followers (Level 3 Nested Under Leader) ── */}
                      {dept.subTeam && dept.subTeam.length > 0 && (
                        <div className="w-full flex flex-col items-center space-y-4 pt-2">
                          {/* Vertical Connector Stem */}
                          <div className="w-0.5 h-6 bg-red-200" />

                          <div className="w-full space-y-3">
                            <div className="text-[11px] font-extrabold uppercase tracking-widest text-gray-400 text-center flex items-center justify-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                              Reports to {dept.leader?.name.split(' ')[0]}
                            </div>

                            {dept.subTeam.map((sub: any, sIdx: number) => {
                              const fallbackSubImg = idx === 0 ? faisalMasriImg : miraHelewaImg;
                              const subImg = getMemberImage(sub.image_url, fallbackSubImg);

                              return (
                                <motion.div
                                  key={sub.id || sIdx}
                                  initial={{ opacity: 0, y: 15 }}
                                  whileInView={{ opacity: 1, y: 0 }}
                                  viewport={{ once: true }}
                                  whileHover={{ y: -3 }}
                                  className="bg-white/95 rounded-2xl p-4 border border-gray-100 shadow-[0_4px_16px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] transition-all duration-300 flex items-center gap-4 text-left"
                                >
                                  {/* Sub-Lead 4:5 Portrait Frame */}
                                  <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 border border-emerald-100 shadow-md bg-black/90">
                                    <img
                                      src={subImg}
                                      alt={sub.name}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-600 px-2 py-0.5 bg-emerald-50 rounded-full border border-emerald-100">
                                      Specialist Sub-Lead
                                    </span>
                                    <h5 className="text-sm font-black text-gray-900 mt-1 truncate">{sub.name}</h5>
                                    <p className="text-[11px] font-semibold text-ted-red line-clamp-1">{sub.role}</p>
                                  </div>
                                </motion.div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Standalone Officers Section (If any additional members exist) ── */}
            {standaloneOfficers.length > 0 && (
              <div className="mt-20 pt-12 border-t border-gray-200 text-center">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-gray-200 bg-gray-50 text-xs font-bold tracking-[0.2em] text-gray-700 uppercase mb-6">
                  <Users className="w-3.5 h-3.5 text-ted-red" /> Organizing Team Officers & Specialists
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {standaloneOfficers.map((officer: any) => (
                    <div
                      key={officer.id}
                      className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center gap-3.5 text-left"
                    >
                      <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 border border-gray-100 shadow-sm bg-black/90">
                        <img
                          src={getMemberImage(officer.image_url, '')}
                          alt={officer.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h5 className="text-sm font-black text-gray-900 truncate">{officer.name}</h5>
                        <p className="text-[11px] font-semibold text-ted-red line-clamp-1">{officer.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ═══════════ 4. GLOBAL TED JOURNEY (TIMELINE) ═══════════ */}
        <section className="py-20 md:py-28 bg-white border-t border-gray-200/70 overflow-hidden">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-center mb-16"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-[0.25em] text-ted-red uppercase mb-3">
                <span className="w-4 h-0.5 bg-ted-red inline-block" />
                GLOBAL TED JOURNEY
                <span className="w-4 h-0.5 bg-ted-red inline-block" />
              </div>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-gray-900 mb-4 tracking-tight">
                From <span className="text-ted-red">TEDxPSUT</span> to the TED Main Stage
              </h2>
              <p className="text-gray-500 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
                A journey that started on a university campus in Jordan and reached the global TED stage in Vancouver. Every event shaped the next one.
              </p>
            </motion.div>

            <div className="relative max-w-5xl mx-auto">
              {/* Central Timeline Line */}
              <div className="hidden md:block absolute left-1/2 top-4 bottom-4 w-0.5 bg-gray-200 -translate-x-px" />

              <div className="space-y-8 md:space-y-12 relative z-10">
                {/* 1. Multiple TEDxPSUT Events (Left) */}
                <div className="md:flex items-center md:flex-row">
                  <motion.div
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="md:w-[calc(50%-2rem)] md:text-left"
                  >
                    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.05)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)] transition-all">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2 py-0.5 rounded-md bg-ted-red text-white text-[10px] font-black tracking-wider uppercase">
                          TED<span className="text-[9px] font-normal lowercase">x</span>
                        </span>
                        <span className="text-base">🇯🇴</span>
                        <span className="text-xs font-bold text-gray-600 tracking-wider">2023 - 2026</span>
                      </div>
                      <h3 className="text-lg font-black text-gray-900 mb-1">Multiple TEDxPSUT Events</h3>
                      <p className="text-xs text-gray-500 font-medium mb-3">PSUT, Amman, Jordan</p>
                      <p className="text-xs text-gray-600 leading-relaxed mb-4 pb-3 border-b border-gray-100">
                        <span className="font-semibold text-gray-800">TEDxPSUT</span> (May 2026, May 2025, Mar 2024, Mar 2023) · <span className="font-semibold text-gray-800">TEDxPSUT Live</span> (Apr 2024) · <span className="font-semibold text-gray-800">TEDxPSUT Salon</span> (Jul 2024, Dec 2023)
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        TEDx ORGANIZER
                      </div>
                    </div>
                  </motion.div>
                  <div className="hidden md:flex w-16 items-center justify-center shrink-0">
                    <div className="w-3.5 h-3.5 rounded-full bg-gray-300 border-2 border-white shadow-sm" />
                  </div>
                  <div className="hidden md:block md:w-[calc(50%-2rem)]" />
                </div>

                {/* 2. TEDxWeekend Verona (Right) */}
                <div className="md:flex items-center md:flex-row-reverse">
                  <motion.div
                    initial={{ opacity: 0, x: 30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="md:w-[calc(50%-2rem)] md:text-left"
                  >
                    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.05)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)] transition-all">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2 py-0.5 rounded-md bg-ted-red text-white text-[10px] font-black tracking-wider uppercase">
                          TED
                        </span>
                        <span className="text-base">🇮🇹</span>
                        <span className="text-xs font-bold text-gray-600 tracking-wider">NOV 2023</span>
                      </div>
                      <h3 className="text-lg font-black text-gray-900 mb-1">TEDxWeekend Verona</h3>
                      <p className="text-xs text-gray-500 font-medium mb-4">Verona, Italy</p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-ted-red uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-ted-red" />
                        TED ATTENDEE
                      </div>
                    </div>
                  </motion.div>
                  <div className="hidden md:flex w-16 items-center justify-center shrink-0">
                    <div className="w-3.5 h-3.5 rounded-full bg-ted-red border-2 border-white shadow-[0_0_8px_rgba(230,43,30,0.4)]" />
                  </div>
                  <div className="hidden md:block md:w-[calc(50%-2rem)]" />
                </div>

                {/* 3. TEDNext 2024 (Left) */}
                <div className="md:flex items-center md:flex-row">
                  <motion.div
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="md:w-[calc(50%-2rem)] md:text-left"
                  >
                    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.05)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)] transition-all">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2 py-0.5 rounded-md bg-ted-red text-white text-[10px] font-black tracking-wider uppercase">
                          TED
                        </span>
                        <span className="text-base">🇺🇸</span>
                        <span className="text-xs font-bold text-gray-600 tracking-wider">OCT 2024</span>
                      </div>
                      <h3 className="text-lg font-black text-gray-900 mb-1">TEDNext 2024</h3>
                      <p className="text-xs text-gray-500 font-medium mb-4">Atlanta, USA</p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-ted-red uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-ted-red" />
                        TED ATTENDEE
                      </div>
                    </div>
                  </motion.div>
                  <div className="hidden md:flex w-16 items-center justify-center shrink-0">
                    <div className="w-3.5 h-3.5 rounded-full bg-ted-red border-2 border-white shadow-[0_0_8px_rgba(230,43,30,0.4)]" />
                  </div>
                  <div className="hidden md:block md:w-[calc(50%-2rem)]" />
                </div>

                {/* 4. TED AI San Francisco 2025 (Right) */}
                <div className="md:flex items-center md:flex-row-reverse">
                  <motion.div
                    initial={{ opacity: 0, x: 30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="md:w-[calc(50%-2rem)] md:text-left"
                  >
                    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.05)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)] transition-all">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2 py-0.5 rounded-md bg-ted-red text-white text-[10px] font-black tracking-wider uppercase">
                          TED
                        </span>
                        <span className="text-base">🇺🇸</span>
                        <span className="text-xs font-bold text-gray-600 tracking-wider">SEP 2025</span>
                      </div>
                      <h3 className="text-lg font-black text-gray-900 mb-1">TED AI San Francisco 2025</h3>
                      <p className="text-xs text-gray-500 font-medium mb-4">San Francisco, USA</p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-ted-red uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-ted-red" />
                        TED ATTENDEE
                      </div>
                    </div>
                  </motion.div>
                  <div className="hidden md:flex w-16 items-center justify-center shrink-0">
                    <div className="w-3.5 h-3.5 rounded-full bg-ted-red border-2 border-white shadow-[0_0_8px_rgba(230,43,30,0.4)]" />
                  </div>
                  <div className="hidden md:block md:w-[calc(50%-2rem)]" />
                </div>

                {/* 5. TEDxAmman - Largest TEDx in MENA (Left - Highlight Glow) */}
                <div className="md:flex items-center md:flex-row">
                  <motion.div
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="md:w-[calc(50%-2rem)] md:text-left"
                  >
                    <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-red-200 shadow-[0_8px_30px_rgba(230,43,30,0.1)] hover:shadow-[0_12px_40px_rgba(230,43,30,0.16)] transition-all">
                      <div className="flex items-center gap-2 mb-3 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-ted-red text-white text-[10px] font-black tracking-wider uppercase">
                          TED<span className="text-[9px] font-normal lowercase">x</span>
                        </span>
                        <span className="text-base">🇯🇴</span>
                        <span className="text-xs font-bold text-gray-600 tracking-wider">OCT 4, 2025</span>
                        <span className="px-2 py-0.5 rounded-full bg-red-100 text-ted-red text-[9px] font-extrabold tracking-wider uppercase border border-red-200">
                          MENA FIRST
                        </span>
                      </div>
                      <h3 className="text-lg font-black text-gray-900 mb-1">TEDxAmman - Largest TEDx in MENA</h3>
                      <p className="text-xs text-gray-500 font-medium mb-4">Roman Theatre, Amman</p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        TEDx ORGANIZER
                      </div>
                    </div>
                  </motion.div>
                  <div className="hidden md:flex w-16 items-center justify-center shrink-0">
                    <div className="w-4 h-4 rounded-full bg-ted-red border-2 border-white shadow-[0_0_12px_rgba(230,43,30,0.6)]" />
                  </div>
                  <div className="hidden md:block md:w-[calc(50%-2rem)]" />
                </div>

                {/* 6. TED Global Idea Search (Right - Highlight Glow) */}
                <div className="md:flex items-center md:flex-row-reverse">
                  <motion.div
                    initial={{ opacity: 0, x: 30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="md:w-[calc(50%-2rem)] md:text-left"
                  >
                    <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-red-200 shadow-[0_8px_30px_rgba(230,43,30,0.1)] hover:shadow-[0_12px_40px_rgba(230,43,30,0.16)] transition-all">
                      <div className="flex items-center gap-2 mb-3 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-ted-red text-white text-[10px] font-black tracking-wider uppercase">
                          TED<span className="text-[9px] font-normal lowercase">x</span>
                        </span>
                        <span className="text-base">🌍</span>
                        <span className="text-xs font-bold text-gray-600 tracking-wider">OCT 2025</span>
                        <span className="px-2 py-0.5 rounded-full bg-red-100 text-ted-red text-[9px] font-extrabold tracking-wider uppercase border border-red-200">
                          MENA FIRST
                        </span>
                      </div>
                      <h3 className="text-lg font-black text-gray-900 mb-1">TED Global Idea Search - First in MENA & Europe</h3>
                      <p className="text-xs text-gray-500 font-medium mb-4">Amman, Jordan</p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        TEDx ORGANIZER
                      </div>
                    </div>
                  </motion.div>
                  <div className="hidden md:flex w-16 items-center justify-center shrink-0">
                    <div className="w-4 h-4 rounded-full bg-ted-red border-2 border-white shadow-[0_0_12px_rgba(230,43,30,0.6)]" />
                  </div>
                  <div className="hidden md:block md:w-[calc(50%-2rem)]" />
                </div>

                {/* 7. TED 2026 (Left) */}
                <div className="md:flex items-center md:flex-row">
                  <motion.div
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5 }}
                    className="md:w-[calc(50%-2rem)] md:text-left"
                  >
                    <div className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.05)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)] transition-all">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="px-2 py-0.5 rounded-md bg-ted-red text-white text-[10px] font-black tracking-wider uppercase">
                          TED
                        </span>
                        <span className="text-base">🇨🇦</span>
                        <span className="text-xs font-bold text-gray-600 tracking-wider">APR 2026</span>
                      </div>
                      <h3 className="text-lg font-black text-gray-900 mb-1">TED 2026</h3>
                      <p className="text-xs text-gray-500 font-medium mb-4">Vancouver, Canada</p>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-ted-red uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-ted-red" />
                        TED ATTENDEE
                      </div>
                    </div>
                  </motion.div>
                  <div className="hidden md:flex w-16 items-center justify-center shrink-0">
                    <div className="w-3.5 h-3.5 rounded-full bg-ted-red border-2 border-white shadow-[0_0_8px_rgba(230,43,30,0.4)]" />
                  </div>
                  <div className="hidden md:block md:w-[calc(50%-2rem)]" />
                </div>
              </div>
            </div>

            {/* ── Bottom 3 Highlight Cards ── */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto"
            >
              <div className="bg-white rounded-2xl p-7 text-center border-t-4 border-t-ted-red border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.05)]">
                <div className="text-3xl mb-3">🏆</div>
                <h4 className="text-gray-900 font-black text-base mb-1">Largest TEDx in MENA</h4>
                <p className="text-gray-500 text-xs leading-relaxed">4,000+ attendees at the historic Roman Theatre</p>
              </div>
              <div className="bg-white rounded-2xl p-7 text-center border-t-4 border-t-ted-red border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.05)]">
                <div className="text-3xl mb-3">🌍</div>
                <h4 className="text-gray-900 font-black text-base mb-1">First Global Idea Search</h4>
                <p className="text-gray-500 text-xs leading-relaxed">First ever in MENA &amp; Europe, one of only nine worldwide</p>
              </div>
              <div className="bg-white rounded-2xl p-7 text-center border-t-4 border-t-ted-red border border-gray-100 shadow-[0_4px_24px_rgba(0,0,0,0.05)]">
                <div className="text-3xl mb-3">🎤</div>
                <h4 className="text-gray-900 font-black text-base mb-1">Speaker at TED 2026</h4>
                <p className="text-gray-500 text-xs leading-relaxed">A TEDxAmman speaker headed to TED 2026, Vancouver</p>
              </div>
            </motion.div>
          </div>
        </section>

      </main>
    </>
  );
};

export default OurTeam;
