import { AdminInputError, adminRecord, parseAdminBody } from '../shared/admin-input';
import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, verifyAdminRequest, getCorsHeaders } from '../shared/admin-security';
import { CONFERENCE_2027_DRAFT, CONFERENCE_2027_PILLARS, isRetiredThemeLabel, withPublished2027Content } from '../../src/content/conference2027';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);



const DEFAULTS = {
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
  doorsOpen: null as string | null,
  doorsClose: null as string | null,
  statusVolunteerApplications: 'CLOSED',
  statusSpeakerNominations: 'CLOSED',
  statusSponsorships: 'CLOSED',
  statusTicketSales: 'COMING_SOON',
  tedGlobalIdeaSearchVideoUrl: 'https://www.youtube-nocookie.com/embed/zj1gx0yrz8o',
  announcementEnabled: false,
  announcementText: '',
  announcementUrl: '',
  updatedAt: null,
  // TEDxAmman 2027 edition fields
  activeEdition: '2027' as '2025' | '2027',
  tedGlobalIdeaSearchLabel: null as string | null,
  pillarsJson: CONFERENCE_2027_PILLARS as unknown[] | null,
};

interface SiteSettingsRow {
  coming_soon_mode?: boolean;
  conference_date?: string;
  conference_timezone?: string;
  theme_name?: string;
  theme_tagline?: string;
  theme_details?: string;
  date_surprise_mode?: boolean;
  date_surprise_text?: string;
  venue_name?: string;
  venue_url?: string;
  contact_email?: string;
  livestream_enabled?: boolean;
  livestream_url?: string;
  social_instagram?: string;
  social_x?: string;
  social_linkedin?: string;
  social_facebook?: string;
  social_youtube?: string;
  social_whatsapp?: string;
  doors_open?: string;
  doors_close?: string;
  status_volunteer_applications?: string;
  status_speaker_nominations?: string;
  status_sponsorships?: string;
  status_ticket_sales?: string;
  ted_global_idea_search_video_url?: string;
  announcement_enabled?: boolean;
  announcement_text?: string;
  announcement_url?: string;
  updated_at?: string | null;
  // Phase 14: edition-aware fields
  active_edition?: string | null;
  ted_global_idea_search_label?: string | null;
  pillars_json?: unknown[] | null;
}

const toPublicSettings = (row?: SiteSettingsRow | null, includePrivateDate = false) => {
  const dateSurpriseMode = row?.date_surprise_mode !== undefined
    ? Boolean(row.date_surprise_mode)
    : DEFAULTS.dateSurpriseMode;

  return withPublished2027Content({
    comingSoonMode: Boolean(row?.coming_soon_mode),
    // A surprise date must not be recoverable from the public API. Authenticated
    // settings requests still receive the stored value so administrators can edit it.
    conferenceDate: includePrivateDate || !dateSurpriseMode
      ? (row?.conference_date || DEFAULTS.conferenceDate)
      : undefined,
    conferenceTimezone: row?.conference_timezone || DEFAULTS.conferenceTimezone,
    themeName: row?.theme_name || DEFAULTS.themeName,
    themeTagline: row?.theme_tagline || DEFAULTS.themeTagline,
    themeDetails: row?.theme_details || DEFAULTS.themeDetails,
    dateSurpriseMode,
    dateSurpriseText: row?.date_surprise_text || DEFAULTS.dateSurpriseText,
    venueName: row?.venue_name || DEFAULTS.venueName,
    venueUrl: row?.venue_url || DEFAULTS.venueUrl,
    contactEmail: row?.contact_email || DEFAULTS.contactEmail,
    livestreamEnabled: Boolean(row?.livestream_enabled),
    livestreamUrl: row?.livestream_url || DEFAULTS.livestreamUrl,
    socialInstagram: row?.social_instagram || DEFAULTS.socialInstagram,
    socialX: row?.social_x || DEFAULTS.socialX,
    socialLinkedin: row?.social_linkedin || DEFAULTS.socialLinkedin,
    socialFacebook: row?.social_facebook || DEFAULTS.socialFacebook,
    socialYoutube: row?.social_youtube || DEFAULTS.socialYoutube,
    socialWhatsapp: row?.social_whatsapp || DEFAULTS.socialWhatsapp,
    doorsOpen: row?.doors_open ?? DEFAULTS.doorsOpen,
    doorsClose: row?.doors_close ?? DEFAULTS.doorsClose,
    statusVolunteerApplications: row?.status_volunteer_applications || DEFAULTS.statusVolunteerApplications,
    statusSpeakerNominations: row?.status_speaker_nominations || DEFAULTS.statusSpeakerNominations,
    statusSponsorships: row?.status_sponsorships || DEFAULTS.statusSponsorships,
    statusTicketSales: row?.status_ticket_sales || DEFAULTS.statusTicketSales,
    tedGlobalIdeaSearchVideoUrl: row?.ted_global_idea_search_video_url || DEFAULTS.tedGlobalIdeaSearchVideoUrl,
    announcementEnabled: Boolean(row?.announcement_enabled),
    announcementText: row?.announcement_text || DEFAULTS.announcementText,
    announcementUrl: row?.announcement_url || DEFAULTS.announcementUrl,
    updatedAt: row?.updated_at || null,
    // Phase 14: edition-aware fields
    activeEdition: (['2025', '2027'].includes(row?.active_edition as string)
      ? row!.active_edition
      : DEFAULTS.activeEdition) as '2025' | '2027',
    tedGlobalIdeaSearchLabel: row?.ted_global_idea_search_label ?? null,
    pillarsJson: Array.isArray(row?.pillars_json) ? row!.pillars_json : null,
  });
};

const toPublicPageControl = (row: Record<string, unknown>) => ({
  id: row.id,
  pageKey: row.page_key,
  path: row.path,
  displayName: row.display_name,
  state: row.state,
  publicMessage: row.public_message || null,
  stateChangedAt: row.state_changed_at || null,
});

const cleanOptionalUrl = (value: unknown): string | null => {
  const raw = String(value || '').trim().slice(0, 1000);
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
};

const toYouTubeEmbedUrl = (value: unknown): string | null => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let videoId = '';
    if (host === 'youtu.be') videoId = url.pathname.slice(1).split('/')[0];
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      videoId = url.searchParams.get('v') || (url.pathname.startsWith('/embed/') ? url.pathname.split('/')[2] : '');
    }
    return /^[A-Za-z0-9_-]{6,20}$/.test(videoId)
      ? `https://www.youtube-nocookie.com/embed/${videoId}`
      : null;
  } catch {
    return null;
  }
};

export const handler: Handler = async (event) => {
  const dynamicHeaders = getCorsHeaders(event, 'GET, PUT, PATCH, OPTIONS');
  const HEADERS = dynamicHeaders;
  const PUBLIC_HEADERS = { ...dynamicHeaders,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Netlify-CDN-Cache-Control': 'no-store',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true }) };
  }

  if (event.httpMethod === 'GET') {
    let includePrivateDate = false;
    const authorization = event.headers.authorization || event.headers.Authorization;
    if (authorization) {
      try {
        await verifyAdminRequest(authorization, supabase, ['Super Admin', 'Content Manager'], { pages: ['/admin/site-settings'] });
        includePrivateDate = true;
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unable to authorize settings request';
        const statusCode = error instanceof AdminAuthorizationError ? error.statusCode : 401;
        return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
      }
    }

    const [{ data, error }, { data: pageRows, error: pageError }] = await Promise.all([
      supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('page_controls').select('id, page_key, path, display_name, state, public_message, state_changed_at').order('path'),
    ]);

    if (includePrivateDate && (error || pageError || !data)) {
      return { statusCode: 503, headers: PUBLIC_HEADERS, body: JSON.stringify({ error: 'Live website settings are unavailable. Retry before editing.' }) };
    }
    if (error) {
      console.error('Unable to read site settings:', error.message);
    }
    if (pageError) console.error('Unable to read page controls:', pageError.message);

    return {
      statusCode: 200,
      headers: PUBLIC_HEADERS,
      body: JSON.stringify({
        settings: toPublicSettings(!error && data ? data : null, includePrivateDate),
        pageControls: pageError ? [] : (pageRows || []).map(row => toPublicPageControl(row as Record<string, unknown>)),
        source: !error && !pageError && data ? 'database' : 'defaults',
      }),
    };
  }

  if (event.httpMethod === 'PATCH') {
    try {
      const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Content Manager'], { pages: ['/admin/site-settings'] });
      const body = adminRecord(parseAdminBody(event.body, event.isBase64Encoded));
      const keys = Object.keys(body);
      const patch: Record<string, unknown> = {};
      if (keys.length === 1 && keys[0] === 'comingSoonMode' && typeof body.comingSoonMode === 'boolean') {
        patch.coming_soon_mode = body.comingSoonMode;
      } else if (keys.length === 1 && keys[0] === 'statusSpeakerNominations' && ['OPEN', 'CLOSED'].includes(String(body.statusSpeakerNominations))) {
        patch.status_speaker_nominations = body.statusSpeakerNominations;
      } else {
        throw new AdminInputError('Choose one valid Coming Soon Mode or speaker nominations setting.');
      }
      // The setting and its audit entry commit together, including quick toggles.
      const { data, error } = await supabase.rpc('admin_patch_site_setting', {
        p_patch: patch, p_admin_id: admin.id,
      });
      if (error) throw new Error('Unable to save settings. Check the phase 27 migration and retry.');

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ settings: toPublicSettings(data, true) }) };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to change Coming Soon Mode';
      const statusCode = error instanceof AdminAuthorizationError || error instanceof AdminInputError ? error.statusCode : 500;
      console.error('Coming Soon Mode update failed:', message);
      return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
    }
  }

  if (event.httpMethod !== 'PUT') {
    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Content Manager'], { pages: ['/admin/site-settings'] });
    const body = adminRecord(parseAdminBody(event.body, event.isBase64Encoded)) as Record<string, any>;
    const conferenceDate = new Date(body.conferenceDate);

    if (Number.isNaN(conferenceDate.getTime())) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Enter a valid conference date.' }) };
    }

    const themeName = String(body.themeName || '').trim().slice(0, 160);
    const themeTagline = String(body.themeTagline || '').trim().slice(0, 240);
    const themeDetails = String(body.themeDetails || '').trim().slice(0, 4000);
    const contactEmail = String(body.contactEmail || DEFAULTS.contactEmail).trim().toLowerCase().slice(0, 160);
    const announcementText = String(body.announcementText || '').trim().slice(0, 240);
    const announcementUrl = cleanOptionalUrl(body.announcementUrl);
    const venueUrl = cleanOptionalUrl(body.venueUrl);
    const socialInstagram = cleanOptionalUrl(body.socialInstagram);
    const socialX = cleanOptionalUrl(body.socialX);
    const socialLinkedin = cleanOptionalUrl(body.socialLinkedin);
    const socialFacebook = cleanOptionalUrl(body.socialFacebook);
    const socialYoutube = cleanOptionalUrl(body.socialYoutube);
    const socialWhatsapp = cleanOptionalUrl(body.socialWhatsapp);
    const livestreamUrl = toYouTubeEmbedUrl(body.livestreamUrl);
    const globalIdeaVideoUrl = toYouTubeEmbedUrl(body.tedGlobalIdeaSearchVideoUrl);

    if (!themeName) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Enter the announced conference theme.' }) };
    }
    if (body.activeEdition !== '2025' && (isRetiredThemeLabel(themeName) || /theme (?:will be announced|to be announced|is being kept private)/i.test(themeDetails))) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Beyond Why has been announced for 2027. Use the published theme rather than a retired announcement placeholder.' }) };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Enter a valid primary support email.' }) };
    }
    if ([announcementUrl, venueUrl, socialInstagram, socialX, socialLinkedin, socialFacebook, socialYoutube, socialWhatsapp].some(value => value === null)) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Website and social links must be complete HTTPS URLs (internal announcement links may begin with /).' }) };
    }
    if (body.livestreamEnabled && !livestreamUrl) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Live Stream Mode requires a valid YouTube video or embed URL.' }) };
    }
    if (body.tedGlobalIdeaSearchVideoUrl && !globalIdeaVideoUrl) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Enter a valid YouTube URL for the TED Global Idea Search video.' }) };
    }
    if (body.announcementEnabled && !announcementText) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'The website announcement needs visible text before it can be enabled.' }) };
    }

    const { data: previous, error: previousError } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
    if (previousError) throw previousError;

    const baseRow = {
      id: 1,
      // Global Coming Soon Mode is changed only by the dedicated immediate PATCH
      // action so a stale settings form cannot accidentally expose or hide the site.
      coming_soon_mode: previous?.coming_soon_mode ?? false,
      conference_date: conferenceDate.toISOString(),
      conference_timezone: String(body.conferenceTimezone || 'Asia/Amman').slice(0, 80),
      theme_name: themeName,
      theme_tagline: themeTagline,
      theme_details: themeDetails,
      date_surprise_mode: body.dateSurpriseMode !== undefined ? Boolean(body.dateSurpriseMode) : (previous?.date_surprise_mode ?? DEFAULTS.dateSurpriseMode),
      date_surprise_text: String(body.dateSurpriseText || DEFAULTS.dateSurpriseText).slice(0, 240),
      venue_name: String(body.venueName || DEFAULTS.venueName).slice(0, 160),
      venue_url: venueUrl || '',
      contact_email: contactEmail,
      livestream_enabled: Boolean(body.livestreamEnabled),
      livestream_url: livestreamUrl || '',
      social_instagram: socialInstagram || '',
      social_x: socialX || '',
      social_linkedin: socialLinkedin || '',
      social_facebook: socialFacebook || '',
      social_youtube: socialYoutube || '',
      social_whatsapp: socialWhatsapp || '',
      doors_open: String(body.doorsOpen ?? previous?.doors_open ?? DEFAULTS.doorsOpen ?? '').trim().slice(0, 60),
      doors_close: String(body.doorsClose ?? previous?.doors_close ?? DEFAULTS.doorsClose ?? '').trim().slice(0, 60),
      status_volunteer_applications: ['OPEN', 'CLOSED'].includes(body.statusVolunteerApplications) ? body.statusVolunteerApplications : (previous?.status_volunteer_applications || 'CLOSED'),
      status_speaker_nominations: ['OPEN', 'CLOSED'].includes(body.statusSpeakerNominations) ? body.statusSpeakerNominations : 'CLOSED',
      status_sponsorships: ['OPEN', 'CLOSED'].includes(body.statusSponsorships) ? body.statusSponsorships : 'CLOSED',
      status_ticket_sales: ['COMING_SOON', 'OPEN', 'WAITLIST', 'SOLD_OUT'].includes(body.statusTicketSales) ? body.statusTicketSales : 'COMING_SOON',
      ted_global_idea_search_video_url: globalIdeaVideoUrl || '',
      announcement_enabled: Boolean(body.announcementEnabled),
      announcement_text: announcementText,
      announcement_url: announcementUrl || '',
      updated_at: new Date().toISOString(),
      updated_by_admin_id: admin.id,
      // Phase 14: edition-aware fields
      active_edition: ['2025', '2027'].includes(body.activeEdition) ? body.activeEdition : '2027',
      ted_global_idea_search_label: body.tedGlobalIdeaSearchLabel
        ? String(body.tedGlobalIdeaSearchLabel).trim().slice(0, 240) || null
        : null,
      pillars_json: Array.isArray(body.pillarsJson) && body.pillarsJson.length ? body.pillarsJson : (body.activeEdition === '2025' ? null : CONFERENCE_2027_PILLARS),
    };

    const { error: initiatedAuditError } = await supabase.from('audit_logs').insert({
      admin_id: admin.id,
      action: 'UPDATE_SITE_SETTINGS_INITIATED',
      entity_type: 'SITE_SETTINGS',
      entity_id: null,
      old_value_json: previous || null,
      new_value_json: baseRow,
      reason: 'Conference website settings update initiated from the admin panel',
      ip_address: event.headers['client-ip'] || event.headers['x-forwarded-for'] || 'unknown',
      user_agent: event.headers['user-agent'] || 'unknown',
    });
    if (initiatedAuditError) throw new Error('Required audit logging is unavailable; settings were not changed.');

    const res = await supabase.from('site_settings').upsert(baseRow).select('*').single();
    if (res.error) throw res.error;
    const data = res.data;

    const { error: auditError } = await supabase.from('audit_logs').insert({
      admin_id: admin.id,
      action: 'UPDATE_SITE_SETTINGS',
      entity_type: 'SITE_SETTINGS',
      entity_id: null,
      old_value_json: previous || null,
      new_value_json: baseRow,
      reason: 'Conference website settings updated from the admin panel',
      ip_address: event.headers['client-ip'] || event.headers['x-forwarded-for'] || 'unknown',
      user_agent: event.headers['user-agent'] || 'unknown',
    });

    if (auditError) {
      console.error('Site settings audit logging failed:', auditError.message);
      return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Settings changed, but the required audit entry failed. Do not repeat the update until an administrator reviews the audit service.' }) };
    }

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({ settings: toPublicSettings(data, true) }),
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to update site settings';
    const statusCode = error instanceof AdminAuthorizationError || error instanceof AdminInputError ? error.statusCode : 500;
    console.error('Site settings update failed:', message);
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
