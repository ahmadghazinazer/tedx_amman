import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiPlus, FiSearch, FiX, FiYoutube } from 'react-icons/fi';
import { SEO } from '../components/SEO';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';
import { gridSpeakers, globalIdeaSearchSpeakers } from '../utils/speakersData';
import heroImage from '../../assets/audience-cq7cgpnr.jpg?optimized';
import stageWide from '../../assets/stage_wide-empswlzj.jpg?optimized';
import drone from '../../assets/drone_shot-cajc_mji.jpg?optimized';
import drone2 from '../../assets/drone_2-inpnhon9.jpg?optimized';
import violin from '../assets/violin_show.jpg?optimized';
import stageSpeaker from '../../assets/stage_speaker-cxovhv26.jpg?optimized';
import stageLight from '../../assets/stage_light-chgc-ovh.jpg?optimized';
import crowd from '../assets/crowd_1.jpg?optimized';
import crowd3 from '../../assets/crowd_3-cnmexq04.jpg?optimized';
import outdoor from '../../assets/outdoor_1-qtqsivu-.jpg?optimized';
import venueNight1 from '../../assets/venue_night_1-c4htbeqd.jpg?optimized';
import venueNight2 from '../../assets/venue_night_2-bjbwthko.jpg?optimized';
import theatre from '../assets/RomanTheater.jpg?optimized';
import nightTheatre from '../assets/romanethaeteratnight.jpg?optimized';
import heroVenue from '../../assets/hero_venue-dau8ht3h.jpg?optimized';
import guitarist from '../assets/art_guitarist-cloraa-t.jpg?optimized';
import rateel from '../../assets/rateel.jpg?optimized';
import abdullah from '../../assets/abdullahalbaghdadi.jpg?optimized';
import highlightVideo from '../assets/tedxamman_highlight.mp4';
import galaRoom from '../assets/gallery/30.jpg?optimized';
import galaViolin from '../assets/gallery/pic_1.jpg?optimized';
import galaGuests from '../assets/gallery/29.jpg?optimized';
import autostrad from '../assets/slideshow/slide7.jpg?optimized';
import { AmbientVideo } from '../components/AmbientVideo';
import { performances2025 } from '../content/performances2025';
import { newFilms2025 } from '../content/eventFilms2025';
import { EventFilmGallery } from '../components/EventFilmGallery';
import './Legacy2025.css';

type StageFilter = 'all' | 'main' | 'gis';
const archiveSections = [['The story', 'story'], ['Who was in the room', 'in-the-room'], ['Speakers & talks', 'talks'], ['Global Idea Search', 'global-idea-search'], ['The hosts', 'hosts'], ['The Afters', 'afters'], ['In motion', 'in-motion'], ['In pictures', 'moments']];
const archiveSpeakers = [
  ...gridSpeakers.map(speaker => ({ ...speaker, stage: 'main' as const })),
  ...globalIdeaSearchSpeakers.map(speaker => ({ ...speaker, stage: 'gis' as const })),
];
const aftersMoments = [
  { image: galaRoom, title: 'The Afters at Signia', alt: 'Guests gathered for the TEDxAmman 2025 gala dinner at Signia by Hilton Amman' },
  { image: galaViolin, title: 'Music at The Afters', alt: 'A violinist performing among guests at The Afters gala dinner' },
  { image: galaGuests, title: 'Conversations over dinner', alt: 'Guests sharing a conversation at the TEDxAmman 2025 gala dinner' },
];
const moments = [
  { image: heroImage, title: 'The theatre, alive', alt: 'TEDxAmman 2025 audience and illuminated Roman Theatre at night' },
  { image: violin, title: 'Music between ideas', alt: 'A violinist performing on the TEDxAmman stage in 2025' },
  { image: stageWide, title: 'A shared perspective', alt: 'The Roman Theatre filled with the TEDxAmman 2025 audience' },
  { image: outdoor, title: 'Beyond the stage', alt: 'Outdoor experiences at TEDxAmman 2025' },
  { image: stageSpeaker, title: 'A moment on stage', alt: 'A speaker addressing the TEDxAmman 2025 audience' },
  { image: drone, title: 'Amman from above', alt: 'Aerial view of the TEDxAmman 2025 conference setting' },
  { image: guitarist, title: 'Live artistry', alt: 'A guitarist performing at TEDxAmman 2025' },
  { image: crowd3, title: 'Our community', alt: 'Members of the TEDxAmman 2025 audience' },
  { image: venueNight1, title: 'After the sun sets', alt: 'The TEDxAmman conference setting illuminated at night' },
  { image: stageLight, title: 'Light and sound', alt: 'Stage lighting during TEDxAmman 2025' },
  { image: crowd, title: 'Together in Amman', alt: 'The crowd at TEDxAmman 2025' },
  { image: drone2, title: 'Ideas meet history', alt: 'A second aerial view of the historic conference setting in Amman' },
  { image: venueNight2, title: 'The evening atmosphere', alt: 'The historic venue at night during TEDxAmman 2025' },
  { image: theatre, title: 'Two thousand years of history', alt: 'The Roman Theatre in downtown Amman' },
  { image: nightTheatre, title: 'Under the stars', alt: 'Roman Theatre at night during the 2025 edition' },
  { image: heroVenue, title: 'Where we gathered', alt: 'The venue for TEDxAmman 2025 in downtown Amman' },
  { image: autostrad, title: 'Autostrad, live', alt: 'Autostrad performing on the illuminated TEDxAmman 2025 stage' },
  ...aftersMoments,
];

function youtubeLink(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
    if (!['youtu.be', 'www.youtube.com', 'youtube.com'].includes(url.hostname) || !id || !/^[\w-]{11}$/.test(id)) return undefined;
    return `https://www.youtube.com/watch?v=${id}`;
  } catch { return undefined; }
}

export default function Legacy2025() {
  const { settings } = useSiteSettings();
  const year = getConferenceYear(settings);
  const [stage, setStage] = useState<StageFilter>('all');
  const [language, setLanguage] = useState('all');
  const [query, setQuery] = useState('');
  const [showAllMoments, setShowAllMoments] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const photoDialog = useRef<HTMLDialogElement>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  useEffect(() => {
    if (!photoOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    photoDialog.current?.showModal();
    return () => { document.body.style.overflow = previousOverflow; };
  }, [photoOpen]);
  const speakerDialog = useRef<HTMLDialogElement>(null);
  const speakerTrigger = useRef<HTMLButtonElement | null>(null);
  const [selectedSpeaker, setSelectedSpeaker] = useState<(typeof archiveSpeakers)[number] | null>(null);
  useEffect(() => {
    if (!selectedSpeaker) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    speakerDialog.current?.showModal();
    if (speakerDialog.current) speakerDialog.current.scrollTop = 0;
    return () => { document.body.style.overflow = previousOverflow; };
  }, [selectedSpeaker]);
  const openSpeaker = (speaker: (typeof archiveSpeakers)[number], trigger: HTMLButtonElement) => {
    speakerTrigger.current = trigger;
    setSelectedSpeaker(speaker);
  };
  const filteredSpeakers = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return archiveSpeakers.filter(speaker => (stage === 'all' || speaker.stage === stage)
      && (language === 'all' || speaker.talk?.language === language)
      && (!search || [speaker.name, speaker.title, speaker.description, speaker.talk?.title, speaker.talk?.topic, ...(speaker.talk?.tags ?? [])].join(' ').toLocaleLowerCase().includes(search)));
  }, [stage, language, query]);
  const openPhoto = (index: number) => { setPhotoIndex(index); setPhotoOpen(true); };
  const changePhoto = (direction: number) => setPhotoIndex(index => (index + direction + moments.length) % moments.length);

  return (
    <>
      <SEO path="/legacy" title="TEDxAmman 2025 | The Power of Why?" description="Explore TEDxAmman 2025: all 14 talks, speaker biographies, TED Global Idea Search, hosts, highlights and photographs from the Roman Theatre in Amman." />
      <div className="archive-2025">
        <section className="archive-hero" aria-labelledby="archive-title">
          <img className="archive-hero__image" src={heroImage} alt="The Roman Theatre illuminated for TEDxAmman 2025" fetchPriority="high" width="2048" height="1365" />
          <div className="archive-hero__shade" />
          <span className="archive-hero__year" aria-hidden="true">2025</span>
          <div className="archive-shell archive-hero__content">
            <p className="archive-eyebrow">Amman, Jordan / 4 October 2025</p>
            <h1 id="archive-title"><span>TEDx</span>Amman <em>2025</em></h1>
            <h2>The Power of <span>Why?</span></h2>
            <p className="archive-hero__intro">One question. Thousands of perspectives.<br />An unforgettable gathering where ideas met history.</p>
            <div className="archive-hero__actions"><a className="archive-button ted-action" href="#talks"><span className="ted-action-label">Discover the talks</span></a><a className="archive-text-link" href="#highlights">Relive the evening</a></div>
            <nav className="archive-hero-nav" aria-label="Explore TEDxAmman 2025">{archiveSections.map(([label, id]) => <a key={id} href={`#${id}`}>{label}</a>)}</nav>
          </div>
          <div className="archive-hero__foot archive-shell"><span>Roman Theatre · Downtown Amman</span><span>The 2025 edition</span></div>
        </section>

        <section id="story" className="archive-section archive-story">
          <div className="archive-shell">
            <div className="archive-two-column">
              <div><p className="archive-eyebrow">The question that brought us together</p><h2>Curiosity took<br /><span>centre stage.</span></h2></div>
              <div className="archive-prose"><p>TEDxAmman 2025 brought more than 4,000 people together in the heart of downtown Amman. The Power of Why? explored purpose, resilience, leadership and the possibilities that begin when we ask better questions.</p><p>Across three historic spaces, talks, cultural performances and conversations connected Jordanian creativity with regional and international perspectives. Curiosity became a shared invitation to learn, connect and act.</p></div>
            </div>
            <div className="archive-patronage">
              <div><p className="archive-eyebrow">Royal Patronage · 2025</p><h3>Her Royal Highness<br />Princess Sumaya bint El Hassan</h3></div>
              <div className="archive-prose"><p>TEDxAmman 2025 was held under the Royal Patronage of HRH Princess Sumaya bint El Hassan. In a recorded address, Her Royal Highness highlighted science, dialogue and creativity as foundations for a more peaceful and humane future.</p><a className="archive-text-link" href="https://psut.edu.jo/en/news/hrh-princess-sumaya-bint-el-hassan-patronises-2025-edition-of-tedxamman-at-the-roman-theatre" target="_blank" rel="noopener noreferrer">Read the opening story</a></div>
            </div>
          </div>
        </section>

        <section id="in-the-room" className="archive-section archive-room" aria-labelledby="archive-room-title">
          <div className="archive-shell">
            <div className="archive-section-head"><div><p className="archive-eyebrow">A distinguished gathering</p><h2 id="archive-room-title">Who was<br /><span>in the room.</span></h2></div><p className="archive-prose">A meeting of generations, cultures and perspectives. Royal guests, public leaders, creative voices and the international TED community came together around the power of ideas.</p></div>
            <dl className="archive-room-stats">{[['4,000+', 'Attendees'], [String(gridSpeakers.length), 'TEDxAmman main-stage speakers'], [String(globalIdeaSearchSpeakers.length), 'Regional TED Global Idea Search speakers']].map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            <div className="archive-room-grid">
              <div><p className="archive-room-label">Our guests & community</p><ul className="archive-room-guests">{['Members of the Royal Family', 'Jordanian ministers and senior public officials', 'Ambassadors and diplomatic representatives', 'Regional and international business leaders', 'Creators, entrepreneurs and innovators', 'Development organizations', 'Guests from Jordan and abroad'].map(guest => <li key={guest}>{guest}</li>)}</ul></div>
              <div className="archive-room-global"><p className="archive-room-label">An international presence</p><h3>Amman meets<br />the world of TED.</h3><dl>{[['Global TEDx Director', 'Will Davis'], ['TED international team', 'Kelly Stoetzel'], ['TED YouTube team', 'Kelli Hsu'], ['International photography team', 'Wing']].map(([role, name]) => <div key={role}><dt>{role}</dt><dd>{name}</dd></div>)}</dl></div>
            </div>
          </div>
        </section>

        <section id="highlights" className="archive-section archive-highlights">
          <div className="archive-shell archive-two-column archive-two-column--video">
            <div><p className="archive-eyebrow">The evening, remembered</p><h2>Feel the<br /><span>atmosphere.</span></h2><p className="archive-prose">The ideas. The music. The applause. Revisit the moments that made TEDxAmman 2025 a shared experience.</p></div>
            <video controls playsInline preload="none" poster={heroImage} aria-label="TEDxAmman 2025 conference highlights"><source src={highlightVideo} type="video/mp4" /><p>Your browser cannot play this video. <a href={highlightVideo}>Open the conference highlights</a>.</p></video>
          </div>
          <div className="archive-shell archive-culture">
            {performances2025.map(performance => <article key={performance.id}>
              <div className="archive-culture-photo archive-culture-film"><AmbientVideo src={performance.video} poster={performance.poster} description={performance.description} /></div>
              <p className="archive-eyebrow">{performance.label}</p><h3>{performance.title}</h3><p className="archive-prose">{performance.text}</p>
            </article>)}
          </div>
        </section>

        <section id="talks" className="archive-section archive-talks" aria-labelledby="archive-talks-title">
          <div className="archive-shell">
            <div className="archive-section-head"><div><p className="archive-eyebrow">The voices of 2025</p><h2 id="archive-talks-title">Meet the minds.<br /><span>Explore the ideas.</span></h2></div><p className="archive-prose">Discover all {archiveSpeakers.length} talks from the main stage and TED Global Idea Search. Select a speaker to discover their story and the idea they brought to the stage, then watch their talk on YouTube.</p></div>
            <div className="archive-tools">
              <div className="archive-filters" aria-label="Filter by stage">{([['all', `All ${archiveSpeakers.length}`], ['main', `Main stage ${gridSpeakers.length}`], ['gis', `Global Idea Search ${globalIdeaSearchSpeakers.length}`]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={stage === value} onClick={() => setStage(value)}>{label}</button>)}</div>
              <div className="archive-search-row"><label className="archive-search"><FiSearch aria-hidden="true" /><span className="sr-only">Search speakers, talks or topics</span><input type="search" placeholder="Search speakers, talks or topics" value={query} onChange={event => setQuery(event.target.value)} /></label><label className="archive-language"><span className="sr-only">Talk language</span><select value={language} onChange={event => setLanguage(event.target.value)}><option value="all">All languages</option><option value="English">English</option><option value="Arabic">Arabic</option></select></label></div>
            </div>
            <p className="archive-result-count" role="status">{filteredSpeakers.length} {filteredSpeakers.length === 1 ? 'talk' : 'talks'}{stage !== 'all' || query || language !== 'all' ? ' matching your selection' : ' to discover'}</p>
            <div className="archive-speaker-grid">
              {filteredSpeakers.map(speaker => {
                const videoUrl = youtubeLink(speaker.videoUrl);
                return <article key={speaker.id} className="archive-speaker-card">
                  <button type="button" className="archive-speaker-portrait" aria-label={`About ${speaker.name}`} aria-haspopup="dialog" onClick={event => openSpeaker(speaker, event.currentTarget)}><img src={speaker.image} alt={speaker.name} loading="lazy" decoding="async" width="640" height="640" /><span>{speaker.stage === 'main' ? 'Main stage' : 'Global Idea Search'}</span></button>
                  <div className="archive-speaker-summary">
                    <h3><button type="button" aria-haspopup="dialog" onClick={event => openSpeaker(speaker, event.currentTarget)}>{speaker.name}</button></h3>
                    <p>{speaker.title}</p>
                    <button type="button" className="archive-expand-label" aria-label={`About the speaker: ${speaker.name}`} aria-haspopup="dialog" onClick={event => openSpeaker(speaker, event.currentTarget)}>About the speaker <FiPlus aria-hidden="true" /></button>
                  </div>
                  <div className="archive-speaker-talk"><p className="archive-talk-meta">{speaker.talk?.language} <span aria-hidden="true">/</span> {speaker.talk?.topic}</p><h4>{speaker.talk?.title ?? speaker.title}</h4>{videoUrl ? <a className="archive-watch" href={videoUrl} target="_blank" rel="noopener noreferrer" aria-label={`Watch ${speaker.name}: ${speaker.talk?.title ?? 'TEDxAmman talk'} on YouTube`}><FiYoutube aria-hidden="true" /> Watch on YouTube</a> : <p className="archive-prose">Recording not yet available.</p>}</div>
                </article>;
              })}
            </div>
            {filteredSpeakers.length === 0 && <div className="archive-empty"><h3>No talks match this selection.</h3><p>Try another name, topic or language.</p><button type="button" className="archive-button" onClick={() => { setStage('all'); setLanguage('all'); setQuery(''); }}>Show all talks</button></div>}
          </div>
        </section>

        <section id="global-idea-search" className="archive-section archive-global">
          <div className="archive-shell archive-two-column"><div><p className="archive-eyebrow">Amman / Global Idea Search / Vancouver</p><h2>From our city.<br /><span>To a global stage.</span></h2><p className="archive-prose">Amman joined nine cities across six continents in the 2025 TED Global Idea Search. Eight regional voices shared ideas before the Roman Theatre audience, connecting our community with TED’s global search.</p><a href="https://www.ted.com/talks/ted_idea_search_amman_jordan" target="_blank" rel="noopener noreferrer" className="archive-button archive-button--outline ted-action"><span className="ted-action-label">Watch TED’s Amman episode</span></a></div>
            <div className="archive-global-story"><img src={globalIdeaSearchSpeakers.find(speaker => speaker.id === 101)?.image} alt="Nelly Attar, TED Global Idea Search speaker in Amman" loading="lazy" width="640" height="640" /><div><p className="archive-eyebrow">An idea’s journey continues</p><h3>Nelly Attar</h3><p className="archive-prose">After sharing her story in Amman, mountaineer and sports entrepreneur Nelly Attar went on to speak at TED2026 in Vancouver. Her journey connects courage, movement and cultural change.</p><a href="https://blog.ted.com/wonder-in-a-complex-world-day-4-of-ted2026/" target="_blank" rel="noopener noreferrer" className="archive-text-link">Read TED’s TED2026 coverage</a></div></div>
          </div>
        </section>

        <section id="hosts" className="archive-section archive-hosts"><div className="archive-shell"><div className="archive-section-head"><div><p className="archive-eyebrow">Guiding the conversation</p><h2>The hosts<br /><span>of our evening.</span></h2></div><p className="archive-prose">Two distinctive voices brought the talks, performances and audience together.</p></div><div className="archive-host-grid">
          {[{ name: 'Rateel Al-Shehri', role: 'Saudi podcaster & Gen-Alpha voice', image: rateel, text: 'Saudi podcaster, public speaker and youth advocate Rateel Al-Shehri made history as the youngest MC to host a TEDx stage. As founder and host of Rateel Alpha Talk, she brings youth leadership, sustainability and digital wellbeing into conversation with Generation Alpha. At TEDxAmman 2025, her curiosity and confidence brought a fresh perspective to an audience of more than 4,000.' }, { name: 'Abdullah ALBaghdadi', role: 'TV presenter & speaking coach', image: abdullah, text: 'An award-winning TV presenter and speaking-voice and presence coach, Abdullah Al-Baghdadi has worked with leaders, public figures and speakers across the Arab world. His honours include awards from the New York Film Festival and Cannes Short Film Festival. Known for the Teleprompter Challenge and coaching TEDx speakers across three editions, he connected the evening’s stories and guided the conversation on stage.' }].map(host => <article key={host.name} className="archive-host"><img src={host.image} alt={host.name} loading="lazy" decoding="async" width="640" height="640" /><div><p className="archive-eyebrow">{host.role}</p><h3>{host.name}</h3><p className="archive-prose">{host.text}</p></div></article>)}
        </div></div></section>

        <section className="archive-section archive-setting" id="setting"><div className="archive-shell"><div className="archive-setting-image"><img src={drone} alt="The Roman Theatre complex and Hashemite Square, the setting for TEDxAmman 2025" loading="lazy" width="2048" height="1365" /></div><div className="archive-section-head"><div><p className="archive-eyebrow">Where ideas met history</p><h2>One gathering.<br /><span>Three historic spaces.</span></h2></div><p className="archive-prose">Talks, music, hospitality and shared experiences unfolded across the Roman Theatre complex in downtown Amman.</p></div><div className="archive-venue-list">{[{ name: 'Roman Theatre', text: 'The main stage for TEDx Talks and live musical performances, surrounded by two thousand years of history.' }, { name: 'Hashemite Square', text: 'Interactive experiences, public activations and conversations beyond the stage.' }, { name: 'Odeon Theatre', text: 'VIP hospitality, networking and intimate exchanges.' }].map((venue, index) => <div key={venue.name}><span className="archive-eyebrow">0{index + 1}</span><h3>{venue.name}</h3><p className="archive-prose">{venue.text}</p></div>)}</div></div></section>

        <section id="afters" className="archive-section archive-afters" aria-labelledby="archive-afters-title">
          <div className="archive-shell archive-afters-grid">
            <div className="archive-afters-photos" aria-label="Photographs from The Afters">{aftersMoments.map(moment => <button key={moment.title} className="archive-afters-photo" type="button" onClick={() => openPhoto(moments.findIndex(photo => photo.image === moment.image))} aria-label={`View photo: ${moment.title}`}><img src={moment.image} alt={moment.alt} loading="lazy" decoding="async" width="1200" height="800" /><span>{moment.title}</span></button>)}</div>
            <div className="archive-afters-copy"><p className="archive-eyebrow">The 2025 gala dinner</p><h2 id="archive-afters-title">The <span>Afters.</span></h2><p className="archive-afters-venue">Signia by Hilton Amman</p><p className="archive-prose">Alongside TEDxAmman 2025, The Afters brought speakers, VIP guests and partners together at Signia by Hilton Amman for an elegant luxury gala dinner.</p><p className="archive-prose">Fine dining, thoughtful hospitality and a more intimate setting gave guests the space to continue conversations, meet the people behind the ideas and build lasting connections.</p><dl className="archive-afters-details"><div><dt>The setting</dt><dd>Signia by Hilton Amman</dd></div><div><dt>The experience</dt><dd>Fine dining & meaningful connections</dd></div><div><dt>The company</dt><dd>Speakers, VIP guests & partners</dd></div></dl></div>
          </div>
        </section>

        <section id="in-motion" className="event-film-collection" aria-labelledby="legacy2025-films-title"><div className="event-film-collection__shell"><div className="event-film-collection__heading"><div><p>TEDxAmman 2025 / Beyond the stage</p><h2 id="legacy2025-films-title">An evening of ideas.<br /><span>A community in motion.</span></h2></div><p>From the first welcome to The Afters. Six short films capture the people and moments around the ideas.</p></div><EventFilmGallery films={newFilms2025} /></div></section>

        <section id="moments" className="archive-section archive-moments"><div className="archive-shell"><div className="archive-section-head"><div><p className="archive-eyebrow">The people. The place. The feeling.</p><h2>2025,<br /><span>in pictures.</span></h2></div><p className="archive-prose">From the stage to the square, a photographic story of our community. Select any image to view it in full.</p></div><div className="archive-photo-grid">{moments.slice(0, showAllMoments ? moments.length : 6).map((moment, index) => <button type="button" key={moment.title} className="archive-photo" onClick={() => openPhoto(index)} aria-label={`View photo: ${moment.title}`}><img src={moment.image} alt={moment.alt} loading="lazy" decoding="async" width="2048" height="1365" /><span>{moment.title}</span></button>)}</div><div className="archive-gallery-action"><button type="button" className="archive-button archive-button--outline" aria-expanded={showAllMoments} onClick={() => setShowAllMoments(value => !value)}>{showAllMoments ? 'Show selected moments' : `Explore all ${moments.length} photographs`}</button></div></div></section>

        <section className="archive-section archive-next"><div className="archive-shell"><p className="archive-eyebrow">The story continues</p><h2>We asked why.<br />Now we look <span>beyond.</span></h2><p className="archive-prose">Discover Beyond Why, the theme of TEDxAmman {year}.</p><Link to="/theme" className="archive-button ted-action"><span className="ted-action-label">Get to know the {year} theme</span></Link></div></section>
      </div>
      <dialog ref={speakerDialog} className="archive-speaker-dialog" aria-labelledby="archive-speaker-dialog-title" onClose={() => { setSelectedSpeaker(null); speakerTrigger.current?.focus(); }} onClick={event => { if (event.target === event.currentTarget) speakerDialog.current?.close(); }}>
        {selectedSpeaker && <>
          <div className="archive-speaker-dialog__toolbar"><p>TEDxAmman 2025 <span>/ The voices</span></p><button type="button" autoFocus aria-label="Close speaker profile" onClick={() => speakerDialog.current?.close()}><FiX aria-hidden="true" /></button></div>
          <div className="archive-speaker-dialog__layout">
            <aside className="archive-speaker-dialog__portrait"><img src={selectedSpeaker.image} alt={selectedSpeaker.name} width="640" height="640" /><div><p>{selectedSpeaker.stage === 'main' ? 'Main stage' : 'Global Idea Search'}</p><span>4 October 2025 / Amman</span></div></aside>
            <div className="archive-speaker-dialog__story">
              <header><p className="archive-speaker-dialog__eyebrow">The person behind the idea</p><h2 id="archive-speaker-dialog-title">{selectedSpeaker.name}</h2><p className="archive-speaker-dialog__role">{selectedSpeaker.title}</p></header>
              <section aria-label="Speaker biography"><h3>The speaker</h3><p className="archive-speaker-dialog__bio">{selectedSpeaker.description}</p></section>
              {selectedSpeaker.talk && <section aria-label="About the talk"><p className="archive-talk-meta">{selectedSpeaker.talk.language} <span aria-hidden="true">/</span> {selectedSpeaker.talk.topic}</p><h3 className="archive-speaker-dialog__idea">{selectedSpeaker.talk.title}</h3><p>{selectedSpeaker.talk.description}</p><div className="archive-tags">{selectedSpeaker.talk.tags.map(tag => <span key={tag}>{tag}</span>)}</div></section>}
              <div className="archive-speaker-dialog__actions">
                {youtubeLink(selectedSpeaker.videoUrl) && <a className="archive-watch" href={youtubeLink(selectedSpeaker.videoUrl)} target="_blank" rel="noopener noreferrer"><FiYoutube aria-hidden="true" /> Watch on YouTube</a>}
              </div>
            </div>
          </div>
        </>}
      </dialog>
      <dialog ref={photoDialog} onClose={() => setPhotoOpen(false)} className="archive-lightbox" aria-labelledby="archive-photo-title" onClick={event => { if (event.target === event.currentTarget) photoDialog.current?.close(); }} onKeyDown={event => { if (event.key === 'ArrowLeft') changePhoto(-1); if (event.key === 'ArrowRight') changePhoto(1); }}>
        <div className="archive-lightbox__toolbar"><p id="archive-photo-title">{moments[photoIndex].title} <span>{photoIndex + 1} / {moments.length}</span></p><button type="button" autoFocus aria-label="Close photograph" onClick={() => photoDialog.current?.close()}><FiX aria-hidden="true" /></button></div><img src={moments[photoIndex].image} alt={moments[photoIndex].alt} /><div className="archive-lightbox__controls"><button type="button" aria-label="Previous photograph" onClick={() => changePhoto(-1)}><FiChevronLeft aria-hidden="true" /></button><span>TEDxAmman 2025</span><button type="button" aria-label="Next photograph" onClick={() => changePhoto(1)}><FiChevronRight aria-hidden="true" /></button></div>
      </dialog>
    </>
  );
}
