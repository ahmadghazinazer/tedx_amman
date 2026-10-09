import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SEO } from './SEO';
import { AmbientVideo } from './AmbientVideo';
import speakersVideo from '../assets/ambient/speakers-desktop.mp4';
import speakersMobileVideo from '../assets/ambient/speakers-mobile.mp4';
import speakersPoster from '../assets/ambient/speakers-desktop-poster.webp';
import speakersMobilePoster from '../assets/ambient/speakers-mobile-poster.webp';
import { POTENTIAL_PILLARS, POTENTIAL_SPEAKERS_2027, POTENTIAL_SPEAKERS_NOTICE, type PotentialPillar, type PotentialSpeaker } from '../content/potentialSpeakers2027';
import './PotentialSpeakers.css';

export function PotentialSpeakerCard({ speaker, onSelect }: { speaker: PotentialSpeaker; onSelect?: (speaker: PotentialSpeaker) => void }) {
  const content = <><div className="potential-card__portrait"><img src={speaker.image} alt={speaker.name} loading="lazy" decoding="async" width="800" height="1000" /><span className="potential-card__status">Potential speaker</span></div><div className="potential-card__copy"><p className="potential-card__pillar">{speaker.pillars.map(pillar => POTENTIAL_PILLARS[pillar]).join(' / ')}</p><h3>{speaker.name}</h3><p className="potential-card__role">{speaker.title}</p><span className="potential-card__more">Discover their perspective<span aria-hidden="true">+</span></span></div></>;
  return onSelect ? <button type="button" className="potential-card" aria-label={`Read about ${speaker.name}`} onClick={() => onSelect(speaker)}>{content}</button> : <Link className="potential-card" to="/speakers#voices">{content}</Link>;
}

export default function PotentialSpeakersPage({ children }: { children?: ReactNode }) {
  const [filter, setFilter] = useState<PotentialPillar | 'all'>('all');
  const [selected, setSelected] = useState<PotentialSpeaker | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const filtered = POTENTIAL_SPEAKERS_2027.filter(speaker => filter === 'all' || speaker.pillars.includes(filter));

  useEffect(() => {
    if (!selected || !dialog.current) return;
    dialog.current.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [selected]);

  return <>
    <SEO title="TEDxAmman 2027 Potential Speakers | Beyond Why" description="Explore the potential voices of Beyond Why: technology, peacebuilding, creativity and community. This proposed TEDxAmman 2027 lineup is not confirmed." />
    <div className="potential-page">
      <header className="potential-film" aria-labelledby="potential-film-title">
        <AmbientVideo
          src={speakersVideo}
          mobileSrc={speakersMobileVideo}
          poster={speakersPoster}
          mobilePoster={speakersMobilePoster}
          description="A speaker on the TEDxAmman 2025 stage at the Roman Theatre, with the audience surrounding the stage"
          className="potential-film__video"
          priority
        />
        <div className="potential-film__shade" aria-hidden="true" />
        <div className="potential-shell potential-film__content">
          <p className="potential-eyebrow">TEDxAmman 2027 / Beyond Why</p>
          <h1 id="potential-film-title">Ideas take<br /><em>the stage.</em></h1>
          <p className="potential-film__intro">Different perspectives. Shared possibility.<br />Discover the potential voices of our next chapter.</p>
          <a className="potential-text-link potential-film__link" href="#speaker-lineup">Meet the potential speakers</a>
        </div>
        <div className="potential-shell potential-film__footer">
          <a href="#speaker-lineup" className="potential-film__scroll"><span aria-hidden="true" />Scroll to discover</a>
          <p>From the TEDxAmman 2025 stage</p>
        </div>
      </header>
      <section id="speaker-lineup" className="potential-intro" aria-labelledby="potential-lineup-title">
        <div className="potential-shell"><p className="potential-eyebrow">TEDxAmman 2027 / Beyond Why</p><h2 id="potential-lineup-title"><span>TEDxAmman 2027</span><br />Potential <em>Speakers</em></h2><div className="potential-intro__bottom"><p>Different perspectives.<br /><strong>One conversation about what comes next.</strong></p><a href="#voices" className="potential-text-link">Meet the potential voices</a></div></div>
        <span aria-hidden="true" className="potential-intro__year">2027</span>
      </section>
      <section id="voices" className="potential-shell potential-voices" aria-label="Potential speaker profiles">
        <div className="potential-filter-bar"><div role="group" aria-label="Filter speakers by pillar" className="potential-filters">{(['all', 'yps', 'tech', 'self'] as const).map(pillar => <button type="button" key={pillar} aria-pressed={filter === pillar} onClick={() => setFilter(pillar)}>{pillar === 'all' ? 'All perspectives' : POTENTIAL_PILLARS[pillar]}</button>)}</div><p aria-live="polite">{filtered.length} potential voices</p></div>
        <div className="potential-grid">{filtered.map(speaker => <PotentialSpeakerCard key={speaker.id} speaker={speaker} onSelect={setSelected} />)}</div>
      </section>
      {children}
      <section className="potential-archive potential-shell"><div><p className="potential-eyebrow">The ideas that brought us here</p><h2>Revisit the voices of <span>2025.</span></h2><p>Meet the speakers, discover their stories and watch their talks from The Power of Why.</p></div><Link to="/legacy#talks" className="potential-archive__link">Explore TEDxAmman 2025 speakers</Link></section>
      <p className="potential-notice potential-shell">{POTENTIAL_SPEAKERS_NOTICE}</p>
    </div>
    <dialog ref={dialog} className="potential-dialog" aria-labelledby="potential-profile-name" onClose={() => setSelected(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {selected && <div className="potential-profile"><button type="button" autoFocus className="potential-profile__close" aria-label="Close speaker profile" onClick={() => dialog.current?.close()}>×</button><img src={selected.image} alt={selected.name} width="800" height="1000" /><div className="potential-profile__copy"><p className="potential-eyebrow">Potential speaker / TEDxAmman 2027</p><h2 id="potential-profile-name">{selected.name}</h2><p className="potential-profile__role">{selected.title}</p><div className="potential-profile__pillars">{selected.pillars.map(pillar => <Link key={pillar} to={`/theme#pillar-${pillar}`} onClick={() => dialog.current?.close()}>{POTENTIAL_PILLARS[pillar]}</Link>)}</div><p>{selected.bio}</p><div className="potential-profile__connection"><h3>The Beyond Why connection</h3><p>{selected.connection}</p></div><p className="potential-profile__note">A proposed perspective. Participation has not been confirmed.</p></div></div>}
    </dialog>
  </>;
}

export function HomePotentialSpeakers() {
  const previews = ['amjad', 'alaa', 'rana'].map(id => POTENTIAL_SPEAKERS_2027.find(speaker => speaker.id === id)!);
  return <section id="speakers" className="home-potential-speakers" aria-labelledby="home-speakers-title"><div className="potential-shell"><div className="home-potential-speakers__intro"><p className="potential-eyebrow">The potential voices of Beyond Why</p><h2 id="home-speakers-title">TEDxAmman 2027<br /><span>Potential Speakers</span></h2><p>Ideas that build. Stories that connect. Perspectives that move us forward.</p></div><div className="home-potential-grid">{previews.map(speaker => <PotentialSpeakerCard key={speaker.id} speaker={speaker} />)}</div><div className="home-potential-speakers__footer"><p>A proposed lineup. Participation is not confirmed.</p><Link className="potential-archive__link" to="/speakers">Explore all potential speakers</Link></div></div></section>;
}
