import { adminFetch } from '../../utils/admin-fetch';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, CheckCircle2, Eye, EyeOff, Palette, Save,
  Settings2, MapPin, Ticket, Video, Link as LinkIcon, Megaphone,
  Loader2, RotateCcw, ShieldCheck, Layers, ChevronDown, ChevronUp, Sparkles
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  formatConferenceDate,
  getConferenceYear,
  PillarItem,
  DEFAULT_2027_PILLARS,
  SiteSettings,
  useSiteSettings,
} from '../../context/SiteSettingsContext';

/** The approved 2027 BEYOND WHY theme content for the quick-fill button */
const BEYOND_WHY_DEFAULTS = {
  themeName: 'BEYOND WHY',
  themeTagline: 'The question was only the beginning.',
  themeDetails:
    'TEDxAmman 2027: BEYOND WHY is the next chapter in our conference story.\n\nIn 2025, we asked why. We questioned assumptions, challenged limits, and discovered that the most powerful ideas begin with a single question. That question was only the beginning.\n\nIn 2027, we go beyond the question.\n\nBeyond Why is built on three conference pillars:\n\n• BEYOND TECH (BUILD): AI, agentic systems, and emerging technologies are not just tools; they are reshaping how we work, create, and live. What will we build with them?\n\n• BEYOND YPS (SHAPE): Youth, Peace and Security: moving beyond having a voice toward meaningful leadership, influence, and community change. What will we shape together?\n\n• BEYOND SELF (BECOME): Identity, psychology, resilience, and human potential. Beyond who we are today. Who will we become?\n\nTEDxAmman 2027 brings together the region\'s most compelling ideas across these three pillars for an unforgettable conference in Amman.',
  conferenceDate: '2027-07-10',
  dateSurpriseMode: false,
  activeEdition: '2027' as '2025' | '2027',
  pillarsJson: DEFAULT_2027_PILLARS,
};

const dateInputValue = (isoDate: string) => isoDate.slice(0, 10);

export default function SiteSettingsPage() {
  const { token } = useAdminAuth();
  const { settings, isLoading, refreshSettings } = useSiteSettings();
  const [form, setForm] = useState<SiteSettings>(settings);
  const [conferenceDate, setConferenceDate] = useState(dateInputValue(settings.conferenceDate));
  const [saving, setSaving] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [privateSettingsLoaded, setPrivateSettingsLoaded] = useState(false);
  const [privateSettingsError, setPrivateSettingsError] = useState('');
  const [privateSettingsAttempt, setPrivateSettingsAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pillarsExpanded, setPillarsExpanded] = useState(false);

  const loadPrivateSettings = useCallback(async () => {
    const response = await adminFetch(`/.netlify/functions/site-settings?admin=${Date.now()}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Unable to load private conference settings');

    const nextSettings = payload.settings as SiteSettings;
    setForm(nextSettings);
    setConferenceDate(dateInputValue(nextSettings.conferenceDate));
  }, [token]);

  useEffect(() => {
    setPrivateSettingsLoaded(false);setPrivateSettingsError('');
    loadPrivateSettings()
      .catch((err: unknown) => {const message = err instanceof Error ? err.message : 'Unable to load private conference settings';setError(message);setPrivateSettingsError(message);})
      .finally(() => setPrivateSettingsLoaded(true));
  }, [loadPrivateSettings, privateSettingsAttempt]);

  const previewSettings = useMemo<SiteSettings>(() => ({
    ...form,
    conferenceDate: `${conferenceDate}T09:00:00+03:00`,
  }), [form, conferenceDate]);

  const updateField = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setMessage('');
    setError('');
  };

  const changeComingSoonMode = async () => {
    const nextValue = !form.comingSoonMode;
    if (nextValue && !window.confirm('Turn on Coming Soon Mode now? Every public website URL will immediately show only the Coming Soon page. The admin panel will remain accessible.')) {
      return;
    }

    setSwitchingMode(true);
    setMessage('');
    setError('');

    try {
      const response = await adminFetch('/.netlify/functions/site-settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ comingSoonMode: nextValue }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to change Coming Soon Mode');

      setForm((current) => ({ ...current, comingSoonMode: nextValue }));
      await Promise.all([refreshSettings(true), loadPrivateSettings()]);
      window.localStorage.setItem('tedx-site-settings-changed', String(Date.now()));
      setMessage(nextValue
        ? 'Coming Soon Mode is live. All public URLs now show only the Coming Soon page.'
        : 'The full public website is live again.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to change Coming Soon Mode');
    } finally {
      setSwitchingMode(false);
    }
  };

  const restoreRomanTheatre = () => {
    setForm((current) => ({
      ...current,
      venueName: 'Roman Theatre, Downtown Amman',
      venueUrl: 'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan',
    }));
    setMessage('Roman Theatre restored in this form. Select Save Changes to publish it.');
    setError('');
  };

  const keepThemePrivate = () => {
    setForm((current) => ({
      ...current,
      themeName: 'To Be Announced',
      themeTagline: 'A new chapter is taking shape.',
      themeDetails: 'The TEDxAmman 2027 conference theme will be announced through the official TEDxAmman channels.',
    }));
    setMessage('Private-theme wording restored in this form. Select Save Changes to publish it.');
    setError('');
  };

  /** Apply the approved BEYOND WHY 2027 defaults with one click */
  const applyBeyondWhyDefaults = () => {
    if (!window.confirm('Apply all BEYOND WHY 2027 defaults? This will update the theme, tagline, details, pillars, date (10 July 2027), and conference edition to 2027. You still need to Save Changes to publish.')) return;
    setConferenceDate(BEYOND_WHY_DEFAULTS.conferenceDate);
    setForm((current) => ({
      ...current,
      themeName: BEYOND_WHY_DEFAULTS.themeName,
      themeTagline: BEYOND_WHY_DEFAULTS.themeTagline,
      themeDetails: BEYOND_WHY_DEFAULTS.themeDetails,
      dateSurpriseMode: BEYOND_WHY_DEFAULTS.dateSurpriseMode,
      activeEdition: BEYOND_WHY_DEFAULTS.activeEdition,
      pillarsJson: BEYOND_WHY_DEFAULTS.pillarsJson,
    }));
    setMessage('BEYOND WHY 2027 defaults applied. Review below and select Save Changes to publish.');
    setError('');
  };

  const updatePillar = (index: number, field: keyof PillarItem, value: string) => {
    const currentPillars = (form.pillarsJson ?? DEFAULT_2027_PILLARS) as PillarItem[];
    const updated = currentPillars.map((p, i) =>
      i === index ? { ...p, [field]: value } : p
    );
    setForm((current) => ({ ...current, pillarsJson: updated }));
    setMessage('');
    setError('');
  };

  const resetPillarsToDefaults = () => {
    setForm((current) => ({ ...current, pillarsJson: DEFAULT_2027_PILLARS }));
    setMessage('Pillars reset to spec defaults. Save Changes to publish.');
    setError('');
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');

    try {
      const response = await adminFetch('/.netlify/functions/site-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(previewSettings),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to save website settings');

      await Promise.all([refreshSettings(true), loadPrivateSettings()]);
      setMessage('Website settings saved. The public website now uses these values.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save website settings');
    } finally {
      setSaving(false);
    }
  };

  if (privateSettingsError) return <div role="alert" className="rounded-xl border border-red-800 p-5 text-red-300">{privateSettingsError}<button type="button" onClick={() => setPrivateSettingsAttempt(value => value + 1)} className="ml-3 underline">Retry settings</button></div>;

  if (isLoading || !privateSettingsLoaded) {
    return <div className="h-64 rounded-2xl bg-zinc-900 border border-zinc-800 animate-pulse" />;
  }

  return (
    <form onSubmit={save} className="w-full space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-ted-red text-xs font-bold uppercase tracking-[0.2em] mb-2">
            <Settings2 size={15} /> Website Control
          </div>
          <h1 className="text-3xl font-black text-white">Conference Control Center</h1>
          <p className="text-sm text-gray-500 mt-1 max-w-2xl">One source of truth for the public website, date, theme, venue, and conference lifecycle.</p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-ted-red hover:bg-red-700 disabled:opacity-50 text-white text-sm font-bold transition-colors shadow-lg shadow-red-900/20"
        >
          <Save size={16} /> {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-xl border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm text-green-300">
          <CheckCircle2 size={17} /> {message}
        </div>
      )}
      {error && <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-10 items-start">
        <div className="space-y-8">

      {/* ═══════════════════════════════════════════════════════════
          CONFERENCE EDITION: Phase 14 addition
          ═══════════════════════════════════════════════════════════ */}
      <section className="rounded-2xl border border-ted-red/20 bg-gradient-to-br from-zinc-900/80 to-ted-red/[0.04] p-5 sm:p-6 space-y-6">
        <div className="flex items-center gap-2 font-bold text-white">
          <Layers size={18} className="text-ted-red" />
          Conference Edition
          <span className="ml-auto px-2 py-0.5 rounded text-[10px] bg-ted-red/15 text-ted-red font-black tracking-widest uppercase">
            {form.activeEdition}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-gray-500">
          Controls which conference edition the public website presents. Switch to 2027 to activate the BEYOND WHY experience. Switching to 2025 shows the archived 2025 schedule and content.
        </p>

        {/* Edition toggle */}
        <div className="grid grid-cols-2 gap-3">
          {(['2025', '2027'] as const).map((edition) => (
            <button
              key={edition}
              type="button"
              onClick={() => { updateField('activeEdition', edition); setMessage(''); setError(''); }}
              className={`relative py-4 px-4 rounded-xl font-black text-lg tracking-wider transition-all duration-300 border-2 ${
                form.activeEdition === edition
                  ? 'bg-ted-red/10 border-ted-red text-white shadow-[0_0_20px_rgba(230,43,30,0.15)]'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-600'
              }`}
            >
              {edition}
              {edition === '2025' && <div className="text-[10px] font-normal tracking-widest mt-1 opacity-60">Legacy Archive</div>}
              {edition === '2027' && <div className="text-[10px] font-normal tracking-widest mt-1 opacity-60">Active Edition</div>}
              {form.activeEdition === edition && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-ted-red shadow-[0_0_8px_rgba(230,43,30,0.8)]" />
              )}
            </button>
          ))}
        </div>

        {/* Quick-fill button */}
        <button
          type="button"
          onClick={applyBeyondWhyDefaults}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-ted-red/30 bg-ted-red/5 px-4 py-3 text-sm font-bold text-ted-red hover:bg-ted-red/10 transition-colors"
        >
          <Sparkles size={16} />
          Apply BEYOND WHY 2027 Defaults
        </button>
        <p className="text-[11px] text-zinc-600">
          Fills in the approved 2027 theme name, tagline, full narrative, date (10 July 2027), and all three Beyond Why pillars. You still need to click Save Changes.
        </p>

        {/* TED Global Idea Search Label */}
        <div>
          <label htmlFor="gis-label" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">TED Global Idea Search: Homepage Section Label (optional)</label>
          <input
            id="gis-label"
            type="text"
            maxLength={240}
            value={form.tedGlobalIdeaSearchLabel || ''}
            onChange={(e) => updateField('tedGlobalIdeaSearchLabel', e.target.value || null as any)}
            placeholder={form.activeEdition === '2027' ? 'TEDxAmman 2025 Initiative' : 'Featured Initiative'}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white text-sm outline-none focus:border-ted-red transition-colors"
          />
          <p className="text-xs text-gray-500 mt-1">Overrides the badge label above the video section. Leave empty to use the edition-aware default.</p>
        </div>

        {/* Pillars editor */}
        {form.activeEdition === '2027' && (
          <div className="pt-4 border-t border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white">Beyond Why Pillars</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetPillarsToDefaults}
                  className="text-[11px] text-zinc-500 hover:text-zinc-300 underline underline-offset-2 transition-colors"
                >
                  Reset to spec defaults
                </button>
                <button
                  type="button"
                  onClick={() => setPillarsExpanded(!pillarsExpanded)}
                  className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 transition-colors px-2 py-1 rounded border border-zinc-800"
                >
                  {pillarsExpanded ? <><ChevronUp size={12} /> Collapse</> : <><ChevronDown size={12} /> Edit Pillars</>}
                </button>
              </div>
            </div>
            {pillarsExpanded && (
              <div className="space-y-6">
                {(form.pillarsJson ?? DEFAULT_2027_PILLARS).map((pillar, idx) => (
                  <div key={pillar.id} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-black tracking-widest text-ted-red uppercase">
                      <span className="w-5 h-5 rounded-full bg-ted-red/10 flex items-center justify-center text-[10px]">{idx + 1}</span>
                      {pillar.title}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Title</label>
                        <input
                          value={pillar.title}
                          onChange={(e) => updatePillar(idx, 'title', e.target.value)}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white text-xs outline-none focus:border-ted-red"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Editorial Word</label>
                        <input
                          value={pillar.editorialWord}
                          onChange={(e) => updatePillar(idx, 'editorialWord', e.target.value)}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white text-xs outline-none focus:border-ted-red"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Question</label>
                      <input
                        value={pillar.question}
                        onChange={(e) => updatePillar(idx, 'question', e.target.value)}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white text-xs outline-none focus:border-ted-red"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Description</label>
                      <textarea
                        rows={3}
                        value={pillar.description}
                        onChange={(e) => updatePillar(idx, 'description', e.target.value)}
                        className="w-full resize-y rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white text-xs outline-none focus:border-ted-red"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Global Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6 transition-colors hover:border-zinc-700">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-white font-bold">
                {form.comingSoonMode ? <EyeOff size={18} className="text-ted-red" /> : <Eye size={18} className="text-green-400" />}
                Coming Soon Mode
              </div>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Overrides all public URLs to show only the TEDxAmman coming-soon landing page.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.comingSoonMode}
              onClick={changeComingSoonMode}
              disabled={switchingMode}
              aria-label={`${form.comingSoonMode ? 'Disable' : 'Enable'} Coming Soon Mode immediately`}
              className={`relative shrink-0 w-14 h-8 rounded-full transition-colors disabled:cursor-wait disabled:opacity-60 ${form.comingSoonMode ? 'bg-ted-red' : 'bg-zinc-700'}`}
            >
              {switchingMode
                ? <Loader2 className="absolute left-4 top-2 h-4 w-4 animate-spin text-white" />
                : <span className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-transform ${form.comingSoonMode ? 'translate-x-7' : 'translate-x-1'}`} />}
            </button>
          </div>
          <div className={`mt-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-[11px] font-bold uppercase tracking-wider ${form.comingSoonMode ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-green-500/20 bg-green-500/10 text-green-300'}`}>
            <ShieldCheck size={14} /> {form.comingSoonMode ? 'Public website hidden' : 'Full public website live'}
          </div>
          <p className="mt-2 text-[11px] text-zinc-600">This switch publishes immediately, is audit-logged, and does not require Save Changes.</p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6 transition-colors hover:border-zinc-700">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-white font-bold">
                <Video size={18} className={form.livestreamEnabled ? "text-red-500" : "text-gray-400"} />
                Live Stream Mode
              </div>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Replaces the homepage hero section with the live stream video player. Use this on conference day.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.livestreamEnabled}
              onClick={() => updateField('livestreamEnabled', !form.livestreamEnabled)}
              className={`relative shrink-0 w-14 h-8 rounded-full transition-colors ${form.livestreamEnabled ? 'bg-ted-red' : 'bg-zinc-700'}`}
            >
              <span className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-transform ${form.livestreamEnabled ? 'translate-x-7' : 'translate-x-1'}`} />
            </button>
          </div>
          {form.livestreamEnabled && (
            <div className="mt-4 pt-4 border-t border-zinc-800 animate-in fade-in slide-in-from-top-2">
              <label htmlFor="livestream-url" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Live Stream Embed URL</label>
              <input
                id="livestream-url"
                type="url"
                value={form.livestreamUrl || ''}
                onChange={(event) => updateField('livestreamUrl', event.target.value)}
                placeholder="https://youtube.com/..."
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white text-sm outline-none focus:border-ted-red transition-colors"
              />
            </div>
          )}

          <div className="mt-6 pt-6 border-t border-zinc-800">
            <label htmlFor="ted-global-idea-search-video-url" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">TED Global Idea Search Video URL</label>
            <input
              id="ted-global-idea-search-video-url"
              type="url"
              value={form.tedGlobalIdeaSearchVideoUrl || ''}
              onChange={(event) => updateField('tedGlobalIdeaSearchVideoUrl', event.target.value)}
              placeholder="https://youtube.com/..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white text-sm outline-none focus:border-ted-red transition-colors"
            />
            <p className="text-xs text-gray-500 mt-2">Provides a video embedded in the homepage right below the hero section.</p>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-md">
            <div className="flex items-center gap-2 font-bold text-white">
              <Megaphone size={18} className={form.announcementEnabled ? 'text-ted-red' : 'text-gray-500'} />
              Website Announcement
            </div>
            <p className="mt-1 text-xs sm:text-sm text-gray-500">Publish one concise, persistent notice below the public navigation without changing page content.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.announcementEnabled}
            onClick={() => updateField('announcementEnabled', !form.announcementEnabled)}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${form.announcementEnabled ? 'bg-ted-red' : 'bg-zinc-700'}`}
          >
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${form.announcementEnabled ? 'translate-x-7' : 'translate-x-1'}`} />
          </button>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="announcement-text" className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-400">Announcement text</label>
            <input
              id="announcement-text"
              maxLength={240}
              value={form.announcementText}
              onChange={(event) => updateField('announcementText', event.target.value)}
              placeholder="Speaker nominations are now open"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-ted-red"
            />
          </div>
          <div>
            <label htmlFor="announcement-url" className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-400">Link (optional)</label>
            <input
              id="announcement-url"
              value={form.announcementUrl}
              onChange={(event) => updateField('announcementUrl', event.target.value)}
              placeholder="/nominate or https://..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-ted-red"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Date & Announcement */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 text-white font-bold">
            <CalendarDays size={18} className="text-ted-red" /> Date & Announcement
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Surprise Date Mode</span>
                  {form.dateSurpriseMode && <span className="px-2 py-0.5 rounded text-[10px] bg-ted-red/20 text-ted-red font-black tracking-widest uppercase">ACTIVE</span>}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">Hide exact calendar day to build hype</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.dateSurpriseMode}
                onClick={() => updateField('dateSurpriseMode', !form.dateSurpriseMode)}
                className={`relative shrink-0 w-14 h-8 rounded-full transition-colors ${form.dateSurpriseMode ? 'bg-ted-red' : 'bg-zinc-700'}`}
              >
                <span className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-transform ${form.dateSurpriseMode ? 'translate-x-7' : 'translate-x-1'}`} />
              </button>
            </div>

            {form.dateSurpriseMode && (
              <div className="pt-2 border-t border-zinc-800 animate-in fade-in">
                <label htmlFor="surprise-text" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Surprise Announcement Text</label>
                <input
                  id="surprise-text"
                  type="text"
                  value={form.dateSurpriseText || ''}
                  onChange={(event) => updateField('dateSurpriseText', event.target.value)}
                  placeholder="e.g. 2027 · The Countdown Begins"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-white text-sm outline-none focus:border-ted-red transition-colors"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="conference-date" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Internal Calendar Date (Hidden when Surprise is on)</label>
            <input
              id="conference-date"
              type="date"
              required
              value={conferenceDate}
              onChange={(event) => setConferenceDate(event.target.value)}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-ted-red transition-colors"
            />
          </div>

          <div className="rounded-xl border border-zinc-800 bg-black/40 p-4">
            <div className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-bold">Public Website Display Preview</div>
            <div className="text-lg font-black text-white mt-1.5">{formatConferenceDate(previewSettings)}</div>
            <div className="text-xs text-gray-400 mt-1">
              {previewSettings.dateSurpriseMode
                ? '✨ Hype mode active: Exact date is kept secret across all public pages, schedules, and chatbot.'
                : 'Asia/Amman timezone · 9:00 AM default start time'}
            </div>
          </div>
        </section>

        {/* Theme Settings */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 text-white font-bold">
            <Palette size={18} className="text-ted-red" /> Conference Theme
          </div>
          <button
            type="button"
            onClick={keepThemePrivate}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-bold text-zinc-300 transition-colors hover:border-ted-red/60 hover:text-white"
          >
            <EyeOff size={14} /> Keep 2027 theme private
          </button>
          <div>
            <label htmlFor="theme-name" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Theme name</label>
            <input
              id="theme-name"
              required
              maxLength={160}
              value={form.themeName}
              onChange={(event) => updateField('themeName', event.target.value)}
              placeholder="To Be Announced"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-ted-red transition-colors"
            />
          </div>
          <div>
            <label htmlFor="theme-tagline" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Theme tagline</label>
            <input
              id="theme-tagline"
              maxLength={240}
              value={form.themeTagline}
              onChange={(event) => updateField('themeTagline', event.target.value)}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-ted-red transition-colors"
            />
          </div>
          <div>
            <label htmlFor="theme-details" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Theme details</label>
            <textarea
              id="theme-details"
              rows={5}
              maxLength={4000}
              value={form.themeDetails}
              onChange={(event) => updateField('themeDetails', event.target.value)}
              className="w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-ted-red transition-colors"
            />
          </div>
        </section>

        {/* Conference Lifecycle Controls */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 text-white font-bold">
            <Ticket size={18} className="text-ted-red" /> Conference Lifecycle
          </div>
          <p className="text-sm text-gray-500 mb-2">Automatically show or hide public forms and buttons based on these conference statuses.</p>

          <div className="space-y-5">
            <div>
              <label htmlFor="volunteer-status" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Volunteer Applications</label>
              <select id="volunteer-status" value={form.statusVolunteerApplications || 'CLOSED'} onChange={event => updateField('statusVolunteerApplications', event.target.value as 'OPEN' | 'CLOSED')} className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-ted-red">
                <option value="OPEN">Open (Accepting applications)</option><option value="CLOSED">Closed</option>
              </select>
            </div>
            {/* Speaker Nominations Control */}
            <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-bold text-gray-200 uppercase tracking-wider">
                    Speaker Nominations Portal
                  </label>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Controls whether the public form at <span className="font-mono text-zinc-400">/nominate</span> is accepting submissions or locked.
                  </p>
                </div>
                <a
                  href="/nominate"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-ted-red hover:underline font-semibold shrink-0"
                >
                  View /nominate ↗
                </a>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => updateField('statusSpeakerNominations', 'OPEN')}
                  className={`py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                    form.statusSpeakerNominations === 'OPEN'
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-950/40'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${form.statusSpeakerNominations === 'OPEN' ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'}`} />
                  <span>Open (Accepting)</span>
                </button>

                <button
                  type="button"
                  onClick={() => updateField('statusSpeakerNominations', 'CLOSED')}
                  className={`py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                    form.statusSpeakerNominations === 'CLOSED'
                      ? 'bg-red-500/20 border-red-500 text-red-300 shadow-md shadow-red-950/40'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${form.statusSpeakerNominations === 'CLOSED' ? 'bg-red-400' : 'bg-zinc-600'}`} />
                  <span>Closed (Locked)</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Sponsorships</label>
              <select
                value={form.statusSponsorships}
                onChange={(e) => updateField('statusSponsorships', e.target.value as any)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-ted-red appearance-none"
              >
                <option value="OPEN">Open (Accepting inquiries)</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Ticket Sales & Registration</label>
              <select
                value={form.statusTicketSales}
                onChange={(e) => updateField('statusTicketSales', e.target.value as any)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none focus:border-ted-red appearance-none"
              >
                <option value="COMING_SOON">Coming Soon</option>
                <option value="OPEN">Open (Tickets Available)</option>
                <option value="WAITLIST">Waitlist Only</option>
                <option value="SOLD_OUT">Sold Out</option>
              </select>
            </div>
          </div>
        </section>

        {/* Venue, Contact & Social */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 text-white font-bold">
            <MapPin size={18} className="text-ted-red" /> Venue, Contact & Social
          </div>
          <button
            type="button"
            onClick={restoreRomanTheatre}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-bold text-zinc-300 transition-colors hover:border-ted-red/60 hover:text-white"
          >
            <RotateCcw size={14} /> Restore Roman Theatre
          </button>

          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="doors-open" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Doors Open</label><input id="doors-open" maxLength={60} value={form.doorsOpen || ''} onChange={event => updateField('doorsOpen', event.target.value)} placeholder="12:00 PM" className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white text-sm" /></div>
              <div><label htmlFor="doors-close" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Event Ends</label><input id="doors-close" maxLength={60} value={form.doorsClose || ''} onChange={event => updateField('doorsClose', event.target.value)} placeholder="11:45 PM" className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white text-sm" /></div>
            </div>
            <div>
              <label htmlFor="venue-name" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Venue Name</label>
              <input
                id="venue-name"
                value={form.venueName}
                onChange={(event) => updateField('venueName', event.target.value)}
                placeholder="e.g. Roman Theatre"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white text-sm outline-none focus:border-ted-red"
              />
            </div>

            <div>
              <label htmlFor="venue-url" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Venue Map URL (Google Maps)</label>
              <input
                id="venue-url"
                type="url"
                value={form.venueUrl}
                onChange={(event) => updateField('venueUrl', event.target.value)}
                placeholder="https://maps.app.goo.gl/..."
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white text-sm outline-none focus:border-ted-red"
              />
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Primary Support Email</label>
              <input
                id="contact-email"
                type="email"
                value={form.contactEmail}
                onChange={(event) => updateField('contactEmail', event.target.value)}
                placeholder="info@tedxamman.org"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white text-sm outline-none focus:border-ted-red"
              />
            </div>

            <div className="pt-4 border-t border-zinc-800">
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Social Media Links</label>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 flex justify-center text-gray-500"><LinkIcon size={16} /></div>
                  <input
                    value={form.socialInstagram}
                    onChange={(event) => updateField('socialInstagram', event.target.value)}
                    placeholder="Instagram URL"
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-white text-sm outline-none focus:border-ted-red"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 flex justify-center text-gray-500"><LinkIcon size={16} /></div>
                  <input
                    value={form.socialLinkedin}
                    onChange={(event) => updateField('socialLinkedin', event.target.value)}
                    placeholder="LinkedIn URL"
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-white text-sm outline-none focus:border-ted-red"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 flex justify-center text-gray-500"><LinkIcon size={16} /></div>
                  <input
                    value={form.socialX}
                    onChange={(event) => updateField('socialX', event.target.value)}
                    placeholder="X (Twitter) URL"
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-white text-sm outline-none focus:border-ted-red"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 flex justify-center text-gray-500"><LinkIcon size={16} /></div>
                  <input
                    value={form.socialFacebook}
                    onChange={(event) => updateField('socialFacebook', event.target.value)}
                    placeholder="Facebook URL"
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-white text-sm outline-none focus:border-ted-red"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 flex justify-center text-gray-500"><LinkIcon size={16} /></div>
                  <input
                    value={form.socialYoutube}
                    onChange={(event) => updateField('socialYoutube', event.target.value)}
                    placeholder="YouTube URL"
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-white text-sm outline-none focus:border-ted-red"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-8 flex justify-center text-gray-500"><LinkIcon size={16} /></div>
                  <input
                    value={form.socialWhatsapp}
                    onChange={(event) => updateField('socialWhatsapp', event.target.value)}
                    placeholder="WhatsApp URL"
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-white text-sm outline-none focus:border-ted-red"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-black">
        <div className="border-b border-zinc-800 px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] text-gray-500">Theme page preview</div>
        <div className="relative px-6 py-12 text-center">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(230,43,30,0.16),_transparent_58%)]" />
          <div className="relative">
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-ted-red">TEDxAmman {getConferenceYear(previewSettings)}</div>
            <h2 className="text-3xl sm:text-5xl font-black text-white mt-4">{form.themeName || 'To Be Announced'}</h2>
            <p className="text-gray-400 mt-3">{form.themeTagline}</p>
          </div>
        </div>
      </section>
      </div>

        {/* Right Side: Live Preview */}
        <div className="hidden xl:block relative rounded-3xl border border-zinc-800 bg-black overflow-hidden h-[90vh] sticky top-8 shadow-2xl shadow-red-900/10">
          <div className="absolute top-0 inset-x-0 h-10 bg-zinc-900 border-b border-zinc-800 flex items-center px-4 z-50">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <div className="w-3 h-3 rounded-full bg-amber-500" />
              <div className="w-3 h-3 rounded-full bg-green-500" />
            </div>
            <div className="mx-auto text-xs font-medium text-zinc-500 uppercase tracking-widest">Live Preview</div>
          </div>
          <div className="w-full h-full pt-10 overflow-y-auto overflow-x-hidden">
            <div className="relative flex min-h-full flex-col bg-[#050505] text-white">
              <div className="flex h-16 items-center justify-between border-b border-white/10 px-7">
                <div className="text-xl font-black"><span className="text-ted-red">TEDx</span>Amman</div>
                <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  <span>Program</span><span>Tickets</span><span>About</span>
                </div>
              </div>

              {!previewSettings.comingSoonMode && previewSettings.announcementEnabled && previewSettings.announcementText && (
                <div className="mx-6 mt-4 rounded-full border border-ted-red/40 bg-black px-4 py-2 text-center text-[10px] font-bold">
                  <span className="mr-2 text-ted-red">TEDxAmman</span>{previewSettings.announcementText}
                </div>
              )}

              <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-8 py-20 text-center">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(230,43,30,0.18),_transparent_55%)]" />
                <div className="relative z-10">
                  {previewSettings.comingSoonMode ? (
                    <>
                      <div className="relative mx-auto mb-9 flex h-24 w-48 items-center justify-center rounded-2xl bg-white shadow-[0_0_60px_rgba(230,43,30,0.18)]">
                        <div className="text-2xl font-black"><span className="text-ted-red">TEDx</span><span className="text-black">Amman</span></div>
                        <span className="absolute -inset-3 rounded-[22px] border border-ted-red/30" />
                      </div>
                      <div className="text-[10px] font-black uppercase tracking-[0.4em] text-ted-red">TEDxAmman</div>
                      <h2 className="mt-5 text-5xl font-black leading-none">Coming Soon</h2>
                      <p className="mx-auto mt-4 max-w-xs text-sm leading-relaxed text-zinc-500">The full website is hidden. No date, theme, navigation, or public page is exposed.</p>
                    </>
                  ) : previewSettings.livestreamEnabled ? (
                    <>
                      <div className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-full bg-ted-red px-3 py-1 text-[10px] font-black uppercase tracking-widest">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> Live Now
                      </div>
                      <h2 className="text-4xl font-black">TEDxAmman Live</h2>
                      <p className="mt-3 text-sm text-zinc-400">The saved YouTube stream replaces the public hero.</p>
                    </>
                  ) : (
                    <>
                      <div className="text-xs font-black uppercase tracking-[0.28em] text-ted-red">TEDxAmman {getConferenceYear(previewSettings)}</div>
                      <h2 className="mt-5 text-5xl font-black leading-none">{previewSettings.themeName || 'To Be Announced'}</h2>
                      <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-zinc-400">{previewSettings.themeTagline}</p>
                      <div className="mt-7 text-sm font-bold">{formatConferenceDate(previewSettings)}</div>
                      <div className="mt-2 text-xs text-zinc-500">{previewSettings.venueName}</div>
                    </>
                  )}
                </div>
              </div>

              {!previewSettings.comingSoonMode && <div className="grid grid-cols-3 border-t border-white/10 text-center text-[10px] uppercase tracking-wider text-zinc-500">
                <div className="border-r border-white/10 p-4">Tickets · {previewSettings.statusTicketSales.replace('_', ' ')}</div>
                <div className="border-r border-white/10 p-4">Nominations · {previewSettings.statusSpeakerNominations}</div>
                <div className="p-4">Partners · {previewSettings.statusSponsorships}</div>
              </div>}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
