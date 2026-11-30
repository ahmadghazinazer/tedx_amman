import { useEffect, useState } from 'react';
import { SEO } from '../components/SEO';
import { getConferenceYear, useSiteSettings } from '../context/SiteSettingsContext';
import { workshopRoles, type WorkshopSettings } from '../lib/application-forms';
import { useApplicationIntake } from '../utils/use-application-intake';

const input =
  'mt-1 block w-full rounded-lg border border-zinc-400 bg-white px-3 py-2 text-zinc-900 placeholder:text-zinc-500 focus-visible:outline-red-600';

export default function Gathering() {
  const { settings } = useSiteSettings(),
    year = Math.max(new Date().getFullYear(), getConferenceYear(settings));
  const [workshop, setWorkshop] = useState<Pick<WorkshopSettings, 'accepting' | 'workshop_date'> | null>(null);
  const [loadError, setLoadError] = useState(false),
    [attempt, setAttempt] = useState(0);
  const intake = useApplicationIntake('workshop');
  useEffect(() => {
    const controller = new AbortController();
    setLoadError(false);
    void (async () => {
      try {
        const res = await fetch('/.netlify/functions/application-intake?view=workshop', {
          signal: controller.signal,
          cache: 'no-store',
        });
        const result = await res.json();
        if (!res.ok || typeof result.accepting !== 'boolean') throw new Error();
        if (!controller.signal.aborted) setWorkshop(result);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      }
    })();
    return () => controller.abort();
  }, [attempt]);
  const date = workshop?.workshop_date
    ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(
        new Date(workshop.workshop_date + 'T12:00:00Z'),
      )
    : 'Date to be announced';
  return (
    <article className="min-h-screen bg-stone-50 text-zinc-900">
      <SEO
        path="/gathering"
        title="TEDx Regional Workshop in Jordan | TEDxAmman"
        description="Register for the regional workshop for TEDx organizers in Jordan."
      />
      <header className="bg-zinc-950 px-5 pb-14 pt-36 text-white">
        <div className="mx-auto max-w-3xl">
          <p className="mb-3 text-sm font-bold text-red-400">TEDxAmman Community</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">TEDx Regional Workshop: Jordan</h1>
          <p className="mt-5 max-w-xl text-lg text-zinc-200">
            Meet other TEDx organizers in Jordan to share ideas about speaker curation, volunteer coordination and
            running local events.
          </p>
          <p className="mt-5 text-sm">{date} · Free registration</p>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-5 py-12">
        <h2 className="text-2xl font-bold">Workshop registration</h2>
        {loadError ? (
          <p role="alert" className="mt-4">
            We couldn’t check workshop availability.{' '}
            <button className="underline" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </p>
        ) : !workshop ? (
          <p role="status" className="mt-4">
            Checking registration availability…
          </p>
        ) : intake.status === 'success' ? (
          <p
            ref={intake.focusStatus}
            tabIndex={-1}
            role="status"
            className="mt-4 rounded-xl bg-green-50 p-4 text-green-900"
          >
            Your workshop registration was received. Your reference is{' '}
            <strong className="break-all">{intake.reference}</strong>.
          </p>
        ) : !workshop.accepting ? (
          <p className="mt-4">Workshop registration is currently closed.</p>
        ) : (
          <form
            name="tedx-workshop-registration"
            onSubmit={intake.submit}
            aria-busy={intake.status === 'submitting'}
            className="mt-6 space-y-5 rounded-xl border border-zinc-200 bg-white p-5 sm:p-8"
          >
            <div hidden>
              <input name="bot-field" autoComplete="off" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Full name
                <input className={input} name="fullName" autoComplete="name" maxLength={180} required />
              </label>
              <label>
                Email address
                <input className={input} name="email" type="email" autoComplete="email" maxLength={254} required />
              </label>
              <label>
                Phone number
                <input className={input} name="phone" type="tel" autoComplete="tel" maxLength={40} required />
              </label>
              <label>
                TEDx event name
                <input className={input} name="tedxEvent" maxLength={180} required />
              </label>
              <label>
                Your event role
                <select className={input} name="role" required defaultValue="">
                  <option value="">Choose your role</option>
                  {workshopRoles.map((role) => (
                    <option key={role}>{role}</option>
                  ))}
                </select>
              </label>
              <label>
                Year organized
                <select className={input} name="year" required defaultValue="">
                  <option value="">Choose a year</option>
                  {Array.from({ length: year - 2008 }, (_, i) => year - i).map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block">
              Topics of interest (optional)
              <textarea className={input} rows={3} maxLength={1800} name="interests" />
            </label>
            <label className="block">
              Dietary requirements (optional)
              <textarea className={input} rows={2} maxLength={600} name="dietaryRestrictions" />
            </label>
            {intake.status === 'error' && (
              <p ref={intake.focusStatus} tabIndex={-1} role="alert" className="text-red-800">
                {intake.error}
              </p>
            )}
            <button
              className="rounded-lg bg-red-700 px-5 py-3 font-semibold text-white disabled:opacity-60"
              disabled={intake.status === 'submitting'}
            >
              {intake.status === 'submitting' ? 'Submitting…' : 'Register for free'}
            </button>
          </form>
        )}
      </div>
    </article>
  );
}
