import { useId, useRef, useState } from 'react';
import { ArrowUpRight, Film, Images } from 'lucide-react';
import { PARTNER_PRESENTATION_2025 } from '../../content/partnerPresentation2025';
import { DashboardArchiveFilms } from './DashboardArchiveFilms';
import { DashboardArchivePhotos } from './DashboardArchivePhotos';
import './DashboardArchive.css';

const tabs = [
  { label: 'Photos', icon: Images, content: DashboardArchivePhotos },
  { label: 'Films', icon: Film, content: DashboardArchiveFilms },
] as const;

export function DashboardArchive() {
  const id = useId();
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  return <section className="p25-archive" aria-labelledby={id}>
    <header className="p25-archive__header">
      <div className="p25-archive__heading">
        <h2 id={id} tabIndex={-1}>2025 archive</h2>
        <a className="p25-source" href={PARTNER_PRESENTATION_2025.archiveUrl} target="_blank" rel="noopener noreferrer">Open public archive <ArrowUpRight size={15} aria-hidden="true" /></a>
      </div>
      <div className="p25-archive__tabs" role="tablist" aria-label="Archive media">
        {tabs.map(({ label, icon: Icon }, index) => <button key={label} type="button"
          role="tab" id={id + '-tab-' + index} aria-selected={index === active}
          aria-controls={id + '-panel-' + index} tabIndex={index === active ? 0 : -1}
          ref={element => { buttons.current[index] = element; }}
          onClick={() => setActive(index)}
          onKeyDown={event => {
            const positions: Record<string, number | undefined> = {
              ArrowLeft: (index + tabs.length - 1) % tabs.length,
              ArrowRight: (index + 1) % tabs.length,
              Home: 0,
              End: tabs.length - 1,
            };
            const target = positions[event.key];
            if (target === undefined) return;
            event.preventDefault();
            setActive(target);
            buttons.current[target]?.focus();
          }}>
          <Icon aria-hidden="true" size={17} />{label}
        </button>)}
      </div>
    </header>
    {tabs.map(({ label, content: Content }, index) => <div key={label} role="tabpanel"
      id={id + '-panel-' + index} aria-labelledby={id + '-tab-' + index} hidden={index !== active}>
      {index === active && <Content />}
    </div>)}
  </section>;
}
