import { useEffect, useId, useRef, useState } from 'react';
import { FiArrowLeft, FiArrowRight, FiPause, FiPlay } from 'react-icons/fi';
import { AmbientVideo } from './AmbientVideo';
import type { EventFilm } from '../content/eventFilms2025';
import './EventFilmGallery.css';

type Props = { films: EventFilm[]; carousel?: boolean; autoAdvance?: boolean; label?: string };
type Page = { start: number; size: number; cycle: number };

export function EventFilmGallery({ films, carousel = false, autoAdvance = false, label = 'TEDxAmman 2025 films' }: Props) {
  const automatic = carousel && autoAdvance;
  const [paused, setPaused] = useState(false);
  const [index, setIndex] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  const [moving, setMoving] = useState(false);
  const [page, setPage] = useState<Page>({ start: 0, size: 3, cycle: 0 });
  const [tailSpace, setTailSpace] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const pageRef = useRef(page);
  const scheduleAdvance = useRef<() => void>(() => {});
  const navigate = useRef<(direction: number) => void>(() => {});
  const id = useId();

  useEffect(() => {
    const element = track.current;
    if (!element || !carousel) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean; effectiveType?: string } }).connection;
    let visible = false;
    let allowed = false;
    let scrolling = false;
    let dragging = false;
    let focused = false;
    let step = 1;
    let capacity = 1;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    let advanceTimer: ReturnType<typeof setTimeout> | undefined;

    const updatePage = (start: number, size: number) => {
      const previous = pageRef.current;
      if (previous.start === start && previous.size === size) return;
      const next = { start, size, cycle: previous.cycle + 1 };
      pageRef.current = next;
      setPage(next);
    };
    const settle = () => {
      if (dragging) return;
      scrolling = false;
      setMoving(false);
      const start = Math.min(Math.max(0, films.length - 1), Math.round(element.scrollLeft / step));
      setIndex(start);
      updatePage(start, capacity);
      scheduleAdvance.current();
    };
    const scheduleSettle = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 180);
    };
    const scrollToStart = (start: number) => {
      scrolling = true;
      clearTimeout(advanceTimer);
      setMoving(true);
      if (Math.abs(element.scrollLeft - start * step) < 2) {
        // Restart even when all films fit on a single page.
        const next = { ...pageRef.current, cycle: pageRef.current.cycle + 1 };
        pageRef.current = next;
        setPage(next);
      }
      element.scrollTo({ left: start * step, behavior: motion.matches ? 'instant' : 'smooth' });
      scheduleSettle();
    };
    const updatePreferences = () => {
      allowed = !motion.matches && !connection?.saveData && !['slow-2g', '2g'].includes(connection?.effectiveType ?? '');
      scheduleAdvance.current();
    };
    scheduleAdvance.current = () => {
      clearTimeout(advanceTimer);
      const canAdvance = () => automatic && allowed && visible && !scrolling && !dragging && !focused && document.visibilityState === 'visible' && films.length > 0;
      if (!canAdvance()) return;
      // Give each settled group 3.2 seconds; manual navigation starts a fresh interval.
      advanceTimer = setTimeout(() => {
        if (!canAdvance()) return;
        const current = pageRef.current;
        const next = current.start + current.size;
        scrollToStart(next >= films.length ? 0 : next);
      }, 3200);
    };
    const measure = () => {
      const card = element.querySelector<HTMLElement>('.event-films__item');
      if (!card) return;
      const gap = parseFloat(getComputedStyle(element).gap || '0');
      step = card.offsetWidth + gap;
      capacity = Math.max(1, Math.floor((element.clientWidth + gap + 2) / step));
      if (automatic) {
        const finalStart = Math.floor(Math.max(0, films.length - 1) / capacity) * capacity;
        const contentWidth = films.length * step - gap;
        setTailSpace(Math.max(0, finalStart * step + element.clientWidth - contentWidth));
      }
      updatePage(Math.min(Math.max(0, films.length - 1), Math.round(element.scrollLeft / step)), capacity);
      setAtEnd(element.scrollLeft + element.clientWidth >= element.scrollWidth - 2);
      scheduleAdvance.current();
    };
    const onScroll = () => {
      scrolling = true;
      clearTimeout(advanceTimer);
      setMoving(true);
      setAtEnd(element.scrollLeft + element.clientWidth >= element.scrollWidth - 2);
      scheduleSettle();
    };
    const onPointerDown = () => { dragging = true; clearTimeout(advanceTimer); };
    const onPointerUp = () => { if (!dragging) return; dragging = false; scheduleSettle(); };
    const onFocus = (event: FocusEvent) => {
      // Keep keyboard navigation stable; mouse/touch navigation resumes autoplay.
      focused = event.target instanceof Element && event.target.matches(':focus-visible');
      scheduleAdvance.current();
    };
    const onPointerInteraction = () => { focused = false; scheduleAdvance.current(); };
    const onBlur = (event: FocusEvent) => {
      if (element.parentElement?.contains(event.relatedTarget as Node | null)) return;
      focused = false;
      scheduleAdvance.current();
    };
    navigate.current = direction => {
      const maxStart = automatic ? Math.floor(Math.max(0, films.length - 1) / capacity) * capacity : films.length - 1;
      scrollToStart(Math.max(0, Math.min(maxStart, pageRef.current.start + direction * (automatic ? capacity : 1))));
    };
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scheduleAdvance.current();
    });
    intersection.observe(element);
    element.addEventListener('scroll', onScroll);
    element.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    element.parentElement?.addEventListener('focusin', onFocus);
    element.parentElement?.addEventListener('focusout', onBlur);
    element.parentElement?.addEventListener('pointerdown', onPointerInteraction);
    document.addEventListener('visibilitychange', updatePreferences);
    motion.addEventListener('change', updatePreferences);
    connection?.addEventListener('change', updatePreferences);
    measure();
    updatePreferences();
    return () => {
      clearTimeout(settleTimer);
      clearTimeout(advanceTimer);
      resize.disconnect();
      intersection.disconnect();
      element.removeEventListener('scroll', onScroll);
      element.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      element.parentElement?.removeEventListener('focusin', onFocus);
      element.parentElement?.removeEventListener('focusout', onBlur);
      element.parentElement?.removeEventListener('pointerdown', onPointerInteraction);
      document.removeEventListener('visibilitychange', updatePreferences);
      motion.removeEventListener('change', updatePreferences);
      connection?.removeEventListener('change', updatePreferences);
      scheduleAdvance.current = () => {};
      navigate.current = () => {};
    };
  }, [carousel, automatic, films.length]);

  return <div className={`event-films ${carousel ? 'event-films--carousel' : ''}`} data-film-start={index} data-film-count={page.size}>
    <div className="event-films__toolbar">
      <p>{carousel ? <><span>{String(index + 1).padStart(2, '0')}{automatic && page.size > 1 ? `–${String(Math.min(films.length, index + page.size)).padStart(2, '0')}` : ''}</span> / {String(films.length).padStart(2, '0')} <span className="event-films__hint">Explore the moments</span></> : 'The people. The place. The feeling.'}</p>
      <div className="event-films__controls">
        {!automatic && <button className="event-films__playback" type="button" onClick={() => setPaused(value => !value)} aria-pressed={paused}><span>{paused ? <FiPlay /> : <FiPause />}</span>{paused ? 'Play films' : 'Pause films'}</button>}
        {carousel && <><button type="button" aria-label="Previous films" aria-controls={id} disabled={index === 0} onClick={() => navigate.current(-1)}><FiArrowLeft /></button><button type="button" aria-label="Next films" aria-controls={id} onClick={() => navigate.current(1)} disabled={atEnd}><FiArrowRight /></button></>}
      </div>
    </div>
    <div id={id} ref={track} className="event-films__track" role="region" aria-roledescription={carousel ? 'carousel' : undefined} aria-label={label} tabIndex={carousel ? 0 : undefined}>
      {films.map((film, i) => {
        const active = !automatic || (i >= page.start && i < page.start + page.size);
        return <figure key={film.id} className="event-films__item">
          <div className="event-films__frame"><AmbientVideo src={film.video} poster={film.poster} description={film.description} paused={paused || (automatic && (!active || moving))} loop restartKey={automatic && active ? page.cycle : undefined} /><span className="event-films__number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span></div>
          <figcaption><p className="event-films__label">{film.label}</p><h3>{film.title}</h3><p className="event-films__copy">{film.text}</p></figcaption>
        </figure>;
      })}
      {automatic && tailSpace > 0 && <div aria-hidden="true" className="event-films__spacer" style={{ flex: `0 0 ${tailSpace}px`, marginLeft: '-26px' }} />}
    </div>
    <p className="event-films__footnote">Captured at TEDxAmman 2025 · {automatic ? 'Silent films · Explore with the arrows or swipe' : 'Silent looping films'}</p>
  </div>;
}
