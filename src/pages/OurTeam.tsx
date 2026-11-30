import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '../components/SEO';
import { FiLinkedin, FiMail, FiGlobe, FiGithub } from 'react-icons/fi';
import { publicTeamLinks, readPublicTeam, teamNameKey, type TeamMember } from '../utils/public-team';
import './OurTeam.css';

const founderBadges: Record<string, string[]> = {
  ahmadalnazer: ['CISM', 'Google ML Engineer', 'GenAI'],
  tareqsarayji: ['Data Scientist', 'ML Engineer', 'GenAI'],
};

const journey = [
  { date: '2023 – 2026', name: 'TEDxPSUT', place: 'Amman, Jordan', kind: 'Locally organized', detail: 'TEDxPSUT editions in March 2023, March 2024, May 2025 and May 2026; TEDxPSUT Live in April 2024; and Salon events in December 2023 and July 2024.' },
  { date: 'November 2023', name: 'TEDxWeekend Verona', place: 'Verona, Italy', kind: 'TED community', detail: 'Connecting with the wider community of TEDx organizers.' },
  { date: 'October 2024', name: 'TEDNext', place: 'Atlanta, USA', kind: 'TED community', detail: 'New perspectives, conversations and ideas from the global TED community.' },
  { date: 'September 2025', name: 'TED AI', place: 'San Francisco, USA', kind: 'TED community', detail: 'Exploring artificial intelligence and its place in our shared future.' },
  { date: '4 October 2025', name: 'TEDxAmman', place: 'Roman Theatre, Amman', kind: 'Locally organized', detail: 'The Power of Why brought more than 4,000 people together under the Royal Patronage of HRH Princess Sumaya bint El Hassan.' },
  { date: 'October 2025', name: 'TED Global Idea Search', place: 'Amman, Jordan', kind: 'Locally organized', detail: 'Regional voices joined an international search for ideas through the TEDxAmman stage.' },
  { date: 'April 2026', name: 'TED 2026', place: 'Vancouver, Canada', kind: 'TED community', detail: 'Continuing the journey through the global TED community.' }
];

const leadDisplayOrder = new Map([
  'Taya Jarra', 'Kenzy Dwiek', 'Sanad Shahatit',
  'Yara Siddig', 'Marah Qatouni', 'Ahmad Al Kayid',
].map((name, index) => [teamNameKey(name), index]));
const paragraphs = (member: TeamMember) => Array.isArray(member.bio) ? member.bio.filter(Boolean) : member.bio ? [member.bio] : [];
const briefIntros: Record<string, string> = {
  'Ahmad Al-Nazer': 'Machine Learning and AI specialist bringing technology, thoughtful experiences and a shared vision to TEDxAmman.',
  'Tareq Sarayji': 'Data scientist and AI engineer connecting technical expertise with the people and ideas behind TEDxAmman.'
};

function MemberLinks({ member }: { member: TeamMember }) {
  const icons = { linkedin: FiLinkedin, mail: FiMail, globe: FiGlobe, github: FiGithub };
  const labels: Record<string, string> = { linkedin: 'LinkedIn', mail: 'Email', globe: 'Website', github: 'GitHub', ted: 'TED profile' };
  return <div className="team-member-links">{publicTeamLinks(member).map(link => {
    const href = link.href;
    const Icon = icons[link.icon as keyof typeof icons];
    return <a key={`${link.icon}-${href}`} href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer" aria-label={`${labels[link.icon]} — ${member.name}`} title={labels[link.icon]}>{Icon ? <Icon aria-hidden="true" /> : <span aria-hidden="true" className="team-ted-mark">TED</span>}</a>;
  })}</div>;
}

function MemberPortrait({ member, priority = false }: { member: TeamMember; priority?: boolean }) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const url = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const remote = member.image_url?.startsWith('https://') ? member.image_url : member.image_url?.startsWith('/team_photos/') && url ? `${url}/storage/v1/object/public${member.image_url}` : '';
  const image = [remote, member.image].find(source => source && !failedSources.includes(source)) || '';
  return <div className="team-portrait">{image && !failedSources.includes(image) ? <img src={image} alt={member.name} loading={priority ? 'eager' : 'lazy'} decoding="async" width="600" height="800" onError={() => setFailedSources(sources => [...sources, image])} /> : <span className="team-portrait__initials" aria-label={member.name}>{member.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('')}</span>}</div>;
}

function MemberCard({ member }: { member: TeamMember }) {
  const bio = paragraphs(member);
  const level = member.level === 'lead' ? 'lead' : member.level === 'sublead' ? 'sublead' : 'member';
  const rank = member.tier === 1 ? 'Executive leadership'
    : level === 'sublead' ? 'Sub-lead'
    : /co[ -]?lead/i.test(member.role) ? 'Department co-lead' : 'Department lead';
  return <article className={`team-member-card team-member-card--${level}`}>
    <MemberPortrait member={member} />
    <div className="team-member-copy">
      {level !== 'member' && <p className="team-rank"><span aria-hidden="true" />{rank}</p>}
      <h3>{member.name}</h3><p className="team-member-role">{member.role}</p>
      {bio.length > 0 && <p className="team-member-bio">{bio[0]}</p>}
      {bio.length > 1 && <details className="team-bio-details"><summary>More about {member.name.split(' ')[0]}</summary>{bio.slice(1).map((text, index) => <p key={index}>{text}</p>)}</details>}
      <MemberLinks member={member} />
    </div>
  </article>;
}

const searchKey = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export default function OurTeam() {
  const [teamMembers, setTeamMembers] = useState<TeamMember[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setLoadFailed(false);
    fetch('/.netlify/functions/public-team', { signal: controller.signal, cache: 'no-store' })
      .then(response => { if (!response.ok) throw new Error('Team unavailable'); return response.json(); })
      .then((data: { team?: unknown }) => { if (!controller.signal.aborted) setTeamMembers(readPublicTeam(data.team, [])); })
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  // An empty or smaller live roster is authoritative, including removals.
  const roster = teamMembers ?? [];
  const founders = roster.filter(member => member.level === 'founder');
  const leads = roster.filter(member => member.level === 'lead').sort((a, b) =>
    (leadDisplayOrder.get(teamNameKey(a.name)) ?? leadDisplayOrder.size) -
    (leadDisplayOrder.get(teamNameKey(b.name)) ?? leadDisplayOrder.size) || a.name.localeCompare(b.name));
  const subLeads = roster.filter(member => member.level === 'sublead').sort((a, b) => (['Partnerships', 'Operations', 'Design'].indexOf(a.department || '') - ['Partnerships', 'Operations', 'Design'].indexOf(b.department || '')) || a.name.localeCompare(b.name));
  const members = roster.filter(member => member.level === 'member').sort((a, b) => a.name.localeCompare(b.name));
  const ordered = [...founders, ...leads, ...subLeads, ...members];
  const heroMembers = ordered.slice(0, 2);
  const loading = teamMembers === null && !loadFailed;
  const departments = Array.from(new Set(roster.map(member => member.department).filter((name): name is string => Boolean(name)))).sort((a,b) => a.localeCompare(b));
  const filtering = Boolean(query.trim() || department);
  const terms = searchKey(query).split(' ').filter(Boolean);
  const matches = ordered.filter(member => {
    if (department && member.department !== department) return false;
    const text = searchKey([member.name, member.role, member.department].join(' '));
    return terms.every(term => text.includes(term));
  });


  return <>
    <SEO path="/ourteam" title="Our Team | TEDxAmman" description="Meet the founders, organizers and people bringing TEDxAmman to life. One team, a shared curiosity and a vision for what comes next." />
    <div className="team-page">
      <header className="team-hero">
        <span className="team-hero__watermark" aria-hidden="true">x</span>
        <div className="team-shell">
          <div className="team-hero__layout"><div className="team-hero__copy"><p className="team-eyebrow">TEDxAmman / The people behind the ideas</p><h1>Our team.<br /><span>Shared ambition.</span></h1><p className="team-hero__intro">A shared curiosity. A city full of possibility.<br />Meet the people making TEDxAmman happen.</p><a className="team-primary-link ted-action" href={founders.length ? '#founders' : '#organizing-team'}><span className="ted-action-label">Meet the people</span></a></div>
          {(heroMembers.length > 0 || loading) && <div className="team-hero__portraits">
            {loading && [0, 1].map(index => <div key={index} className="team-hero__person team-hero__placeholder" aria-hidden="true"><div className="team-portrait" /><div className="team-hero__caption" /></div>)}
            {heroMembers.map(member => <a className="team-hero__person" key={member.id} href={member.tier === 0 ? '#founders' : '#organizing-team'} aria-label={`Meet ${member.name}`}><MemberPortrait member={member} priority /><div className="team-hero__caption"><span>{member.name}</span><p>{member.role}</p></div></a>)}</div>}</div>
          <nav className="team-page-nav" aria-label="Explore our team">{(founders.length > 0 || loading) && <a href="#founders" style={loading ? {visibility: 'hidden'} : undefined}><span>01</span> The founders</a>}<a href="#organizing-team"><span>02</span> Organizing team</a><a href="#ted-journey"><span>03</span> Our TED journey</a></nav>
        </div>
      </header>

      {founders.length > 0 && <section id="founders" className="team-section team-founders"><div className="team-shell"><div className="team-section-heading"><div><p className="team-eyebrow">01 / The vision</p><h2>From an idea.<br /><span>To a shared experience.</span></h2></div><p>The founders bringing people, original ideas and a thoughtful experience together in Amman.</p></div><div className="team-founder-grid">{founders.map(founder => {
        const bio = paragraphs(founder);
        const badges = founderBadges[teamNameKey(founder.name)];
        const intro = briefIntros[founder.name] || bio[0];
        return <article key={founder.id} className="team-founder-card"><MemberPortrait member={founder} /><div className="team-founder-copy"><p className="team-eyebrow">Founder / TEDxAmman</p><h3>{founder.name}</h3><p className="team-member-role">{founder.role}</p>{badges && <div className="team-member-badges">{badges.map(badge => <span key={badge}>{badge}</span>)}</div>}{intro && <p className="team-member-bio">{intro}</p>}{(briefIntros[founder.name] ? bio.length > 0 : bio.length > 1) && <details className="team-bio-details"><summary>More about {founder.name.split(' ')[0]}<span aria-hidden="true">+</span></summary>{(briefIntros[founder.name] ? bio : bio.slice(1)).map((text, index) => <p key={index}>{text}</p>)}</details>}<MemberLinks member={founder} /></div></article>;
      })}</div></div></section>}

      <section id="organizing-team" className="team-section team-organizers"><div className="team-shell"><div className="team-section-heading"><div><p className="team-eyebrow">02 / The people</p><h2>Different strengths.<br /><span>One team.</span></h2></div><p>From the stage to the guest experience, every contribution helps bring the ideas to life.</p></div>
        {teamMembers === null && (loadFailed
          ? <div role="alert"><p>The team directory is temporarily unavailable.</p><button type="button" className="team-text-link" onClick={() => setAttempt(value => value + 1)}>Try again</button></div>
          : <p role="status">Loading the team directory…</p>)}
        {teamMembers && roster.length === 0 && <p role="status">Team profiles will appear here as they are published.</p>}
        {roster.length > 0 && <div className="team-directory">
          <div className="team-directory__filters" role="search" aria-label="Find a teammate">
            <div><label htmlFor="find-teammate">Find a teammate</label><input id="find-teammate" type="search" placeholder="Name or role" value={query} onChange={event => setQuery(event.target.value)} /></div>
            <div><label htmlFor="team-department">Department</label><select id="team-department" value={department} onChange={event => setDepartment(event.target.value)}>
              <option value="">All departments</option>
              {departments.map(name => <option key={name}>{name}</option>)}
            </select></div>
            {filtering && <button type="button" onClick={() => { setQuery(''); setDepartment(''); }}>Clear filters</button>}
          </div>
          <p role="status" className="team-directory__count">{filtering ? matches.length ? `${matches.length} ${matches.length === 1 ? 'person matches' : 'people match'} your search.` : 'No matching team members. Try a different name or department.' : ''}</p>
          {filtering && matches.length > 0 && <div className="team-members-grid">{matches.map(member => <MemberCard key={member.id} member={member} />)}</div>}
        </div>}
        {!filtering && leads.length > 0 && <div className="team-leads-block"><div className="team-group-heading"><div><p className="team-eyebrow">Direction & responsibility</p><h3 className="team-group-title">Department leads</h3></div><p>The people guiding our teams and bringing every detail together.</p></div><div className="team-leads-grid">{leads.map(member => <MemberCard key={member.id} member={member} />)}</div></div>}
        {!filtering && subLeads.length > 0 && <div className="team-subleads-block"><div className="team-group-heading"><div><p className="team-eyebrow">Support & coordination</p><h3 className="team-group-title">Department sub-leads</h3></div><p>Working alongside our leads across partnerships, operations and design.</p></div><div className="team-members-grid">{subLeads.map(member => <MemberCard key={member.id} member={member} />)}</div></div>}
        {!filtering && members.length > 0 && <div className="team-independent"><div className="team-group-heading"><div><p className="team-eyebrow">Together, we make it happen</p><h3 className="team-group-title">Our organizing community</h3></div><p>Each person brings their own skills and perspective to TEDxAmman.</p></div><div className="team-members-grid">{members.map(member => <MemberCard key={member.id} member={member} />)}</div></div>}
      </div></section>

      <section id="ted-journey" className="team-section team-journey"><div className="team-shell"><div className="team-section-heading"><div><p className="team-eyebrow">03 / A wider perspective</p><h2>Rooted in Amman.<br /><span>Connected to the world.</span></h2></div><p>From a university community to the Roman Theatre, shaped by conversations across the global TED community.</p></div><ol className="team-journey-list">{journey.map((event, index) => <li key={event.name}><span className="team-journey-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><div className="team-journey-date"><p>{event.date}</p><span>{event.kind}</span></div><div><h3>{event.name}</h3><p>{event.detail}</p></div><span className="team-journey-place">{event.place}</span></li>)}</ol><Link className="team-text-link" to="/legacy">Explore TEDxAmman 2025</Link></div></section>
      <section className="team-connect"><div className="team-shell"><div><p className="team-eyebrow">The next chapter / Beyond Why</p><h2>Great ideas need <span>people.</span></h2><p>Bring your perspective, your skills and your curiosity to the conversation.</p></div><Link className="team-primary-link ted-action" to="/join-team"><span className="ted-action-label">Explore joining the team</span></Link></div></section>
    </div>
  </>;
}
