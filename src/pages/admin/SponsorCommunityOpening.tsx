import { useId, useState } from 'react';
import { ArrowRight, Download, Presentation } from 'lucide-react';
import type { AudienceModel2025 } from '../../content/audienceModel';
import { PARTNER_PRESENTATION_2025 } from '../../content/partnerPresentation2025';
import highlights from '../../assets/tedxamman_highlight.mp4';
import mobileHighlights from '../../assets/tedxamman_highlight_mobile.mp4';
import communityFilm from '../../assets/ambient/community-moments.mp4';
import dinnerFilm from '../../assets/ambient/afters-conversations.mp4';
import theatre from '../../assets/moments/2025/theatre-day.webp';
import communityPoster from '../../assets/ambient/community-moments-poster.jpg';
import dinnerPoster from '../../assets/ambient/afters-conversations-poster.jpg';
import audience from '../../assets/moments/2025/community-celebration.webp';
import { DashboardAutoVideo } from './DashboardAutoVideo';
import './SponsorCommunityStory.css';

const fmt = new Intl.NumberFormat('en');
const pct = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 2 });
const share = (count: number, total: number) => pct.format(total > 0 ? count / total : 0);
const films = [
  { title: 'Event highlights', src: highlights, mobile: mobileHighlights, image: theatre },
  { title: 'Community moments', src: communityFilm, image: communityPoster },
  { title: 'The Afters gala', src: dinnerFilm, image: dinnerPoster },
];

function ArchiveFilms() {
  const [index, setIndex] = useState(0);
  const film = films[index];
  return <section className="c25-cinema" aria-label="2025 archive films">
    <div className="c25-cinema__screen">
      <DashboardAutoVideo
        key={film.src}
        className="c25-cinema__player"
        src={film.src}
        mobileSrc={film.mobile}
        poster={film.image}
        label={film.title}
      />
    </div>
    <div className="c25-film-tabs" role="group" aria-label="Choose an archive film">
      {films.map((item, i) => <button key={item.title} type="button" aria-pressed={index === i} onClick={() => setIndex(i)}>{item.title}</button>)}
    </div>
  </section>;
}

export function SponsorCommunityOpening({ model, onStart, onFit, onFullReport }: { model: AudienceModel2025; onStart?: () => void; onFit?: () => void; onFullReport?: () => void }) {
  const title = useId();
  const rows = [
    { label: 'University students', count: model.universities.reduce((a, b) => a + b.count, 0) },
    { label: 'Grade 11–12 students', count: model.schools.reduce((a, b) => a + b.count, 0) },
    { label: 'Non-student attendees', count: model.industries.reduce((a, b) => a + b.count, 0) },
  ];
  return <section className="c25-opening" aria-labelledby={title}>
    <div className="c25-cover">
      <div className="c25-cover__copy">
        <p className="c25-kicker">TEDxAmman 2025 <span>/</span> Audience report</p>
        <h2 tabIndex={-1} id={title}>Meet the<br />community.</h2>
        <div className="c25-cover__attendance"><strong>{fmt.format(model.total)}</strong><span>attendees</span></div>
        <p className="c25-cover__place">{PARTNER_PRESENTATION_2025.location} <span>·</span> {PARTNER_PRESENTATION_2025.date}</p>
        {onStart && <div className="c25-cover__actions">
          <button className="c25-start" type="button" onClick={onStart}><Presentation size={17} aria-hidden="true" />Start presentation</button>
          {onFullReport && <button className="c25-jump" type="button" onClick={onFullReport} aria-haspopup="dialog"><Download size={16} aria-hidden="true" />{PARTNER_PRESENTATION_2025.reportTitle}</button>}
          <button className="c25-jump" type="button" onClick={onFit}>Sponsor fit <ArrowRight size={15} aria-hidden="true" /></button>
        </div>}
      </div>
      <ArchiveFilms />
    </div>
    <div className="c25-room">
      <div className="c25-room__heading"><h3>Who filled the theatre?</h3><span>Share of all attendees</span></div>
      <div aria-hidden="true" className="c25-room__band">{rows.map(row => <i key={row.label} style={{ flexGrow: row.count }} />)}</div>
      <ul>{rows.map(row => <li key={row.label}><i aria-hidden="true" /><div><span>{row.label}</span>
        <p><strong>{fmt.format(row.count)}</strong><small>{share(row.count, model.total)}</small></p></div></li>)}</ul>
      <p className="c25-source">Each attendee appears in one group.</p>
    </div>
  </section>;
}

export function SponsorCommunityMap({ model }: { model: AudienceModel2025 }) {
  const title = useId();
  const universities = model.universities.reduce((t, r) => t + r.count, 0);
  const schools = model.schools.reduce((t, r) => t + r.count, 0);
  const nonStudents = model.industries.reduce((t, r) => t + r.count, 0);
  const tech = model.industries.find(r => r.id === 'technology')?.count ?? 0;
  const finance = model.industries.find(r => r.id === 'finance')?.count ?? 0;
  const branches = [
    { label: 'Students', count: universities + schools, groups: [
      { label: 'University students', count: universities }, { label: 'Grade 11–12 students', count: schools },
    ] },
    { label: 'Non-students', count: nonStudents, groups: [
      { label: 'Technology & telecom', count: tech }, { label: 'Banking & finance', count: finance },
      { label: 'Other affiliations & guests', count: nonStudents - tech - finance },
    ] },
  ];
  const educationAndTech = universities + schools + tech;
  return <section className="c25-map" aria-labelledby={title}>
    <p className="c25-kicker">Audience composition <span>/</span> Community map</p>
    <h2 id={title} tabIndex={-1}>How the audience fits together</h2>
    <p className="c25-profile__lead">Follow a branch from total attendance to the group each person was counted in.</p>
    <div className="c25-tree">
      <div className="c25-tree__root"><span>2025 attendees</span><strong>{fmt.format(model.total)}</strong></div>
      <ul className="c25-tree__branches">{branches.map(branch => <li key={branch.label}>
        <div className="c25-tree__node"><strong>{branch.label}</strong><span>{fmt.format(branch.count)} <small>· {share(branch.count, model.total)} of all</small></span></div>
        <ul className="c25-tree__leaves">{branch.groups.map(group => <li key={group.label}><span>{group.label}</span><b>{fmt.format(group.count)}</b></li>)}</ul>
      </li>)}</ul>
    </div>
    <p className="c25-map__finding"><strong>{fmt.format(educationAndTech)} attendees</strong> were students or technology and telecom affiliates. Together they made up <b>{share(educationAndTech, model.total)}</b> of the room.</p>
    <p className="c25-source">Primary groups count each attendee once.</p>
  </section>;
}

export function SponsorAudienceProfile({ model }: { model: AudienceModel2025 }) {
  const title = useId();
  const young = model.age.filter(x => x.id === 'age-18-24' || x.id === 'age-25-34').reduce((s, r) => s + r.count, 0);
  const peak = Math.max(1, ...model.age.map(row => row.count));
  return <section className="c25-profile" aria-labelledby={title}>
    <p className="c25-kicker">Audience profile <span>/</span> Age &amp; gender</p>
    <h2 tabIndex={-1} id={title}><em>{share(young, model.total)}</em> were aged 18–34.</h2>
    <p className="c25-profile__lead">{fmt.format(young)} of {fmt.format(model.total)} attendees were in these two age groups.</p>
    <div className="c25-profile__grid">
      <figure className="c25-age-chart">
        <figcaption>Age distribution <small>Attendees per group</small></figcaption>
        <ol>{model.age.map(row => <li key={row.id}>
          <div className="c25-age-column"><div className="c25-age-bar" data-highlight={row.id === 'age-18-24' || row.id === 'age-25-34'} style={{ height: (row.count / peak * 100) + '%' }}>
            <strong>{fmt.format(row.count)}</strong></div></div>
          <b>{row.label}</b><small>{share(row.count, model.total)}</small>
        </li>)}</ol>
      </figure>
      <div className="c25-profile__side">
        <img src={audience} alt="Guests celebrating together at TEDxAmman 2025" loading="lazy" />
        <div className="c25-gender">
          <h3>Reported gender</h3>
          <div className="c25-gender__bar" aria-hidden="true">{model.gender.map(r => <i key={r.id} style={{ flexGrow: r.count }} />)}</div>
          <dl>{model.gender.map(r => <div key={r.id}><dt>{r.label.replace(' attendees', '')}</dt><dd>{share(r.count, model.total)} <span>· {fmt.format(r.count)}</span></dd></div>)}</dl>
        </div>
      </div>
    </div>
    <p className="c25-source">Each percentage uses the full 2025 audience.</p>
  </section>;
}
