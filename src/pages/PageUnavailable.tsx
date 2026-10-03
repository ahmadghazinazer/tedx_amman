import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';

interface PageUnavailableProps {
  pageName: string;
  state: 'paused' | 'stopped';
  message?: string | null;
}

export default function PageUnavailable({ pageName, state, message }: PageUnavailableProps) {
  const title = state === 'paused' ? 'Temporarily Paused' : 'Currently Unavailable';
  return (
    <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center px-6 relative overflow-hidden">
      <Helmet>
        <title>{`${pageName} ${title} | TEDxAmman`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(230,43,30,0.16),transparent_55%)]" />
      <div className="relative max-w-xl text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-red-300">
          <span className="h-2 w-2 rounded-full bg-[#e62b1e]" />
          Page {state}
        </div>
        <p className="mt-9 text-3xl font-black tracking-tight"><span className="text-[#e62b1e]">TEDx</span>Amman</p>
        <h1 className="mt-5 text-4xl font-black sm:text-5xl">{title}</h1>
        <p className="mt-5 text-base leading-8 text-zinc-400">
          {message || `${pageName} is ${state === 'paused' ? 'temporarily paused' : 'not accepting visitors right now'}. Please check again soon.`}
        </p>
        <Link to="/" className="mt-9 inline-flex rounded-xl bg-[#e62b1e] px-6 py-3 font-bold text-white transition hover:bg-red-700">
          Return to TEDxAmman
        </Link>
      </div>
    </div>
  );
}
