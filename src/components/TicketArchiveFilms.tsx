import { eventFilms2025 } from '../content/eventFilms2025';

const locations = [
  { id: 'welcome-rhythms', title: 'A welcome in the square' },
  { id: 'lights-and-ideas', title: 'The theatre after dark' },
  { id: 'afters-conversations', title: 'Dinner at The Afters' },
];

export function TicketArchiveFilms() {
  return (
    <section id="ticket-films" className="tickets-films" aria-labelledby="ticket-films-heading">
      <div className="tickets-shell">
        <header>
          <div><p className="tickets-eyebrow">From the 2025 archive</p><h2 id="ticket-films-heading">Watch the evening unfold.</h2></div>
          <a href="/media#in-motion" className="tickets-text-link">Explore the media gallery <span aria-hidden="true">↗</span></a>
        </header>
        <div className="tickets-films__grid">
          {locations.map(({ id, title }) => {
            const film = eventFilms2025.find(item => item.id === id);
            if (!film) return null;
            return (
              <figure key={id}>
                <video controls playsInline preload="none" poster={film.poster} width={1280} height={720}
                  aria-label={title + ' · TEDxAmman 2025, silent film'} aria-describedby={'film-caption-' + id}>
                  <source src={film.video} type="video/mp4" />
                  <a href={film.video}>Open the film</a>
                </video>
                <figcaption id={'film-caption-' + id}><h3>{title}</h3><p>{film.description}</p></figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
