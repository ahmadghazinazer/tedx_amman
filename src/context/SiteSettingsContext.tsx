import { CONFERENCE_2027_DRAFT, CONFERENCE_2027_PILLARS, withPublished2027Content } from '../content/conference2027';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// ─── TEDxAmman 2027 Pillar Type ──────────────────────────────────────────────
export interface PillarItem {
  id: 'tech' | 'yps' | 'self';
  title: string;
  editorialWord: string;
  question: string;
  description: string;
}

/** Editorial defaults; dates and venues remain planned until confirmed. */
export const DEFAULT_2027_PILLARS: PillarItem[] = CONFERENCE_2027_PILLARS;

export const localConferencePreview = import.meta.env.DEV && import.meta.env.VITE_CONFERENCE_2027_PREVIEW === 'true';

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
  conferenceDate: CONFERENCE_2027_DRAFT.conferenceDate,
  conferenceTimezone: CONFERENCE_2027_DRAFT.conferenceTimezone,
  themeName: CONFERENCE_2027_DRAFT.themeName,
  themeTagline: CONFERENCE_2027_DRAFT.themeTagline,
  themeDetails: CONFERENCE_2027_DRAFT.themeDetails,
  dateSurpriseMode: CONFERENCE_2027_DRAFT.dateSurpriseMode,
  dateSurpriseText: '2027 · The Countdown Begins',
  venueName: CONFERENCE_2027_DRAFT.venueName,
  venueUrl: 'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan',
  contactEmail: 'contact@tedxamman.org',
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
  pillarsJson: CONFERENCE_2027_PILLARS,
  doorsOpen: null,
  doorsClose: null,
  statusVolunteerApplications: 'CLOSED',
};

interface SiteSettingsContextValue {
  settings: SiteSettings;
  pageControls: PageControl[];
  isLoading: boolean;
  refreshSettings: (force?: boolean) => Promise<void>;
}

export const SiteSettingsContext = createContext<SiteSettingsContextValue | undefined>(undefined);

const normalizeSettings = (value: Partial<SiteSettings> | null | undefined): SiteSettings => withPublished2027Content({
  ...DEFAULT_SITE_SETTINGS,
  ...(value || {}),
  // Replace the retired general-inquiries address and local QA placeholder.
  // Keep other addresses configurable through the admin site settings.
  contactEmail: !value?.contactEmail || ['info@tedxamman.org', 'info@example.test'].includes(value.contactEmail.trim().toLowerCase())
    ? DEFAULT_SITE_SETTINGS.contactEmail : value.contactEmail,
  comingSoonMode: Boolean(value?.comingSoonMode),
  dateSurpriseMode: value?.dateSurpriseMode !== undefined ? Boolean(value.dateSurpriseMode) : DEFAULT_SITE_SETTINGS.dateSurpriseMode,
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
  ...(localConferencePreview ? CONFERENCE_2027_DRAFT : {}),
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
  return { settings: normalizeSettings(DEFAULT_SITE_SETTINGS), pageControls: [] };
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
        localStorage.setItem('tedx_site_settings_cache', JSON.stringify({ settings: payload.settings, pageControls: nextControls, cachedAt: Date.now() }));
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
      // StrictMode immediately mounts the effects again in development.
      // Release the aborted request before that refresh checks for work in flight.
      const request = pending.current;
      pending.current = null;
      request?.abort();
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

export const isPlanned2027Conference = (settings: SiteSettings) =>
  settings.activeEdition === '2027' && settings.themeName.trim().toUpperCase() === 'BEYOND WHY';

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
  const formatted = new Intl.DateTimeFormat('en-US', {
    ...options,
    timeZone: settings.conferenceTimezone,
  }).format(new Date(settings.conferenceDate));
  return isPlanned2027Conference(settings) && !forceExact ? `Planned: ${formatted}` : formatted;
};
