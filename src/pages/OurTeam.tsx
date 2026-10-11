import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { FiLinkedin, FiMail, FiGlobe, FiGithub } from 'react-icons/fi';
import ahmadNazerImg from '../assets/organizers/2027/ahmad-al-nazer.webp';
import tareqSarayjiImg from '../assets/organizers/2027/tareq-sarayji.webp';
import sanadShahatitImg from '../assets/organizers/2027/sanad-shahatit.webp';
import yaraSiddigImg from '../assets/organizers/2027/yara-siddig.webp';
import { publishedTeam2027, onboardedTeam2027, teamNameKey, teamDisplayName } from '../data/team2027';
import './OurTeam.css';

type TeamLink = { icon: string; href: string };
type TeamMember = {
  id: string; name: string; role: string; tier?: number; image?: string; image_url?: string;
  bio?: string | string[]; badges?: string[]; links?: TeamLink[];
  level?: string; department?: string; reports_to_id?: string | null;
};

const DEFAULT_FOUNDERS: TeamMember[] = [
  {
    id: 'f-1',
    name: 'Ahmad Al-Nazer',
    role: 'Managing Director & Founder',
    badges: ['CISM', 'Google ML Engineer', 'GenAI'],
    image: ahmadNazerImg,
    bio: [
      'For the past five years, Ahmad has organized TEDx conferences alongside Tareq, driven by a passion for sharing ideas and bringing communities together. At TEDxAmman, he combines his work in machine learning and AI with a commitment to thoughtful experiences and meaningful conversations.'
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



const DEFAULT_LEADS: TeamMember[] = [
  { id: 'sanad-shahatit', name: 'Sanad Shahatit', role: 'Leader of Operations', image: sanadShahatitImg,
    bio: 'Bringing venue coordination, event logistics and the attendee experience together.',
    links: [{ icon: 'mail', href: 'mailto:operations@tedxamman.org' }] },
  { id: 'yara-siddig', name: 'Yara Siddig', role: 'Leader of Partnerships & Sponsorships', image: yaraSiddigImg,
    bio: 'Connecting TEDxAmman with the partners and supporters who help bring its ideas to life.',
    links: [{ icon: 'mail', href: 'mailto:partnerships@tedxamman.org' }] }
];

const journey = [
  { date: '2023 – 2026', name: 'TEDxPSUT', place: 'Amman, Jordan', kind: 'Locally organized', detail: 'TEDxPSUT editions in March 2023, March 2024, May 2025 and May 2026; TEDxPSUT Live in April 2024; and Salon events in December 2023 and July 2024.' },
  { date: 'November 2023', name: 'TEDxWeekend Verona', place: 'Verona, Italy', kind: 'TED community', detail: 'Connecting with the wider community of TEDx organizers.' },
  { date: 'October 2024', name: 'TEDNext', place: 'Atlanta, USA', kind: 'TED community', detail: 'New perspectives, conversations and ideas from the global TED community.' },
  { date: 'September 2025', name: 'TED AI', place: 'San Francisco, USA', kind: 'TED community', detail: 'Exploring artificial intelligence and its place in our shared future.' },
  { date: '4 October 2025', name: 'TEDxAmman', place: 'Roman Theatre, Amman', kind: 'Locally organized', detail: 'The Power of Why brought more than 4,000 people together under the Royal Patronage of HRH Princess Sumaya bint El Hassan.' },
  { date: 'October 2025', name: 'TED Global Idea Search', place: 'Amman, Jordan', kind: 'Locally organized', detail: 'Regional voices joined an international search for ideas through the TEDxAmman stage.' },
  { date: 'April 2026', name: 'TED 2026', place: 'Vancouver, Canada', kind: 'TED community', detail: 'Continuing the journey through the global TED community.' }
];

const profileDefaults = [...DEFAULT_FOUNDERS, ...DEFAULT_LEADS];
const defaultMembers: TeamMember[] = [...publishedTeam2027, ...onboardedTeam2027].map(member => ({
  ...profileDefaults.find(profile => teamNameKey(profile.name) === teamNameKey(member.name)),
  ...member
}));
const knownMember = (name: string) => defaultMembers.find(member => teamNameKey(member.name) === teamNameKey(name));
const paragraphs = (member: TeamMember) => Array.isArray(member.bio) ? member.bio.filter(Boolean) : member.bio ? [member.bio] : [];
const briefIntros: Record<string, string> = {
  'Ahmad Al-Nazer': 'Machine Learning and AI specialist bringing technology, thoughtful experiences and a shared vision to TEDxAmman.',
  'Tareq Sarayji': 'Data scientist and AI engineer connecting technical expertise with the people and ideas behind TEDxAmman.'
};

function readMembers(value: unknown): TeamMember[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== 'object') return [];
    const member = entry as Record<string, unknown>;
    if (typeof member.name !== 'string' || !member.name.trim() || /^(taya|kenzy)\b/i.test(member.name.trim())) return [];
    const sourceName = member.name.trim();
    const defaults = knownMember(sourceName);
    const name = defaults?.name || teamDisplayName(sourceName);
    const links = Array.isArray(member.links) ? member.links.flatMap((entry: unknown) => {
      if (!entry || typeof entry !== 'object') return [];
      const link = entry as Record<string, unknown>;
      return typeof link.icon === 'string' && typeof link.href === 'string' ? [{ icon: link.icon, href: link.href }] : [];
    }) : defaults?.links;
    const liveBio = typeof member.bio === 'string' && member.bio.trim() ? member.bio : Array.isArray(member.bio) ? member.bio.filter((p): p is string => typeof p === 'string') : defaults?.bio;
    return [{
      id: typeof member.id === 'string' ? member.id : name, name,
      role: defaults?.role || (typeof member.role === 'string' ? member.role.replace(/\b(?:sub[ -]?)?lead(?:er)?\b(?:\s+of)?/gi, '').trim() + ' Member' : 'Organizing team Member'),
      tier: defaults?.tier ?? 4,
      image: defaults?.image, image_url: typeof member.image_url === 'string' ? member.image_url : undefined,
      bio: teamNameKey(name) === 'ahmadalnazer' ? defaults?.bio : liveBio, links, badges: defaults?.badges,
      level: defaults?.level || 'member',
      department: defaults?.department || (typeof member.department === 'string' ? member.department : links?.find(link => link.icon === 'department')?.href),
      reports_to_id: typeof member.reports_to_id === 'string' ? member.reports_to_id : links?.find(link => link.icon === 'reports_to')?.href
    }];
  });
}

const publicLink = (link: TeamLink) => {
  if (!['linkedin', 'mail', 'globe', 'github', 'ted'].includes(link.icon)) return null;
  const href = link.icon === 'mail' && !link.href.startsWith('mailto:') ? `mailto:${link.href}` : link.href;
  try {
    const url = new URL(href);
    return ['https:', 'mailto:'].includes(url.protocol) ? href : null;
  } catch { return null; }
};

function MemberLinks({ member }: { member: TeamMember }) {
  const icons = { linkedin: FiLinkedin, mail: FiMail, globe: FiGlobe, github: FiGithub };
  const labels: Record<string, string> = { linkedin: 'LinkedIn', mail: 'Email', globe: 'Website', github: 'GitHub', ted: 'TED profile' };
  return <div className="team-member-links">{member.links?.map(link => {
    const href = publicLink(link);
    if (!href) return null;
    const Icon = icons[link.icon as keyof typeof icons];
    return <a key={`${link.icon}-${href}`} href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer" aria-label={`${labels[link.icon]} — ${member.name}`} title={labels[link.icon]}>{Icon ? <Icon aria-hidden="true" /> : <span aria-hidden="true" className="team-ted-mark">TED</span>}</a>;
  })}</div>;
}

function MemberPortrait({ member, priority = false }: { member: TeamMember; priority?: boolean }) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const url = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const remote = member.image_url?.startsWith('https://') ? member.image_url : member.image_url?.startsWith('/team_photos/') && url ? `${url}/storage/v1/object/public${member.image_url}` : '';
  const image = [member.image, remote].find(source => source && !failedSources.includes(source)) || '';
  return <div className="team-portrait">{image && !failedSources.includes(image) ? <img src={image} alt={member.name} loading={priority ? 'eager' : 'lazy'} decoding="async" width="600" height="800" onError={() => setFailedSources(sources => [...sources, image])} /> : <span className="team-portrait__initials" aria-label={member.name}>{member.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('')}</span>}</div>;
}

function MemberCard({ member }: { member: TeamMember }) {
  const bio = paragraphs(member);
  const level = member.level === 'lead' ? 'lead' : member.level === 'sublead' ? 'sublead' : 'member';
  return <article className={`team-member-card team-member-card--${level}`}>
    <MemberPortrait member={member} />
    <div className="team-member-copy">
      {level !== 'member' && <p className="team-rank"><span aria-hidden="true" />{level === 'lead' ? 'Department lead' : 'Sub-lead'}</p>}
      <h3>{member.name}</h3><p className="team-member-role">{member.role}</p>
      {bio.length > 0 && <p className="team-member-bio">{bio[0]}</p>}
      {bio.length > 1 && <details className="team-bio-details"><summary>More about {member.name.split(' ')[0]}</summary>{bio.slice(1).map((text, index) => <p key={index}>{text}</p>)}</details>}
      <MemberLinks member={member} />
    </div>
  </article>;
}

export default function OurTeam() {
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/.netlify/functions/public-team', { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Team unavailable'); return response.json(); })
      .then((data: { team?: unknown }) => setTeamMembers(readMembers(data.team)))
      .catch(() => { /* Local portraits and profiles keep the page available. */ });
    return () => controller.abort();
  }, []);

  const rosterByName = new Map<string, TeamMember>();
  // Deduplicate against full registered names before shortening the display names.
  for (const member of [...defaultMembers, ...teamMembers]) {
    const key = teamNameKey(member.name);
    const previous = rosterByName.get(key);
    rosterByName.set(key, { ...previous, ...member });
  }
  const roster = [...rosterByName.values()];
  const founders = roster.filter(member => member.level === 'founder');
  const leads = roster.filter(member => member.level === 'lead');
  const subLeads = roster.filter(member => member.level === 'sublead').sort((a, b) => (['Partnerships & Sponsorships', 'Operations', 'Design'].indexOf(a.department || '') - ['Partnerships & Sponsorships', 'Operations', 'Design'].indexOf(b.department || '')) || a.name.localeCompare(b.name));
  const members = roster.filter(member => member.level === 'member').sort((a, b) => a.name.localeCompare(b.name));
  const heroMembers = [...founders, ...leads, ...subLeads, ...members].slice(0, 2);

  return <>
    <SEO path="/ourteam" title="Our Team | TEDxAmman" description="Meet the founders, organizers and people bringing TEDxAmman to life. One team, a shared curiosity and a vision for what comes next." />
    <div className="team-page">
      <header className="team-hero">
        <span className="team-hero__watermark" aria-hidden="true">x</span>
        <div className="team-shell">
          <div className="team-hero__layout"><div className="team-hero__copy"><p className="team-eyebrow">TEDxAmman / The people behind the ideas</p><h1>Our team.<br /><span>Shared ambition.</span></h1><p className="team-hero__intro">A shared curiosity. A city full of possibility.<br />Meet the people making TEDxAmman happen.</p><a className="team-primary-link ted-action" href={founders.length ? '#founders' : '#organizing-team'}><span className="ted-action-label">Meet the people</span></a></div>
          {heroMembers.length > 0 && <div className="team-hero__portraits">{heroMembers.map(member => <a key={member.id} href={member.tier === 0 ? '#founders' : '#organizing-team'} aria-label={`Meet ${member.name}`}><MemberPortrait member={member} priority /><div><span>{member.name}</span><p>{member.role}</p></div></a>)}</div>}</div>
          <nav className="team-page-nav" aria-label="Explore our team">{founders.length > 0 && <a href="#founders"><span>01</span> The founders</a>}<a href="#organizing-team"><span>02</span> Organizing team</a><a href="#ted-journey"><span>03</span> Our TED journey</a></nav>
        </div>
      </header>

      {founders.length > 0 && <section id="founders" className="team-section team-founders"><div className="team-shell"><div className="team-section-heading"><div><p className="team-eyebrow">01 / The vision</p><h2>From an idea.<br /><span>To a shared experience.</span></h2></div><p>The founders bringing people, original ideas and a thoughtful experience together in Amman.</p></div><div className="team-founder-grid">{founders.map(founder => {
        const bio = paragraphs(founder);
        const intro = briefIntros[founder.name] || bio[0];
        return <article key={founder.id} className="team-founder-card"><MemberPortrait member={founder} /><div className="team-founder-copy"><p className="team-eyebrow">Founder / TEDxAmman</p><h3>{founder.name}</h3><p className="team-member-role">{founder.role}</p>{founder.badges && <div className="team-member-badges">{founder.badges.map(badge => <span key={badge}>{badge}</span>)}</div>}{intro && <p className="team-member-bio">{intro}</p>}{(briefIntros[founder.name] ? bio.length > 0 : bio.length > 1) && <details className="team-bio-details"><summary>More about {founder.name.split(' ')[0]}<span aria-hidden="true">+</span></summary>{(briefIntros[founder.name] ? bio : bio.slice(1)).map((text, index) => <p key={index}>{text}</p>)}</details>}<MemberLinks member={founder} /></div></article>;
      })}</div></div></section>}

      <section id="organizing-team" className="team-section team-organizers"><div className="team-shell"><div className="team-section-heading"><div><p className="team-eyebrow">02 / The people</p><h2>Different strengths.<br /><span>One team.</span></h2></div><p>From the stage to the guest experience, every contribution helps bring the ideas to life.</p></div>
        {leads.length > 0 && <div className="team-leads-block"><div className="team-group-heading"><div><p className="team-eyebrow">Direction & responsibility</p><h3 className="team-group-title">Department leads</h3></div><p>The people guiding our teams and bringing every detail together.</p></div><div className="team-leads-grid">{leads.map(member => <MemberCard key={member.id} member={member} />)}</div></div>}
        {subLeads.length > 0 && <div className="team-subleads-block"><div className="team-group-heading"><div><p className="team-eyebrow">Support & coordination</p><h3 className="team-group-title">Department sub-leads</h3></div><p>Working alongside our leads across partnerships, operations and design.</p></div><div className="team-members-grid">{subLeads.map(member => <MemberCard key={member.id} member={member} />)}</div></div>}
        {members.length > 0 && <div className="team-independent"><div className="team-group-heading"><div><p className="team-eyebrow">Together, we make it happen</p><h3 className="team-group-title">Our organizing community</h3></div><p>Each person brings their own skills and perspective to TEDxAmman.</p></div><div className="team-members-grid">{members.map(member => <MemberCard key={member.id} member={member} />)}</div></div>}
      </div></section>

      <section id="ted-journey" className="team-section team-journey"><div className="team-shell"><div className="team-section-heading"><div><p className="team-eyebrow">03 / A wider perspective</p><h2>Rooted in Amman.<br /><span>Connected to the world.</span></h2></div><p>From a university community to the Roman Theatre, shaped by conversations across the global TED community.</p></div><ol className="team-journey-list">{journey.map((event, index) => <li key={event.name}><span className="team-journey-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><div className="team-journey-date"><p>{event.date}</p><span>{event.kind}</span></div><div><h3>{event.name}</h3><p>{event.detail}</p></div><span className="team-journey-place">{event.place}</span></li>)}</ol><Link className="team-text-link" to="/legacy">Explore TEDxAmman 2025</Link></div></section>
      <section className="team-connect"><div className="team-shell"><div><p className="team-eyebrow">The next chapter / Beyond Why</p><h2>Great ideas need <span>people.</span></h2><p>Bring your perspective, your skills and your curiosity to the conversation.</p></div><Link className="team-primary-link ted-action" to="/join-team"><span className="ted-action-label">Explore joining the team</span></Link></div></section>
    </div>
  </>;
}
