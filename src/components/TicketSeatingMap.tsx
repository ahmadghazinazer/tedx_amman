import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { FiMaximize2, FiMinus, FiPlus, FiX } from 'react-icons/fi';
import seatingMap from '../assets/TEDxAmmanstageseeting.webp';
import type { SeatingZone } from '../config/ticket-seating';

type Props = {
  ticketName?: string;
  zone?: SeatingZone;
  preliminary: boolean;
  classPicker?: { options: readonly { name: string }[]; onSelect: (name: string) => void };
} & ({ onExpand: (trigger: HTMLButtonElement) => void; onClose?: never } | { onClose: () => void; onExpand?: never });

export default function TicketSeatingMap({ ticketName, zone, preliminary, classPicker, onExpand, onClose }: Props) {
  const [zoom, setZoom] = useState(100);
  const viewport = useRef<HTMLDivElement>(null);
  const zoomScroll = useRef<{ left: number; top: number } | null>(null);
  const lastTicket = useRef(ticketName);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const changed = lastTicket.current !== ticketName;
    lastTicket.current = ticketName;
    const view = viewport.current;
    if (view && changed && zone?.seats.length && zoom > 100) {
      // Stay on the visitor's side of the theatre when the class spans two blocks.
      const centerX = (view.scrollLeft + view.clientWidth / 2) * 1400 / view.scrollWidth;
      const centerY = (view.scrollTop + view.clientHeight / 2) * 1050 / view.scrollHeight;
      const distance = (seat: SeatingZone['seats'][number]) => Math.hypot(seat.x - centerX, seat.y - centerY);
      const nearest = zone.seats.reduce((best, seat) => distance(seat) < distance(best) ? seat : best);
      view.scrollTo({
        left: view.scrollWidth * nearest.x / 1400 - view.clientWidth / 2,
        top: view.scrollHeight * nearest.y / 1050 - view.clientHeight / 2,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    } else if (view && zoomScroll.current) {
      view.scrollTo({ ...zoomScroll.current, behavior: 'instant' });
    }
    zoomScroll.current = null;
  }, [ticketName, zone, zoom]);

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (zoom === 100 || event.pointerType !== 'mouse' || event.button !== 0) return;
    const view = event.currentTarget;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop };
    view.setPointerCapture(event.pointerId);
  }

  function continuePan(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    event.currentTarget.scrollLeft = start.left + start.x - event.clientX;
    event.currentTarget.scrollTop = start.top + start.y - event.clientY;
  }

  function changeZoom(next: number) {
    const view = viewport.current;
    if (!view) return;
    // Preserve the current centre of the drawing, including after a visitor pans.
    const ratio = next / zoom;
    const left = (view.scrollLeft + view.clientWidth / 2) * ratio - view.clientWidth / 2;
    const top = (view.scrollTop + view.clientHeight / 2) * ratio - view.clientHeight / 2;
    zoomScroll.current = { left, top };
    setZoom(next);
  }

  return <figure className={onClose ? 'ticket-map ticket-map--expanded' : 'ticket-map'}>
    <div className="ticket-map__bar">
      <h3 id={onClose ? 'tickets-map-dialog-title' : undefined}>{onClose ? 'Roman Theater Seating Map' : 'Roman Theatre seating plan'}</h3>
      {onClose
        ? <button type="button" className="ticket-map__expand" aria-label="Close seating map" onClick={onClose}><FiX aria-hidden="true" /></button>
        : <button type="button" className="ticket-map__expand" aria-label="Enlarge Roman Theatre seating map" onClick={event => onExpand(event.currentTarget)}><FiMaximize2 aria-hidden="true" /><span>Expand</span></button>}
    </div>
    <div className="ticket-map__viewport" data-zoomed={zoom > 100} ref={viewport} role="region" aria-label="Seating diagram. Scroll or use the arrow keys to pan when zoomed in." tabIndex={zoom > 100 ? 0 : -1}
      onPointerDown={startPan} onPointerMove={continuePan} onLostPointerCapture={() => { drag.current = null; }}>
      <div className="ticket-map__drawing" style={{ width: zoom + '%' }}>
        <img src={seatingMap} alt="The Roman Theatre stage faces the Orchestra section, then Prima and the outer Maxima section. Media sections flank the Orchestra." width={1400} height={1050} loading="lazy" draggable={false} />
        {zone && <svg key={ticketName} className="ticket-map__seats" viewBox="0 0 1400 1050" aria-hidden="true" focusable="false">
          {zone.seats.map(seat => <circle key={seat.x + '-' + seat.y} className="ticket-map__seat" cx={seat.x} cy={seat.y} r={8}
            style={{ animationDelay: Math.round(seat.x / 1400 * 180) + 'ms' }} />)}
        </svg>}
      </div>
    </div>
    <div className="ticket-map__controls">
      {classPicker && ticketName
        ? <label className="ticket-map__picker">Preview ticket class
            <select value={ticketName} onChange={event => classPicker.onSelect(event.target.value)}>
              {classPicker.options.map(option => <option key={option.name} value={option.name}>{option.name}</option>)}
            </select>
          </label>
        : <span className="ticket-map__legend">{ticketName && zone && <><i aria-hidden="true" />{ticketName}</>}</span>}
      <div role="group" aria-label="Seating map zoom" className="ticket-map__zoom">
        <button type="button" aria-label="Zoom out" disabled={zoom <= 100} onClick={() => changeZoom(zoom - 50)}><FiMinus aria-hidden="true" /></button>
        <output aria-live="polite" aria-label="Zoom level">{zoom}%</output>
        <button type="button" aria-label="Zoom in" disabled={zoom >= 300} onClick={() => changeZoom(zoom + 50)}><FiPlus aria-hidden="true" /></button>
      </div>
    </div>
    {(zone || preliminary || zoom > 100) && <figcaption>{zone && 'Dots show example seats in this section. '}{zoom > 100 && 'Scroll to move around the map. '}{preliminary && 'Final 2027 seating zones are pending.'}</figcaption>}
  </figure>;
}
