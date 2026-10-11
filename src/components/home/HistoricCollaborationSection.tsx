import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';
import { EventFilmGallery } from '../EventFilmGallery';
import { eventFilms2025 } from '../../content/eventFilms2025';
import './HistoricCollaborationSection.css';

export function HistoricCollaborationSection() {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    let visible = false;
    const update = () => setActive(visible && document.visibilityState === 'visible');
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    if (section.current) observer.observe(section.current);
    document.addEventListener('visibilitychange', update);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);
  return <section id="beyond-why-films" ref={section} className={`home-beyond ${active ? 'home-beyond--active' : ''}`} aria-labelledby="home-beyond-title">
    <div className="home-beyond__backdrop" aria-hidden="true"><span>BEYOND</span><span>WHY</span></div>
    <div className="home-beyond__shell">
      <div className="home-beyond__intro">
        <div><p className="home-beyond__eyebrow">The story continues / TEDxAmman</p><h2 id="home-beyond-title">2025 was unforgettable.<br />2027 goes <span>beyond.</span></h2></div>
        <div className="home-beyond__next"><p>We came together to ask why.<br />Now, we turn curiosity into possibility.</p><Link to="/theme">Discover Beyond Why <FiArrowUpRight aria-hidden="true" /></Link></div>
      </div>
      <EventFilmGallery films={eventFilms2025} carousel autoAdvance label="Explore eleven films from TEDxAmman 2025" />
      <div className="home-beyond__footer"><p>Beyond YPS <span>/</span> Beyond Intelligence <span>/</span> Beyond Self</p><Link to="/legacy#in-motion">Relive the 2025 edition <FiArrowUpRight aria-hidden="true" /></Link></div>
    </div>
  </section>;
}
export default HistoricCollaborationSection;
