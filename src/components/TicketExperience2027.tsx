import concertSmall from '../assets/moments/2025/roman-theatre-concert-800.webp';
import concertLarge from '../assets/moments/2025/roman-theatre-concert-1600.webp';
import violinClose from '../assets/moments/2025/violin-close.webp';
import { EVENT_2027 } from '../content/event2027';

type Props = { doorsOpen: string; eventEnds: string };

export function TicketExperience2027({ doorsOpen, eventEnds }: Props) {
  const programme = [
    [doorsOpen, 'Doors open', 'Explore the art and meet other attendees.'],
    ['Afternoon', 'Talks begin', 'Hear ideas from the TEDxAmman speakers.'],
    ['Sunset', 'Live sets', 'A musical interlude as the sun goes down.'],
    ['Evening', 'Back on stage', 'Talks under the stars, with music between sessions.'],
    [eventEnds, 'Event ends', 'The grand finale closes the evening.'],
  ];

  return (
    <section className="tickets-guide" id="ticket-experience" aria-labelledby="ticket-inclusions-heading">
      <div className="tickets-shell">
        <header className="tickets-section-heading">
          <div>
            <p className="tickets-eyebrow">Included with every class</p>
            <h2 id="ticket-inclusions-heading">What your ticket includes.</h2>
          </div>
          <p>One afternoon and evening in downtown Amman, with 9 TEDxAmman talks and 2 live performances planned for an audience of {EVENT_2027.expectedAttendance}.</p>
        </header>

        <figure className="tickets-concert">
          <img
            src={concertLarge}
            srcSet={concertSmall + ' 800w, ' + concertLarge + ' 1600w'}
            sizes="(max-width: 640px) calc(100vw - 40px), (min-width: 1600px) 1320px, (max-width: 1244px) calc(100vw - 64px), 1180px"
            width={1600} height={741} loading="lazy" decoding="async"
            alt="A band on the TEDxAmman stage, with magenta light above the musicians and blue light on the Roman Theatre’s stone arches"
          />
          <figcaption>The TEDxAmman stage at the Roman Theatre</figcaption>
        </figure>

        <div className="tickets-show-notes">
          <section>
            <h3>Special Musical Performance</h3>
            <p>TEDxAmman 2027 plans to bring an iconic Jordanian band to the Roman Theatre for a live set under the open sky. A solo performance by a renowned Jordanian violinist will bring a quieter moment to the evening. Both are part of your conference ticket, alongside DJ sets between sessions.</p>
          </section>
          <section>
            <h3>A Night of Lights &amp; Ideas</h3>
            <p>After sunset, the theatre’s nearly 2,000-year-old stone walls become part of the show. Changing colours and patterns will move across the arches, framing the speakers and musicians against the stone of old Amman.</p>
          </section>
        </div>

        <div className="tickets-guide__extras">
          <div><h3>Food &amp; hospitality</h3><p>Traditional Jordanian food, snacks, drinks, sweets and desserts are included.</p></div>
          <div><h3>Around the theatre</h3><p>Explore local art and interactive activities, enter TEDxAmman and partner giveaways, and receive a participation certificate.</p></div>
        </div>

        <section id="ticket-day" className="tickets-guide__day" aria-labelledby="ticket-day-heading">
          <header>
            <h3 id="ticket-day-heading">The day at a glance</h3>
            <p>Amman time</p>
            <figure>
              <img src={violinClose} loading="lazy" decoding="async" width={1200} height={800} alt="A violinist playing on the TEDxAmman stage in 2025" />
              <figcaption>Violin performance · TEDxAmman 2025</figcaption>
            </figure>
          </header>
          <div className="tickets-guide__running-order">
            <ol>{programme.map(([time, title, detail]) => <li key={title}>
              <span className="tickets-guide__time">{time}</span>
              <div><h4>{title}</h4><p>{detail}</p></div>
            </li>)}</ol>
            <nav aria-label="Explore the conference" className="tickets-guide__links">
              <a href="/schedule" className="tickets-text-link">View the programme <span aria-hidden="true">↗</span></a>
              <a href="/speakers" className="tickets-text-link">Explore the speakers <span aria-hidden="true">↗</span></a>
              <a href="/theme" className="tickets-text-link">Explore Beyond Why <span aria-hidden="true">↗</span></a>
            </nav>
          </div>
        </section>
      </div>
    </section>
  );
}
