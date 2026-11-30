import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SEO } from './SEO';
import { AmbientVideo } from './AmbientVideo';
import speakersVideo from '../assets/ambient/speakers-desktop.mp4';
import speakersMobileVideo from '../assets/ambient/speakers-mobile.mp4';
import speakersPoster from '../assets/ambient/speakers-desktop-poster.webp';
import speakersMobilePoster from '../assets/ambient/speakers-mobile-poster.webp';
import { POTENTIAL_PILLARS, POTENTIAL_SPEAKERS_NOTICE, type PotentialPillar, type PotentialSpeaker } from '../content/potentialSpeakers2027';
import './PotentialSpeakers.css';
import { usePotentialSpeakers } from '../hooks/usePotentialSpeakers';

export function PotentialSpeakerCard({ speaker, onSelect }: { speaker: PotentialSpeaker; onSelect?: (speaker: PotentialSpeaker) => void }) {
  const institutional = speaker.id === 'unfpa';
  const content = <><div className={`potential-card__portrait${institutional ? ' potential-card__portrait--institutional' : ''}`}><img src={speaker.image} alt={institutional ? 'UNFPA — proposed institutional voice' : speaker.name} loading="lazy" decoding="async" width="800" height="1000" /></div><div className="potential-card__copy"><p className="potential-card__pillar">{speaker.pillars.map(pillar => POTENTIAL_PILLARS[pillar]).join(' / ')}</p><h3>{speaker.name}</h3><p className="potential-card__role">{speaker.title}</p><span className="potential-card__more">Discover their perspective<span aria-hidden="true">+</span></span></div></>;
  return onSelect ? <button type="button" className="potential-card" aria-label={`Read about ${speaker.name}`} onClick={() => onSelect(speaker)}>{content}</button> : <Link className="potential-card" to="/speakers#voices">{content}</Link>;
}

export default function PotentialSpeakersPage({ children }: { children?: ReactNode }) {
  const [filter, setFilter] = useState<PotentialPillar | 'all'>('all');
  const [selected, setSelected] = useState<PotentialSpeaker | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { speakers, loading, error, reload } = usePotentialSpeakers();
  const filtered = speakers.filter(speaker => filter === 'all' || speaker.pillars.includes(filter));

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
          interactiveHero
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
        <LineupStatus loading={loading} error={error} empty={!filtered.length} reload={reload} /><div className="potential-grid">{filtered.map(speaker => <PotentialSpeakerCard key={speaker.id} speaker={speaker} onSelect={setSelected} />)}</div>
      </section>
      {children}
      <section className="potential-archive potential-shell"><div><p className="potential-eyebrow">The ideas that brought us here</p><h2>Revisit the voices of <span>2025.</span></h2><p>Meet the speakers, discover their stories and watch their talks from The Power of Why.</p></div><Link to="/legacy#talks" className="potential-archive__link">Explore TEDxAmman 2025 speakers</Link></section>
      <p className="potential-notice potential-shell">{POTENTIAL_SPEAKERS_NOTICE}</p>
    </div>
    <dialog ref={dialog} className="potential-dialog" aria-labelledby="potential-profile-name" onClose={() => setSelected(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {selected && <div className={`potential-profile${selected.id === 'unfpa' ? ' potential-profile--institutional' : ''}`}><button type="button" autoFocus className="potential-profile__close" aria-label="Close speaker profile" onClick={() => dialog.current?.close()}>×</button><img src={selected.image} alt={selected.name} width="800" height="1000" /><div className="potential-profile__copy"><p className="potential-eyebrow">{selected.id === 'unfpa' ? 'Proposed institutional voice' : 'Potential speaker'} / TEDxAmman 2027</p><h2 id="potential-profile-name">{selected.name}</h2><p className="potential-profile__role">{selected.title}</p><div className="potential-profile__pillars">{selected.pillars.map(pillar => <Link key={pillar} to={`/theme#pillar-${pillar}`} onClick={() => dialog.current?.close()}>{POTENTIAL_PILLARS[pillar]}</Link>)}</div><p>{selected.bio}</p><div className="potential-profile__connection"><h3>The Beyond Why connection</h3><p>{selected.connection}</p></div><p className="potential-profile__note">A proposed perspective. Participation has not been confirmed.</p></div></div>}
    </dialog>
  </>;
}

export function HomePotentialSpeakers() {
  const featured = ['amjad', 'alaa', 'rana'];
  const { speakers: lineup, loading, error, reload } = usePotentialSpeakers();
  const speakers = [...lineup].sort((a,b) => {
    // Preserve the preview's original opening group; managed rows retain their chosen order.
    if ('display_order' in a && 'display_order' in b) return 0;
    return (featured.includes(a.id) ? featured.indexOf(a.id) : 99) - (featured.includes(b.id) ? featured.indexOf(b.id) : 99);
  });
  const track = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({ first: 1, last: 3, atStart: true, atEnd: false });
  const [tail, setTail] = useState({ width: 0, gap: 0 });
  const move = useRef<(direction: number) => void>(() => {});

  useEffect(() => {
    const element = track.current;
    if (!element || !speakers.length) return;
    const shell = element.parentElement;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let scrolling = false;
    let dragging = false;
    let focused = false;
    let start = 0;
    let capacity = 3;
    let step = 1;
    let advanceTimer: ReturnType<typeof setTimeout> | undefined;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const finalStart = () => Math.floor((speakers.length - 1) / capacity) * capacity;
    const scheduleAdvance = () => {
      clearTimeout(advanceTimer);
      if (!visible || motion.matches || scrolling || dragging || focused || document.visibilityState !== 'visible') return;
      advanceTimer = setTimeout(() => goTo(start + capacity >= speakers.length ? 0 : start + capacity), 1800);
    };
    const updateRange = () => {
      start = Math.min(speakers.length - 1, Math.max(0, Math.round(element.scrollLeft / step)));
      setRange({ first: start + 1, last: Math.min(speakers.length, start + capacity), atStart: start === 0, atEnd: start >= finalStart() });
    };
    const settle = () => {
      if (dragging) return;
      scrolling = false;
      updateRange();
      scheduleAdvance();
    };
    const scheduleSettle = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 180);
    };
    const goTo = (next: number) => {
      scrolling = true;
      clearTimeout(advanceTimer);
      element.scrollTo({ left: next * step, behavior: motion.matches ? 'instant' : 'smooth' });
      scheduleSettle();
    };
    const measure = () => {
      const card = element.firstElementChild as HTMLElement | null;
      if (!card) return;
      const gap = parseFloat(getComputedStyle(element).columnGap) || 0;
      step = card.getBoundingClientRect().width + gap;
      capacity = Math.max(1, Math.floor((element.clientWidth + gap + 1) / step));
      // Let the last group align left without repeating speakers from the previous group.
      setTail({ width: Math.max(0, finalStart() * step + element.clientWidth - (speakers.length * step - gap)), gap });
      updateRange();
      scheduleAdvance();
    };
    const onScroll = () => {
      scrolling = true;
      clearTimeout(advanceTimer);
      updateRange();
      scheduleSettle();
    };
    const onPointerDown = () => { dragging = true; clearTimeout(advanceTimer); };
    const onPointerUp = () => { if (!dragging) return; dragging = false; scheduleSettle(); };
    const onFocus = (event: FocusEvent) => {
      focused = event.target instanceof Element && event.target.matches(':focus-visible');
      scheduleAdvance();
    };
    const onBlur = (event: FocusEvent) => {
      if (shell?.contains(event.relatedTarget as Node | null)) return;
      focused = false;
      scheduleAdvance();
    };
    const onPointerInteraction = () => { focused = false; scheduleAdvance(); };
    move.current = direction => goTo(Math.max(0, Math.min(finalStart(), start + direction * capacity)));
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scheduleAdvance();
    });
    intersection.observe(element);
    element.addEventListener('scroll', onScroll, { passive: true });
    element.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    shell?.addEventListener('focusin', onFocus);
    shell?.addEventListener('focusout', onBlur);
    shell?.addEventListener('pointerdown', onPointerInteraction);
    document.addEventListener('visibilitychange', scheduleAdvance);
    motion.addEventListener('change', scheduleAdvance);
    measure();
    return () => {
      clearTimeout(advanceTimer);
      clearTimeout(settleTimer);
      resize.disconnect();
      intersection.disconnect();
      element.removeEventListener('scroll', onScroll);
      element.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      shell?.removeEventListener('focusin', onFocus);
      shell?.removeEventListener('focusout', onBlur);
      shell?.removeEventListener('pointerdown', onPointerInteraction);
      document.removeEventListener('visibilitychange', scheduleAdvance);
      motion.removeEventListener('change', scheduleAdvance);
      move.current = () => {};
    };
  }, [speakers.length]);

  return <section id="speakers" className="home-potential-speakers" aria-labelledby="home-speakers-title"><div className="potential-shell"><div className="home-potential-speakers__intro"><p className="potential-eyebrow">The potential voices of Beyond Why</p><h2 id="home-speakers-title">TEDxAmman 2027<br /><span>Potential Speakers</span></h2><p>Ideas that build. Stories that connect. Perspectives that move us forward.</p></div>
    <LineupStatus loading={loading} error={error} empty={!speakers.length} reload={reload} /><div ref={track} id="home-speaker-track" className="home-potential-grid" role="region" aria-label="Browse all potential speakers" tabIndex={0}>{speakers.map(speaker => <PotentialSpeakerCard key={speaker.id} speaker={speaker} />)}{tail.width > 0 && <div aria-hidden="true" style={{ flex: `0 0 ${tail.width}px`, marginLeft: -tail.gap }} />}</div>
    {speakers.length > 0 && <div className="home-speaker-navigation">
      <p>More perspectives<span>Browse all {speakers.length} potential voices</span></p>
      <div className="home-speaker-navigation__controls">
        <button type="button" aria-label="Previous potential speakers" aria-controls="home-speaker-track" disabled={range.atStart} onClick={() => move.current(-1)}><ArrowLeft size={18} aria-hidden="true" /></button>
        <span className="home-speaker-navigation__count"><b>{String(range.first).padStart(2, '0')}–{String(range.last).padStart(2, '0')}</b><span> / {speakers.length}</span></span>
        <button type="button" aria-label="Next potential speakers" aria-controls="home-speaker-track" disabled={range.atEnd} onClick={() => move.current(1)}><ArrowRight size={18} aria-hidden="true" /></button>
      </div>
    </div>
    }<div className="home-potential-speakers__footer"><p>A proposed lineup. Participation is not confirmed.</p><Link className="potential-archive__link" to="/speakers">Explore all potential speakers</Link></div></div></section>;
}

function LineupStatus({loading,error,empty,reload}:{loading:boolean;error:boolean;empty:boolean;reload:()=>void}) {
 if (!loading && !error && !empty) return null;
 return <div className="potential-lineup-status" role="status"><p>{loading ? 'Discovering the potential voices…' : error ? 'The potential lineup is temporarily unavailable.' : 'More perspectives are on their way. Stay tuned for our next voices.'}</p>{error && <button type="button" onClick={reload}>Try again</button>}</div>;
}
