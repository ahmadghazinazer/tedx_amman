import { useId, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { newFilms2025, type EventFilm } from '../../content/eventFilms2025';
import { performances2025 } from '../../content/performances2025';
import highlightVideo from '../../assets/tedxamman_highlight.mp4';
import mobileHighlight from '../../assets/tedxamman_highlight_mobile.mp4';
import highlightPoster from '../../../assets/audience-cq7cgpnr.jpg?optimized';
import { DashboardAutoVideo } from './DashboardAutoVideo';
import { useDashboardReducedMotion } from './useDashboardReducedMotion';
import './DashboardArchiveFilms.css';

function FilmGrid({ films, autoEnabled }: { films: EventFilm[]; autoEnabled?: boolean }) {
  return <div className="p25-archive-films__grid">
    {films.map(film => <figure className="p25-archive-films__card" key={film.id}>
      <DashboardAutoVideo className="p25-archive-films__frame" src={film.video} poster={film.poster}
        label={film.title} autoEnabled={autoEnabled} loop />
      <figcaption>
        <p className="p25-archive-films__category">{film.label}</p>
        <h4>{film.title}</h4>
        <p className="p25-archive-films__caption">{film.description}</p>
      </figcaption>
    </figure>)}
  </div>;
}

export function DashboardArchiveFilms() {
  const id = useId();
  const reducedMotion = useDashboardReducedMotion();
  const [autoEnabled, setAutoEnabled] = useState<boolean>();
  const autoplay = autoEnabled ?? !reducedMotion;
  const PlaybackIcon = autoplay ? Pause : Play;

  return <div className="p25-archive-films">
    <section aria-labelledby={id + '-highlights'}>
      <div className="p25-archive-films__feature">
        <div className="p25-archive-films__intro">
          <p className="p25-archive-films__category">Conference highlights</p>
          <h3 className="p25-archive-films__title" id={id + '-highlights'}>Feel the <span>atmosphere.</span></h3>
          <p>Watch the talks, music and applause at Amman’s Roman Theatre on 4 October 2025.</p>
          <button type="button" className="p25-archive-films__playback" onClick={() => setAutoEnabled(!autoplay)}>
            <PlaybackIcon size={16} aria-hidden="true" />{autoplay ? 'Pause films' : 'Play films'}
          </button>
        </div>
        <DashboardAutoVideo className="p25-archive-films__frame"
          src={highlightVideo} mobileSrc={mobileHighlight} poster={highlightPoster}
          label="TEDxAmman 2025 conference highlights" autoEnabled={autoEnabled} />
      </div>
      <FilmGrid films={performances2025} autoEnabled={autoEnabled} />
    </section>
    <section className="p25-archive-films__shorts" aria-labelledby={id + '-shorts'}>
      <div className="p25-archive-films__shorts-heading">
        <h3 className="p25-archive-films__title" id={id + '-shorts'}>An evening of ideas.<span>A community in motion.</span></h3>
        <p>Six short films follow the audience from the first welcome in the square to dinner at The Afters.</p>
      </div>
      <FilmGrid films={newFilms2025} autoEnabled={autoEnabled} />
    </section>
  </div>;
}
