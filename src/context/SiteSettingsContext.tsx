import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// ─── TEDxAmman 2027 Pillar Type ──────────────────────────────────────────────
export interface PillarItem {
  id: 'tech' | 'yps' | 'self';
  title: string;
  editorialWord: string;
  question: string;
  description: string;
}

/** Default Beyond Why pillar content from the confirmed 2027 conference spec. */
export const DEFAULT_2027_PILLARS: PillarItem[] = [
  {
    id: 'tech',
    title: 'BEYOND TECH',
    editorialWord: 'BUILD',
    question: 'What will we build?',
    description:
      'AI, agentic AI, emerging technologies, autonomous systems and the ideas reshaping how we work, create and live. Beyond what technology can do, toward what it changes.',
  },
  {
    id: 'yps',
    title: 'BEYOND YPS',
    editorialWord: 'SHAPE',
    question: 'What will we shape together?',
    description:
      'Youth, Peace and Security: moving beyond having a voice toward meaningful participation, influence, leadership, peacebuilding and stronger communities.',
  },
  {
    id: 'self',
    title: 'BEYOND SELF',
    editorialWord: 'BECOME',
    question: 'Who will we become?',
    description:
      'The human experience: identity, psychology, health, resilience, creativity, purpose and human potential. Beyond who we are, toward who we can become.',
  },
];

export interface SiteSettings {
  comingSoonMode: boolean;
  conferenceDate: string;
  conferenceTimezone: string;
  themeName: string;
  themeTagline: string;
  themeDetails: string;
  dateSurpriseMode: boolean;
  dateSurpriseText: string;
  venueName: string;
  venueUrl: string;
  contactEmail: string;
  livestreamEnabled: boolean;
  livestreamUrl: string;
  socialInstagram: string;
  socialX: string;
  socialLinkedin: string;
  socialFacebook: string;
  socialYoutube: string;
  socialWhatsapp: string;
  statusSpeakerNominations: 'OPEN' | 'CLOSED';
  statusSponsorships: 'OPEN' | 'CLOSED';
  statusTicketSales: 'COMING_SOON' | 'OPEN' | 'WAITLIST' | 'SOLD_OUT';
  tedGlobalIdeaSearchVideoUrl: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementUrl: string;
  updatedAt?: string | null;
  // Phase 14: edition-aware fields
  activeEdition: '2025' | '2027';
  tedGlobalIdeaSearchLabel: string | null;
  pillarsJson: PillarItem[] | null;
  // Event schedule times (optional — shown on What To Expect section)
  doorsOpen?: string | null;
  doorsClose?: string | null;
  // Volunteer / team applications
  statusVolunteerApplications?: 'OPEN' | 'CLOSED';
}

export type PageOperationalState = 'live' | 'hidden' | 'paused' | 'stopped';

export interface PageControl {
  id: string;
  pageKey: string;
  path: string;
  displayName: string;
  state: PageOperationalState;
  publicMessage?: string | null;
  stateChangedAt?: string | null;
}

const DEFAULT_SITE_SETTINGS: SiteSettings = {
  comingSoonMode: false,
  // The exact date is intentionally absent from the public bundle. The public
  // settings service supplies it only after surprise mode is disabled.
  conferenceDate: '2027-01-01T09:00:00+03:00',
  conferenceTimezone: 'Asia/Amman',
  themeName: 'To Be Announced',
  themeTagline: 'A new idea is taking shape.',
  themeDetails: 'The TEDxAmman conference theme will be announced soon.',
  dateSurpriseMode: true,
  dateSurpriseText: '2027 · The Countdown Begins',
  venueName: 'Roman Theatre, Downtown Amman',
  venueUrl: 'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan',
  contactEmail: 'info@tedxamman.org',
  livestreamEnabled: false,
  livestreamUrl: '',
  socialInstagram: 'https://www.instagram.com/tedx_amman/',
  socialX: 'https://x.com/tedx_amman',
  socialLinkedin: 'https://www.linkedin.com/company/TEDxAmman',
  socialFacebook: 'https://web.facebook.com/TEDxAmman/',
  socialYoutube: 'https://www.youtube.com/@TEDx',
  socialWhatsapp: 'https://api.whatsapp.com/send/?phone=96279492074',
  statusSpeakerNominations: 'CLOSED',
  statusSponsorships: 'CLOSED',
  statusTicketSales: 'COMING_SOON',
  tedGlobalIdeaSearchVideoUrl: 'https://www.youtube-nocookie.com/embed/zj1gx0yrz8o',
  announcementEnabled: false,
  announcementText: '',
  announcementUrl: '',
  updatedAt: null,
  // Phase 14
  activeEdition: '2027',
  tedGlobalIdeaSearchLabel: null,
  pillarsJson: null,
  doorsOpen: '12:00 PM',
  doorsClose: '11:45 PM',
  statusVolunteerApplications: 'CLOSED',
};

interface SiteSettingsContextValue {
  settings: SiteSettings;
  pageControls: PageControl[];
  isLoading: boolean;
  refreshSettings: (force?: boolean) => Promise<void>;
}

export const SiteSettingsContext = createContext<SiteSettingsContextValue | undefined>(undefined);

const normalizeSettings = (value: Partial<SiteSettings> | null | undefined): SiteSettings => ({
  ...DEFAULT_SITE_SETTINGS,
  ...(value || {}),
  comingSoonMode: Boolean(value?.comingSoonMode),
  dateSurpriseMode: value?.dateSurpriseMode !== undefined ? Boolean(value.dateSurpriseMode) : true,
  livestreamEnabled: Boolean(value?.livestreamEnabled),
  announcementEnabled: Boolean(value?.announcementEnabled),
  statusSpeakerNominations: ['OPEN', 'CLOSED'].includes(value?.statusSpeakerNominations as string) ? (value?.statusSpeakerNominations as 'OPEN' | 'CLOSED') : 'CLOSED',
  statusSponsorships: ['OPEN', 'CLOSED'].includes(value?.statusSponsorships as string) ? (value?.statusSponsorships as 'OPEN' | 'CLOSED') : 'CLOSED',
  statusTicketSales: ['COMING_SOON', 'OPEN', 'WAITLIST', 'SOLD_OUT'].includes(value?.statusTicketSales as string) ? (value?.statusTicketSales as 'COMING_SOON' | 'OPEN' | 'WAITLIST' | 'SOLD_OUT') : 'COMING_SOON',
  tedGlobalIdeaSearchVideoUrl: value?.tedGlobalIdeaSearchVideoUrl || DEFAULT_SITE_SETTINGS.tedGlobalIdeaSearchVideoUrl,
  dateSurpriseText: (() => {
    const raw = value?.dateSurpriseText || DEFAULT_SITE_SETTINGS.dateSurpriseText;
    // Replace stale stored value with the current headline
    return raw === '2027 · Exact Date Will Be a Surprise'
      ? '2027 · The Countdown Begins'
      : raw;
  })(),
  // Phase 14: edition-aware fields
  activeEdition: (['2025', '2027'].includes(value?.activeEdition as string)
    ? value!.activeEdition
    : DEFAULT_SITE_SETTINGS.activeEdition) as '2025' | '2027',
  tedGlobalIdeaSearchLabel: value?.tedGlobalIdeaSearchLabel ?? null,
  pillarsJson: Array.isArray(value?.pillarsJson)
    ? (value!.pillarsJson as PillarItem[])
    : null,
});

const readCachedSettings = (): { settings: SiteSettings; pageControls: PageControl[] } => {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem('tedx_site_settings_cache') : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed.cachedAt || Date.now() - parsed.cachedAt > 5 * 60_000) throw new Error('Expired settings cache');
      return {
        settings: normalizeSettings(parsed.settings),
        pageControls: Array.isArray(parsed.pageControls) ? parsed.pageControls : [],
      };
    }
  } catch (_e) {
    // Ignore cache parse failures and fallback to defaults
  }
  return { settings: DEFAULT_SITE_SETTINGS, pageControls: [] };
};

export const SiteSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<SiteSettings>(() => readCachedSettings().settings);
  const [pageControls, setPageControls] = useState<PageControl[]>(() => readCachedSettings().pageControls);
  const [isLoading, setIsLoading] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const lastRefresh = useRef(0);

  const refreshSettings = useCallback(async (force = false) => {
    if (!force && (pending.current || Date.now() - lastRefresh.current < 15_000)) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const endpoint = '/.netlify/functions/public-site-settings' + (force ? `?fresh=${Date.now()}` : '');
      const response = await fetch(endpoint, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: force ? 'no-store' : 'default',
      });

      if (!response.ok) throw new Error('Settings service unavailable');
      const payload = await response.json();
      const nextSettings = normalizeSettings(payload.settings);
      const nextControls = Array.isArray(payload.pageControls) ? payload.pageControls : [];
      lastRefresh.current = Date.now();
      setSettings(previous => JSON.stringify(previous) === JSON.stringify(nextSettings) ? previous : nextSettings);
      setPageControls(previous => JSON.stringify(previous) === JSON.stringify(nextControls) ? previous : nextControls);
      try {
        localStorage.setItem('tedx_site_settings_cache', JSON.stringify({ settings: nextSettings, pageControls: nextControls, cachedAt: Date.now() }));
      } catch (_storageErr) {
        // Storage quotas or private browsing mode might prevent caching
      }
    } catch {
      // The public website remains available using cached/default settings
    } finally {
      if (pending.current === controller) pending.current = null;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    const refreshVisibleSettings = () => {
      if (document.visibilityState === 'visible') void refreshSettings();
    };
    const refreshAfterAdminChange = (event: StorageEvent) => {
      if (event.key === 'tedx-site-settings-changed') void refreshSettings(true);
    };
    const intervalId = window.setInterval(refreshVisibleSettings, 60_000);
    window.addEventListener('focus', refreshVisibleSettings);
    window.addEventListener('storage', refreshAfterAdminChange);
    document.addEventListener('visibilitychange', refreshVisibleSettings);

    return () => {
      pending.current?.abort();
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshVisibleSettings);
      window.removeEventListener('storage', refreshAfterAdminChange);
      document.removeEventListener('visibilitychange', refreshVisibleSettings);
    };
  }, [refreshSettings]);

  const value = useMemo(
    () => ({ settings, pageControls, isLoading, refreshSettings }),
    [settings, pageControls, isLoading, refreshSettings],
  );

  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
};

export const useSiteSettings = () => {
  const context = useContext(SiteSettingsContext);
  if (!context) throw new Error('useSiteSettings must be used within SiteSettingsProvider');
  return context;
};

export const getConferenceYear = (settings: SiteSettings) =>
  new Date(settings.conferenceDate).getFullYear();

export const isPublishedSetting = (value: string | null | undefined) => {
  const normalized = String(value || '').trim().toLowerCase();
  return Boolean(normalized) && !['to be announced', 'tba', 'coming soon'].includes(normalized);
};

/** Returns true when the public site should present the 2027 edition. */
export const is2027Edition = (settings: SiteSettings) =>
  settings.activeEdition === '2027';

/** Returns true when the theme has been officially revealed (not TBA). */
export const isThemeAnnounced = (settings: SiteSettings) =>
  isPublishedSetting(settings.themeName) &&
  settings.themeName.trim().toLowerCase() !== 'beyond why coming soon';

/** Returns the active pillar set: admin-edited if set, otherwise spec defaults. */
export const getActivePillars = (settings: SiteSettings) =>
  settings.pillarsJson && settings.pillarsJson.length > 0
    ? settings.pillarsJson
    : DEFAULT_2027_PILLARS;

export const formatConferenceDate = (
  settings: SiteSettings,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  },
  forceExact = false,
) => {
  if (settings.dateSurpriseMode && !forceExact) {
    return settings.dateSurpriseText || '2027 · The Countdown Begins';
  }
  return new Intl.DateTimeFormat('en-US', {
    ...options,
    timeZone: settings.conferenceTimezone,
  }).format(new Date(settings.conferenceDate));
};
