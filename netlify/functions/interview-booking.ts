import { parsePublicBody, publicEmail, PublicRequestError } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { verifyInvitationAccess } from '../shared/invitation-security';
import { EMAIL_CONFIG, sendSecureEmail } from '../shared/email-utils';
import { createGoogleCalendarMeeting, cancelGoogleCalendarMeeting } from '../shared/google-calendar';
import { getCorsHeaders } from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://TEDxAmman.org';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
void ALLOWED_ORIGIN;

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v) && v.length <= 320;
// eslint-disable-next-line no-control-regex -- reject calendar/header control-byte injection
const isName = (v: string) => v.trim().length >= 1 && v.trim().length <= 100 && !/[\r\n\x00-\x1f]/.test(v);
const isPhone = (v: string) => /^\+?[\d\s\-().]{6,30}$/.test(v.trim());

// ─── iCalendar (RFC 5545) Generator ─────────────────────────────────────────
function foldIcsLine(line: string): string {
  let output = '', octets = 0;
  for (const character of line) {
    const width = Buffer.byteLength(character, 'utf8');
    if (octets + width > 75) { output += '\r\n '; octets = 1; }
    output += character;
    octets += width;
  }
  return output;
}

export function buildIcs(params: {
  uid: string;
  summary: string;
  description: string;
  location: string;
  startUtc: Date;
  endUtc: Date;
  organizerEmail: string;
  organizerName: string;
  attendeeEmail: string;
  attendeeName: string;
  meetLink: string;
}): string {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const now = fmt(new Date());
  const start = fmt(params.startUtc);
  const end = fmt(params.endUtc);
  const text = (v: string) => v.replace(/\\/g, '\\\\').replace(/\r?\n|\r/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
  const parameter = (v: string) => v.replace(/[\r\n"]/g, '');
  const safeDescription = text(params.description);
  const safeSummary = text(params.summary);
  const safeLocation = text(params.location);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TEDxAmman//Interview Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${params.uid}`,
    `DTSTAMP:${now}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${safeSummary}`,
    `DESCRIPTION:${safeDescription}`,
    `LOCATION:${safeLocation}`,
    `URL:${params.meetLink}`,
    `X-GOOGLE-CONFERENCE:${params.meetLink}`,
    `ORGANIZER;CN="${parameter(params.organizerName)}":mailto:${params.organizerEmail}`,
    `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;CN="${parameter(params.attendeeName)}":mailto:${params.attendeeEmail}`,
    `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;CN="Ahmad Al-Nazer":mailto:a.alnazer@tedxamman.org`,
    `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;CN="Tariq Sarayji":mailto:t.sarayji@tedxamman.org`,
    'STATUS:CONFIRMED',
    'TRANSP:OPAQUE',
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:TEDxAmman Interview in 30 minutes',
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    'DESCRIPTION:TEDxAmman Interview in 10 minutes',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

// ─── Branded confirmation email ───────────────────────────────────────────────
function buildCandidateEmail(params: {
  firstName: string;
  email: string;
  slotDateLabel: string;
  slotTimeLabel: string;
  durationMinutes: number;
  meetLink: string;
  calendarInvitationCreated: boolean;
}): string {
  const safeName = escapeHtml(params.firstName);
  const safeDate = escapeHtml(params.slotDateLabel);
  const safeTime = escapeHtml(params.slotTimeLabel);
  const safeDuration = escapeHtml(String(params.durationMinutes));
  const safeMeet = escapeHtml(params.meetLink || 'mailto:contact@tedxamman.org');
  const safeEmail = escapeHtml(params.email);

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;color:#d8d8d8;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Your TEDxAmman interview time is confirmed.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#111111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
        <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
          <span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#ffffff;">Amman</span>
          <span style="display:inline-block;margin-left:10px;padding:8px 11px;border:1px solid #4b1a17;border-radius:999px;color:#e62b1e;font-size:9px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;">Interview confirmed</span>
        </td></tr>
        <tr><td style="padding:40px 38px 36px;">
          <div style="display:inline-block;margin-bottom:20px;padding:7px 13px;background:#0d2010;border:1px solid #245b35;border-radius:999px;color:#67d58b;font-size:10px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;">&#10003; Interview Scheduled</div>
          <p style="margin:0 0 10px;color:#9a9a9a;font-size:15px;">Dear ${safeName},</p>
          <h1 style="margin:0 0 18px;color:#ffffff;font-size:28px;line-height:1.22;letter-spacing:-0.6px;">Your interview with TEDxAmman is confirmed.</h1>
          <p style="margin:0 0 28px;color:#b4b4b4;font-size:15px;line-height:1.85;">We look forward to speaking with you. Please find your interview details and Google Meet link below. ${params.calendarInvitationCreated ? 'Your official calendar invitation is sent separately by communication@tedxamman.org. Please use that invitation only.' : 'Your booking is saved. The organizing team still needs to confirm the calendar invitation; please contact communication@tedxamman.org if you need help.'}</p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;margin-bottom:28px;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Interview details</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Date</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safeDate}</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Time</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safeTime} (Amman Time)</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Duration</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safeDuration} minutes</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;">Format</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:13px;font-weight:800;">Video call · Google Meet</td></tr>
          </table>

          <div style="margin-bottom:28px;padding:20px 24px;background:#0d1a14;border:1px solid #1e4530;border-radius:12px;">
            <p style="margin:0 0 10px;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.6px;text-transform:uppercase;">Google Meet Link</p>
            <a href="${safeMeet}" style="display:block;color:#67d58b;font-size:15px;font-weight:700;word-break:break-all;text-decoration:none;">${safeMeet}</a>
            <p style="margin:12px 0 0;color:#5a7a65;font-size:11px;line-height:1.6;">Click the link above at the time of your interview, or use it directly in Google Meet. No downloads required.</p>
          </div>

          <div style="text-align:center;margin-bottom:28px;">
            <a href="${safeMeet}" style="display:inline-block;padding:16px 34px;background:#e62b1e;color:#ffffff;text-decoration:none;border-radius:9px;font-size:14px;font-weight:900;letter-spacing:.2px;">${params.meetLink ? 'Join Google Meet' : 'Contact the organizing team for your meeting link'}</a>
          </div>

          <div style="padding:20px 24px;background:#0b0b0b;border:1px solid #262626;border-left:4px solid #e62b1e;border-radius:12px;">
            <p style="margin:0 0 12px;color:#ffffff;font-size:14px;font-weight:800;">Before your interview</p>
            <p style="margin:0 0 7px;color:#a8a8a8;font-size:13px;line-height:1.65;">&#8226; Open the Google Meet link a few minutes before the scheduled time.</p>
            <p style="margin:0 0 7px;color:#a8a8a8;font-size:13px;line-height:1.65;">&#8226; Ensure your camera and microphone are working.</p>
            <p style="margin:0 0 7px;color:#a8a8a8;font-size:13px;line-height:1.65;">&#8226; Add this event to your calendar using the attached .ics file.</p>
            <p style="margin:0;color:#a8a8a8;font-size:13px;line-height:1.65;">&#8226; If you experience any issues, email us at <a href="mailto:a.alnazer@tedxamman.org" style="color:#e62b1e;text-decoration:none;">a.alnazer@tedxamman.org</a></p>
          </div>

          <p style="margin:28px 0 0;color:#5f5f5f;font-size:11px;line-height:1.75;text-align:center;">This confirmation is assigned to <strong style="color:#9a9a9a;">${safeEmail}</strong>. Please keep this email for your records.</p>
        </td></tr>
        <tr><td style="padding:25px 34px;background:#090909;border-top:1px solid #242424;text-align:center;">
          <span style="font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#ffffff;">Amman</span>
          <p style="margin:12px 0 5px;color:#b8b8b8;font-size:12px;font-weight:700;">TEDxAmman Management Team</p>
          <p style="margin:0;color:#626262;font-size:10px;line-height:1.7;">TEDxAmman is independently organized under license from TED.</p>
        </td></tr>
        <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildOrganizerEmail(params: {
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  slotDateLabel: string;
  slotTimeLabel: string;
  durationMinutes: number;
  meetLink: string;
  notes?: string;
  calendarInvitationCreated: boolean;
}): string {
  const safeName = escapeHtml(params.candidateName);
  const safeCandidateEmail = escapeHtml(params.candidateEmail);
  const safePhone = escapeHtml(params.candidatePhone || 'Not provided');
  const safeDate = escapeHtml(params.slotDateLabel);
  const safeTime = escapeHtml(params.slotTimeLabel);
  const safeDuration = escapeHtml(String(params.durationMinutes));
  const safeMeet = escapeHtml(params.meetLink || 'mailto:contact@tedxamman.org');
  const safeNotes = params.notes ? escapeHtml(params.notes) : '<em style="color:#555">None</em>';

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;color:#d8d8d8;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#111111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
        <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
          <span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#ffffff;">Amman</span>
          <span style="display:inline-block;margin-left:10px;padding:8px 11px;border:1px solid #2a3060;border-radius:999px;color:#7fa0ff;font-size:9px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;">Interview booked</span>
        </td></tr>
        <tr><td style="padding:40px 38px 36px;">
          <h1 style="margin:0 0 8px;color:#ffffff;font-size:22px;font-weight:900;">New Interview Booking</h1>
          <p style="margin:0 0 28px;color:#888;font-size:14px;line-height:1.7;">A candidate has confirmed their interview slot. ${params.calendarInvitationCreated ? 'The official invitation is managed by communication@tedxamman.org. This email does not create an additional calendar event.' : 'Calendar confirmation needs review. The booking remains saved; check the communication@tedxamman.org calendar before retrying any invitation.'}</p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;margin-bottom:22px;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Candidate</td></tr>
            <tr><td style="padding:13px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Name</td><td align="right" style="padding:13px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safeName}</td></tr>
            <tr><td style="padding:13px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Email</td><td align="right" style="padding:13px 20px;color:#7fa0ff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;"><a href="mailto:${safeCandidateEmail}" style="color:#7fa0ff;text-decoration:none;">${safeCandidateEmail}</a></td></tr>
            <tr><td style="padding:13px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Phone</td><td align="right" style="padding:13px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safePhone}</td></tr>
            <tr><td style="padding:13px 20px;color:#777777;font-size:12px;" valign="top">Notes</td><td align="right" style="padding:13px 20px;color:#aaa;font-size:13px;border-bottom:0;">${safeNotes}</td></tr>
          </table>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;margin-bottom:22px;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Scheduled slot</td></tr>
            <tr><td style="padding:13px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Date</td><td align="right" style="padding:13px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safeDate}</td></tr>
            <tr><td style="padding:13px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Time</td><td align="right" style="padding:13px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safeTime} (Amman Time)</td></tr>
            <tr><td style="padding:13px 20px;color:#777777;font-size:12px;">Duration</td><td align="right" style="padding:13px 20px;color:#ffffff;font-size:13px;font-weight:800;">${safeDuration} minutes</td></tr>
          </table>

          <div style="margin-bottom:22px;padding:18px 24px;background:#0d1a14;border:1px solid #1e4530;border-radius:12px;">
            <p style="margin:0 0 8px;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.6px;text-transform:uppercase;">Google Meet Link</p>
            <a href="${safeMeet}" style="display:block;color:#67d58b;font-size:14px;font-weight:700;word-break:break-all;text-decoration:none;">${safeMeet}</a>
          </div>

          <div style="text-align:center;">
            <a href="${safeMeet}" style="display:inline-block;padding:14px 32px;background:#e62b1e;color:#ffffff;text-decoration:none;border-radius:9px;font-size:14px;font-weight:900;letter-spacing:.2px;">${params.meetLink ? 'Join Google Meet' : 'Contact the organizing team for your meeting link'}</a>
          </div>
        </td></tr>
        <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Handler ─────────────────────────────────────────────────────────────────
export const handler: Handler = async (event) => {
  const HEADERS = getCorsHeaders(event, 'POST, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const body = parsePublicBody(event);

    // 1. Validate the invitation access token
    let claims;
    try {
      claims = verifyInvitationAccess(body.invitationAccessToken, 'interview');
    } catch {
      return { statusCode: 401, headers: HEADERS, body: JSON.stringify({ error: 'Your invitation access has expired or is invalid. Please start over.' }) };
    }

    // 2. Validate candidate form fields
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const email = publicEmail(body.email);
    const phone = String(body.phone || '').trim();
    const notes = String(body.notes || '').trim().slice(0, 500) || null;
    const slotId = String(body.slotId || '');

    if (!isName(firstName)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'A valid first name is required.' }) };
    if (!isName(lastName)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'A valid last name is required.' }) };
    if (!isEmail(email)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'A valid email address is required.' }) };
    if (!isPhone(phone)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'A valid phone number is required.' }) };
    if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Please select an interview slot.' }) };

    const fullName = `${firstName} ${lastName}`.trim();

    // ── Validate slot exists and hasn't passed ───────────────────────────────
    const { data: candidateSlot, error: slotFetchErr } = await supabase
      .from('interview_slots')
      .select('id, datetime, status')
      .eq('id', slotId)
      .maybeSingle();
    if (slotFetchErr || !candidateSlot) {
      return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'The selected interview slot no longer exists.' }) };
    }
    if (candidateSlot.status !== 'available') {
      return { statusCode: 409, headers: HEADERS, body: JSON.stringify({ error: 'This slot has already been booked or is no longer available. Please choose a different time.' }) };
    }
    if (new Date(candidateSlot.datetime) <= new Date()) {
      return { statusCode: 410, headers: HEADERS, body: JSON.stringify({ error: 'This interview slot has already passed. Please select an upcoming slot.' }) };
    }

    // ── Check for existing active booking for same email across all rounds ───
    const { data: existingBooking } = await supabase
      .from('interview_slots')
      .select('id, datetime')
      .eq('status', 'booked')
      .gt('datetime', new Date().toISOString())
      .ilike('booked_by_email', email)
      .maybeSingle();
    if (existingBooking) {
      const existingDate = new Date(existingBooking.datetime).toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman',
      });
      return {
        statusCode: 409, headers: HEADERS,
        body: JSON.stringify({ error: `You already have a confirmed interview booked for ${existingDate}. Please contact us if you need to reschedule.` }),
      };
    }

    const { data: reservation, error: reservationError } = await supabase.rpc('book_interview_slot', {
      p_access_jti: claims.accessJti, p_token_id: claims.sub, p_slot_id: slotId,
      p_name: fullName, p_email: email, p_phone: phone, p_notes: notes,
    });
    if (reservationError) throw reservationError;
    if (!reservation?.slot) return {
      statusCode: 409, headers: HEADERS,
      body: JSON.stringify({ error: 'The slot or invitation is no longer available. Please choose another slot or verify your invitation again.' }),
    };
    const slot = reservation.slot;
    const bookedSlot = slot;

    // 6. Compute display labels
    const slotDateLabel = new Date(slot.datetime).toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Amman',
    });
    const slotTimeLabel = new Date(slot.datetime).toLocaleTimeString('en-US', {
      hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman',
    });

    if (reservation.replayed) return {
      statusCode: 200, headers: HEADERS,
      body: JSON.stringify({ success: true, slotDateLabel, slotTimeLabel,
        durationMinutes: slot.duration_minutes, meetLink: slot.meet_link, alreadyBooked: true }),
    };

    // 7. Google Calendar API Integration (generates dynamic Google Meet link on calendar)
    const startUtc = new Date(slot.datetime);
    const endUtc = new Date(startUtc.getTime() + slot.duration_minutes * 60 * 1000);
    let effectiveMeetLink = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(slot.meet_link || '') ? slot.meet_link : '';
    let calendarInvitationCreated = false;

    try {
      const gcal = await createGoogleCalendarMeeting({
        summary: `TEDxAmman Interview — ${fullName}`,
        description: `TEDxAmman Interview\n\nCandidate: ${fullName}\nEmail: ${email}\nPhone: ${phone || 'N/A'}\n${notes ? `Notes: ${notes}\n` : ''}Date: ${slotDateLabel}\nTime: ${slotTimeLabel} (Amman Time)\nDuration: ${slot.duration_minutes} min`,
        startIso: startUtc.toISOString(),
        endIso: endUtc.toISOString(),
        eventId: bookedSlot.id.replace(/-/g, ''),
        candidateName: fullName,
        candidateEmail: email,
      });

      if (gcal.success && gcal.eventId) {
        effectiveMeetLink = gcal.meetLink || effectiveMeetLink;
        const { data: updated, error: updateError } = await supabase
          .from('interview_slots')
          .update({ meet_link: effectiveMeetLink, google_event_id: gcal.eventId })
          .eq('id', bookedSlot.id).eq('status', 'booked').select('id').maybeSingle();
        if (updateError) throw updateError;
        if (!updated) {
          const cancelled = await cancelGoogleCalendarMeeting(gcal.eventId);
          if (!cancelled) console.error('Calendar reconciliation needed for cancelled slot:', bookedSlot.id);
          return { statusCode: 409, headers: HEADERS, body: JSON.stringify({ error: 'The organizing team cancelled this slot while your booking was being confirmed. Please contact them for a new time.' }) };
        }
        calendarInvitationCreated = true;
      }
    } catch (gcalErr) {
      console.warn('Google Calendar dynamic event creation skipped:', gcalErr);
    }

    // Google Calendar owns the single invitation. A second METHOD:REQUEST
    // attachment would create another event with a different UID/organizer.
    // Confirmation emails are informational, including on ambiguous API failure.
    // 9. Send confirmation email to candidate
    const candidateHtml = buildCandidateEmail({
      firstName,
      email,
      slotDateLabel,
      slotTimeLabel,
      durationMinutes: slot.duration_minutes,
      meetLink: effectiveMeetLink,
      calendarInvitationCreated,
    });

    const candidateEmail = await sendSecureEmail({
      to: email,
      subject: `TEDxAmman Interview Confirmed — ${slotDateLabel} at ${slotTimeLabel}`,
      html: candidateHtml,
      emailType: 'INTERVIEW_BOOKING_CONFIRMED',
    });

    // 10. Notify organizers without issuing a second calendar invitation.
    const organizerHtml = buildOrganizerEmail({
      candidateName: fullName,
      candidateEmail: email,
      candidatePhone: phone,
      slotDateLabel,
      slotTimeLabel,
      durationMinutes: slot.duration_minutes,
      meetLink: effectiveMeetLink,
      notes: notes || undefined,
      calendarInvitationCreated,
    });

    const organizerEmail = await sendSecureEmail({
      to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
      subject: `New Interview Booked: ${fullName} — ${slotDateLabel} at ${slotTimeLabel}`,
      html: organizerHtml,
      emailType: 'INTERVIEW_BOOKING_ORGANIZER_NOTIFY',
      skipBcc: false,
    });

    // ── Alert admin team if this was the last available slot ────────────────
    try {
      const { count } = await supabase
        .from('interview_slots')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'available')
        .gt('datetime', new Date().toISOString());
      if (count === 0) {
        await sendSecureEmail({
          to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
          subject: `⚠️ TEDxAmman: All Interview Slots Are Now Full`,
          html: `<!doctype html><html lang="en"><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#050505;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
<tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
  <span style="font-size:28px;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-size:28px;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
  <div style="margin-top:6px;color:#606060;font-size:9px;letter-spacing:2px;text-transform:uppercase;">Interview Management Alert</div>
</td></tr>
<tr><td style="padding:28px 38px;">
  <div style="background:rgba(255,165,0,0.08);border:1px solid rgba(255,165,0,0.3);border-radius:12px;padding:20px 24px;margin-bottom:20px;">
    <div style="color:#ffaa00;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;margin-bottom:10px;">&#9888;&#65039; All Slots Full</div>
    <h1 style="margin:0 0 12px;color:#fff;font-size:22px;font-weight:900;">All Interview Slots Are Now Booked</h1>
    <p style="margin:0;color:#b0b0b0;font-size:14px;line-height:1.8;">The last available interview slot was just booked by <strong style="color:#fff;">${fullName}</strong> (${email}).<br>There are no more available slots. Consider adding new time windows if needed.</p>
  </div>
  <a href="https://tedxamman.org/admin/interview-slots" style="display:inline-block;padding:14px 36px;background:linear-gradient(135deg,#e62b1e,#c41f14);color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:900;">Manage Interview Slots &rarr;</a>
</td></tr>
<tr><td style="padding:20px 34px;background:#090909;border-top:1px solid #242424;text-align:center;">
  <span style="font-size:18px;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-size:18px;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
  <p style="margin:8px 0 0;color:#505050;font-size:10px;">TEDxAmman Management System &mdash; Automated Alert</p>
</td></tr>
<tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
</table></td></tr></table></body></html>`,
          emailType: 'ADMIN_ALERT_SLOTS_FULL',
          skipBcc: true,
        });
      }
    } catch (alertErr) {
      console.warn('Could not send last-slot alert:', alertErr);
    }

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        success: true,
        slotDateLabel,
        slotTimeLabel,
        durationMinutes: slot.duration_minutes,
        meetLink: effectiveMeetLink,
        candidateEmailSent: candidateEmail.success,
        organizerEmailSent: organizerEmail.success,
      }),
    };
  } catch (error) {
    if (error instanceof PublicRequestError) return { statusCode: error.statusCode, headers: HEADERS, body: JSON.stringify({ error: error.message }) };
    console.error('Interview booking failed:', error instanceof Error ? error.message : 'unknown error');
    return {
      statusCode: 500,
      headers: HEADERS,
      body: JSON.stringify({ error: 'Unable to process your booking. Please try again or contact us directly.' }),
    };
  }
};
