import { Link } from 'react-router-dom';
import { SEO } from '../SEO';
import { ConferenceFacts } from './ConferenceAnnouncement';
import type { SiteSettings } from '../../context/SiteSettingsContext';
import venuePhoto from '../../assets/RomanTheater.jpg?optimized';

export function ConferenceVenue({ settings }: { settings: SiteSettings }) {
  return <>
    <SEO title="Planned Venues — TEDxAmman 2027" description={`Discover the planned setting for BEYOND WHY: ${settings.venueName}. Date and venues remain subject to confirmation.`} />
    <main className="bg-[#080808] text-white pt-28 sm:pt-36">
      <section className="max-w-7xl mx-auto px-6 lg:px-10 pb-16">
        <p className="text-sm text-ted-red uppercase tracking-[0.15em] font-bold">The planned setting / Downtown Amman</p>
        <div className="grid gap-8 md:grid-cols-2 mt-5 mb-10"><h1 className="text-5xl sm:text-6xl font-bold tracking-tight leading-[1.05]">Three spaces.<br />One conversation.</h1><p className="text-lg text-zinc-400 leading-relaxed md:pt-4">BEYOND WHY is planned across the Roman Theatre, Odeon Theatre and Hashemite Square. A connected setting in the heart of Amman, where the city’s history meets its next ideas.</p></div>
        <img src={venuePhoto} alt="The Roman Theatre in downtown Amman" width="1200" height="600" fetchPriority="high" className="w-full aspect-[2/1] object-cover mb-10" />
        <ConferenceFacts settings={settings} />
        <p className="mt-4 text-sm text-zinc-400">The date and venues are planned and subject to confirmation.</p>
      </section>
      <section className="bg-white text-zinc-950 px-6 py-20"><div className="max-w-7xl mx-auto lg:px-4"><h2 className="text-4xl font-bold tracking-tight">A conference in the city.</h2><div className="grid gap-10 md:grid-cols-3 mt-10">{[
        ['Roman Theatre', 'Amman’s Roman-era theatre brings the city’s past into a conversation about its future.'],
        ['Odeon Theatre', 'A neighbouring historic theatre adds another setting for ideas and connection.'],
        ['Hashemite Square', 'The public square connects the two theatres and the surrounding downtown community.'],
      ].map(([name, copy], index) => <article key={name} className="border-t border-zinc-300 pt-5"><p className="text-ted-red text-sm font-semibold">0{index + 1}</p><h3 className="mt-4 text-2xl font-bold">{name}</h3><p className="mt-4 leading-relaxed text-zinc-600">{copy}</p></article>)}</div><p className="mt-10 text-sm text-zinc-500">Specific sessions, entrances and activities for each space will be shared with the final venue plan.</p></div></section>
      <section className="max-w-7xl mx-auto px-6 lg:px-10 py-20 grid gap-10 lg:grid-cols-2">
        <div><h2 className="text-3xl font-bold">Plan your visit.</h2><p className="mt-5 text-zinc-400 leading-relaxed">Opening hours, seating, parking, transport and accessibility arrangements are being developed. Please wait for the confirmed visitor guide before making travel arrangements.</p><p className="mt-4 text-zinc-400 leading-relaxed">For access requirements or venue questions, contact <a href={`mailto:${settings.contactEmail}`} className="text-white underline underline-offset-4">{settings.contactEmail}</a>.</p><div className="mt-8 flex flex-wrap gap-5">{settings.venueUrl && <a href={settings.venueUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-ted-red px-7 py-3.5 font-bold hover:bg-red-700 transition-colors">View the area ↗</a>}<Link to="/faq" className="rounded-full border border-white/20 px-7 py-3.5 font-bold hover:bg-white/5 transition-colors">Conference questions</Link></div></div>
        <iframe title="Map of the proposed TEDxAmman venue area" src="https://www.openstreetmap.org/export/embed.html?bbox=35.934%2C31.948%2C35.944%2C31.957&layer=mapnik&marker=31.9524%2C35.9392" loading="lazy" className="w-full h-80 border-0 bg-zinc-900" />
      </section>
    </main>
  </>;
}
