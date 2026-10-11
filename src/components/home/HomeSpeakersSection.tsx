import { HomePotentialSpeakers } from '../PotentialSpeakers';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getConferenceYear, useSiteSettings } from '../../context/SiteSettingsContext';

interface PublishedSpeaker {
  id: string;
  name: string;
  title: string;
  image_url: string;
  edition_year: number;
  is_revealed: boolean;
  status: string;
  display_order: number;
}

function portraitUrl(path: string): string | undefined {
  if (/^https:\/\//i.test(path)) return path;
  const storageOrigin = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  if (storageOrigin && path.startsWith('/')) return `${storageOrigin}/storage/v1/object/public${path}`;
  return undefined;
}

export default function HomeSpeakersSection() {
  const { settings } = useSiteSettings();
  const year = getConferenceYear(settings);
  const [lineup, setLineup] = useState<{ year: number; speakers: PublishedSpeaker[] } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const speakers = lineup?.year === year ? lineup.speakers : [];
  const loading = lineup?.year !== year && !loadError;

  useEffect(() => {
    if (year === 2027) return;
    const controller = new AbortController();
    setLoadError(false);
    fetch(`/.netlify/functions/public-speakers?year=${year}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Unable to load the lineup');
        const data = await response.json();
        if (!Array.isArray(data.speakers)) throw new Error('Invalid lineup response');
        const published = (data.speakers as PublishedSpeaker[])
          .filter(speaker => speaker.edition_year === year && speaker.status === 'active' && speaker.is_revealed === true)
          .sort((a, b) => a.display_order - b.display_order);
        if (!controller.signal.aborted) setLineup({ year, speakers: published });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [year, retry]);

  if (year === 2027) return <HomePotentialSpeakers />;

  return (
    <section id="speakers" aria-labelledby="home-speakers-title" className="home-speakers bg-white relative overflow-hidden">
      <div className="container-padding max-w-6xl mx-auto relative">
        <div className="text-center mb-10">
          <p className="text-ted-red font-bold text-sm tracking-widest uppercase mb-3">The voices of Beyond Why</p>
          <h2 id="home-speakers-title" className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 tracking-tight mb-4">
            TEDxAmman {year} <span className="text-ted-red">Speakers</span>
          </h2>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
            New perspectives. Shared possibilities. Ideas that move us forward.
          </p>
        </div>

        {speakers.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {speakers.slice(0, 3).map(speaker => (
              <Link key={speaker.id} to="/speakers" className="group rounded-2xl overflow-hidden border border-gray-100 bg-gray-50 transition-shadow hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ted-red">
                <div className="home-speaker-photo aspect-[4/5] overflow-hidden bg-gray-100">
                  {portraitUrl(speaker.image_url) ? (
                    <img src={portraitUrl(speaker.image_url)} alt={speaker.name} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
                  ) : <div className="h-full flex items-center justify-center text-6xl text-gray-400" aria-hidden="true">{speaker.name.charAt(0)}</div>}
                </div>
                <div className="p-6">
                  <h3 className="text-xl font-bold text-gray-900 group-hover:text-ted-red">{speaker.name}</h3>
                  <p className="text-sm text-gray-600 mt-2 leading-relaxed">{speaker.title}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="home-speakers__announcement rounded-3xl border border-gray-200 bg-gray-50 relative overflow-hidden text-center px-6 py-12 sm:py-16">
            <span aria-hidden="true" className="home-speakers__year">{year}</span>
            <div className="relative max-w-xl mx-auto">
              <div className="h-0.5 w-12 bg-ted-red mx-auto mb-7" aria-hidden="true" />
              <h3 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">
                {loadError ? 'Discover the next voices' : loading ? 'Discovering the next voices' : 'Speaker announcements coming soon'}
              </h3>
              <p className="text-gray-600 text-base sm:text-lg leading-relaxed" role="status">
                {loadError ? 'The lineup could not be loaded. Please try again.' : loading ? 'Loading the TEDxAmman speaker lineup.' : 'We’re bringing together voices to explore youth, technology and the human experience. Meet them here as the lineup is announced.'}
              </p>
              {loadError && <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-5 text-ted-red font-semibold underline underline-offset-4">Try again</button>}
            </div>
          </div>
        )}

        <div className="text-center mt-8">
          <Link to={speakers.length ? '/speakers' : settings.statusSpeakerNominations === 'OPEN' ? '/nominate' : '/contact'} className="inline-flex items-center justify-center rounded-full bg-ted-red px-8 py-3.5 font-bold text-white hover:bg-red-700 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ted-red">
            {speakers.length ? 'Meet the speakers' : settings.statusSpeakerNominations === 'OPEN' ? 'Nominate a speaker' : 'Get conference updates'}
          </Link>
        </div>
      </div>
    </section>
  );
}
