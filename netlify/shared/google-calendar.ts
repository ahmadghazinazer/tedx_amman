import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

export const INTERVIEW_CALENDAR_ID = 'communication@tedxamman.org';

export interface GoogleCalendarEventParams {
  eventId?: string;
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  candidateName: string;
  candidateEmail: string;
  organizerEmails?: string[];
  calendarId?: string;
}

export interface GoogleCalendarEventResult {
  success: boolean;
  eventId?: string;
  meetLink?: string;
  calendarEventLink?: string;
  error?: string;
}

/**
 * Retrieves a valid Google OAuth access token using either:
 * 1. OAuth2 Refresh Token (GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET + GOOGLE_REFRESH_TOKEN)
 * 2. Service Account with Domain-Wide Delegation (GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)
 */
let cachedToken: { value: string; expiresAt: number } | null = null;
export function invalidateGoogleAccessToken(){cachedToken=null;}
function rememberToken(value: string, expiresIn: unknown): string {
  const seconds = Number(expiresIn);
  cachedToken = { value, expiresAt: Date.now() + (Number.isFinite(seconds) ? Math.max(0, seconds - 60) : 0) * 1000 };
  return value;
}
export async function getGoogleAccessToken(): Promise<string | null> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  // Approach 1: OAuth2 Refresh Token
  if (clientId && clientSecret && refreshToken) {
    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        signal: AbortSignal.timeout(5_000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      const tokenData = await tokenRes.json().catch(() => ({}));
      if (tokenRes.ok && tokenData.access_token) {
        return rememberToken(tokenData.access_token, tokenData.expires_in);
      }
      console.error('Google OAuth refresh failed:', tokenRes.status);
    } catch {
      console.error('Google OAuth refresh unavailable.');
    }
  }

  // Approach 2: Service Account (with optional Domain-Wide Delegation)
  const saEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let saPrivateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const delegatedSubject = process.env.GOOGLE_CALENDAR_DELEGATED_USER || 'a.alnazer@tedxamman.org';

  if (saEmail && saPrivateKey) {
    try {
      // Fix escaped newlines if stored in env var (e.g. \n -> actual newline)
      if (saPrivateKey.includes('\\n')) {
        saPrivateKey = saPrivateKey.replace(/\\n/g, '\n');
      }

      const now = Math.floor(Date.now() / 1000);
      const claims: Record<string, unknown> = {
        iss: saEmail,
        scope: 'https://www.googleapis.com/auth/calendar.events',
        aud: 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now,
      };

      // If Domain-Wide Delegation is used, impersonate the admin user
      if (delegatedSubject) {
        claims.sub = delegatedSubject;
      }

      const assertion = jwt.sign(claims, saPrivateKey, { algorithm: 'RS256' });

      const saRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        signal: AbortSignal.timeout(5_000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion,
        }),
      });

      const saData = await saRes.json().catch(() => ({}));
      if (saRes.ok && saData.access_token) {
        return rememberToken(saData.access_token, saData.expires_in);
      }
      console.error('Google Service Account token failed:', saRes.status);
    } catch {
      console.error('Google Service Account token unavailable.');
    }
  }

  return null;
}

/**
 * Creates a Google Calendar event with an auto-generated Google Meet conference room.
 */
export async function createGoogleCalendarMeeting(
  params: GoogleCalendarEventParams
): Promise<GoogleCalendarEventResult> {
  if (params.calendarId && params.calendarId !== INTERVIEW_CALENDAR_ID) {
    return { success: false, error: 'Interviews must use the communication calendar.' };
  }
  const token = await getGoogleAccessToken();
  if (!token) {
    return {
      success: false,
      error: 'Google Calendar API credentials not configured (GOOGLE_REFRESH_TOKEN or Service Account missing).',
    };
  }

  // A credential's primary calendar can belong to a director. Interview
  // ownership must remain with the shared communication account instead.
  const calendarId = encodeURIComponent(INTERVIEW_CALENDAR_ID);
  const url = `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?conferenceDataVersion=1&sendUpdates=all`;

  const defaultOrganizers = (process.env.INTERVIEW_CALENDAR_ORGANIZERS || 'a.alnazer@tedxamman.org')
    .split(',')
    .map(email => email.trim())
    .filter(Boolean);

  const attendees = [
    { email: params.candidateEmail, displayName: params.candidateName },
    ...(params.organizerEmails || defaultOrganizers).map(email => ({
      email,
      responseStatus: 'needsAction',
    })),
  ];

  const body = {
    ...(params.eventId ? { id: params.eventId } : {}),
    summary: params.summary,
    description: params.description,
    start: { dateTime: params.startIso },
    end: { dateTime: params.endIso },
    attendees,
    conferenceData: {
      createRequest: {
        requestId: params.eventId || crypto.randomUUID(),
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 30 },
        { method: 'popup', minutes: 10 },
        { method: 'email', minutes: 60 },
      ],
    },
  };

  try {
    let res = await fetch(url, {
      method: 'POST',
        signal: AbortSignal.timeout(5_000),
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (res.status === 401) cachedToken = null;
    // A caller-supplied ID allows recovery after an ambiguous insert response.
    if (res.status === 409 && params.eventId) {
      res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(params.eventId)}`, {
        headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5_000),
      });
    }
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error('Google Calendar event creation failed:', res.status);
      return {
        success: false,
        error: data.error?.message || `Google API error (${res.status})`,
      };
    }

    // An ID conflict is recoverable only for this exact interview, never by
    // inserting another random event or reusing a cancelled/unrelated event.
    if (data.status === 'cancelled' || data.organizer?.email?.toLowerCase() !== INTERVIEW_CALENDAR_ID
      || (Boolean(params.eventId) && data.id !== params.eventId)
      || Date.parse(data.start?.dateTime || '') !== Date.parse(params.startIso)
      || Date.parse(data.end?.dateTime || '') !== Date.parse(params.endIso)
      || !data.attendees?.some((attendee: { email?: string }) => attendee.email?.toLowerCase() === params.candidateEmail.toLowerCase())) {
      return { success: false, error: 'Calendar event identity needs review; no additional invitation was created.' };
    }

    // Extract Google Meet link
    let meetLink = data.hangoutLink;
    if (!meetLink && data.conferenceData?.entryPoints) {
      const videoEntry = data.conferenceData.entryPoints.find(
        (ep: { entryPointType: string; uri: string }) => ep.entryPointType === 'video'
      );
      if (videoEntry) meetLink = videoEntry.uri;
    }

    return {
      success: true,
      eventId: data.id,
      meetLink: meetLink || undefined,
      calendarEventLink: data.htmlLink,
    };
  } catch (err) {
    console.error('Network error creating Google Calendar event:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown network error',
    };
  }
}

export async function cancelGoogleCalendarMeeting(eventId: string, calendarId = INTERVIEW_CALENDAR_ID): Promise<boolean> {
  const token = await getGoogleAccessToken();
  if (!token) return false;
  try {
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=all`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5_000),
    });
    if (response.status === 401) cachedToken = null;
    return response.ok || response.status === 404 || response.status === 410;
  } catch { return false; }
}
