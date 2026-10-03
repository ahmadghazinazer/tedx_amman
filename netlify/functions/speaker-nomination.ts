import type { Handler, HandlerEvent } from '@netlify/functions';
import { createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { getCorsHeaders } from '../shared/admin-security';
import { sendSecureEmail } from '../shared/email-utils';
import { enforcePublicRateLimit, PublicRequestError, publicEmail, publicText, trustedClientIp } from '../shared/public-request';
import { renderSpeakerNominationConfirmation } from '../shared/speaker-nomination-email';

const db = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
);

const allowedCategories = new Set([
  'Adventure/Exploration', 'Food/Agriculture', 'Science/Medicine', 'Architecture', 'Law/Human Rights',
  'Social Sciences', 'Art/Design/Literature', 'Media/Entertainment', 'Sports', 'Business/Economics',
  'Music', 'Technology', 'Education', 'Religion/Spirituality', 'Other', 'Environment',
]);

const optionalText = (value: unknown, label: string, max: number) => publicText(value, label, max, false);
const bool = (value: unknown) => value === true || value === 'true' || value === 'on' || value === 'yes';
const json = (statusCode: number, headers: Record<string, string>, body: unknown) => ({ statusCode, headers, body: JSON.stringify(body) });

function parseBody(event: HandlerEvent): Record<string, unknown> {
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '';
  if (Buffer.byteLength(raw) > 64 * 1024) throw new PublicRequestError('The nomination is too large.', 413);
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value as Record<string, unknown>;
  } catch {
    throw new PublicRequestError('A valid nomination is required.');
  }
}

function cleanCategories(value: unknown): string[] {
  const values = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const categories = [...new Set(values.map(item => String(item).trim()).filter(item => allowedCategories.has(item)))];
  if (!categories.length || categories.length > 3) throw new PublicRequestError('Select between one and three valid categories.');
  return categories;
}

const makeReference = () => `NOM-2027-${randomBytes(4).toString('hex').toUpperCase()}`;

export const handler: Handler = async event => {
  const headers = { ...getCorsHeaders(event, 'POST, OPTIONS'), 'Cache-Control': 'no-store' };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return json(405, headers, { error: 'Method not allowed.' });

  try {
    const body = parseBody(event);
    if (optionalText(body.botField, 'Website', 200)) return json(200, headers, { message: 'Nomination received.' });

    const nominatorFirstName = publicText(body.nominatorFirstName, 'Nominator first name', 100);
    const nominatorLastName = publicText(body.nominatorLastName, 'Nominator last name', 100);
    const nominatorEmail = publicEmail(body.nominatorEmail);
    const nominatorPhone = publicText(body.nominatorPhone, 'Nominator phone', 40);
    const nomineeFirstName = publicText(body.nomineeFirstName, 'Nominee first name', 100);
    const nomineeLastName = publicText(body.nomineeLastName, 'Nominee last name', 100);
    const nomineeEmail = publicEmail(body.nomineeEmail);
    const nomineePhone = publicText(body.nomineePhone, 'Nominee phone', 40);
    const nomineeCity = publicText(body.nomineeCity, 'Nominee city', 120);
    const nomineeCountry = publicText(body.nomineeCountry, 'Nominee country', 120);
    const nomineeBio = publicText(body.nomineeBio, 'Nominee biography', 10_000);
    const uniqueIdea = publicText(body.uniqueIdea, 'Unique idea', 10_000);
    const keyTakeaway = publicText(body.keyTakeaway, 'Key takeaway', 2_000);
    const categories = cleanCategories(body.categories);
    const isSelfNomination = bool(body.isSelfNomination);
    const consent = bool(body.consent);
    if (!consent) throw new PublicRequestError('Consent is required before submitting a nomination.');

    const { data: settings, error: settingsError } = await db
      .from('site_settings')
      .select('status_speaker_nominations')
      .eq('id', 1)
      .maybeSingle();
    if (settingsError) {
      console.error('Speaker nomination availability check failed', { code: settingsError.code });
      throw new Error('Unable to verify speaker nomination availability');
    }
    if (settings?.status_speaker_nominations !== 'OPEN') {
      throw new PublicRequestError('Speaker nominations are currently closed.', 403);
    }

    await enforcePublicRateLimit(db, event, 'speaker-nomination', nominatorEmail);

    const fingerprint = createHash('sha256').update(JSON.stringify({
      nominatorEmail,
      nomineeEmail,
      uniqueIdea: uniqueIdea.toLowerCase().replace(/\s+/g, ' '),
      editionYear: 2027,
    })).digest('hex');

    const record = {
      reference: makeReference(),
      edition_year: 2027,
      nominator_first_name: nominatorFirstName,
      nominator_last_name: nominatorLastName,
      nominator_email: nominatorEmail,
      nominator_phone: nominatorPhone,
      is_self_nomination: isSelfNomination,
      nominee_first_name: nomineeFirstName,
      nominee_last_name: nomineeLastName,
      nominee_email: nomineeEmail,
      nominee_phone: nomineePhone,
      nominee_city: nomineeCity,
      nominee_country: nomineeCountry,
      gender: optionalText(body.gender, 'Gender', 50) || null,
      nominee_bio: nomineeBio,
      unique_idea: uniqueIdea,
      key_takeaway: keyTakeaway,
      categories,
      previous_speaking: optionalText(body.previousSpeaking, 'Previous speaking', 8_000) || null,
      video_links: optionalText(body.videoLinks, 'Video links', 8_000) || null,
      article_links: optionalText(body.articleLinks, 'Article links', 8_000) || null,
      cv_link: optionalText(body.cvLink, 'CV link', 2_000) || null,
      personal_connection: optionalText(body.personalConnection, 'Personal connection', 2_000) || null,
      consent,
      status: 'new',
      source: 'website',
      source_fingerprint: fingerprint,
      client_ip: trustedClientIp(event),
      user_agent: optionalText(event.headers['user-agent'], 'User agent', 1_000) || null,
      referrer: optionalText(event.headers.referer || event.headers.referrer, 'Referrer', 1_000) || null,
    };

    const { data, error } = await db.from('speaker_nominations').insert(record).select('id,reference,confirmation_delivery_status').single();
    if (error) {
      if (error.code === '23505') {
        const existing = await db.from('speaker_nominations').select('reference,confirmation_delivery_status').eq('source_fingerprint', fingerprint).maybeSingle();
        if (existing.data) return json(200, headers, { message: 'This nomination was already received.', duplicate: true, ...existing.data });
      }
      console.error('Speaker nomination persistence failed', { code: error.code, message: error.message });
      throw new Error('Unable to save speaker nomination');
    }

    const delivery = await sendSecureEmail({
      to: nominatorEmail,
      subject: `TEDxAmman Speaker Nomination Received — ${data.reference}`,
      html: renderSpeakerNominationConfirmation({
        nominatorName: `${nominatorFirstName} ${nominatorLastName}`,
        nomineeName: `${nomineeFirstName} ${nomineeLastName}`,
        reference: data.reference,
        categories,
        isSelfNomination,
      }),
      emailType: 'SPEAKER_NOMINATION_CONFIRMATION',
      retries: 1,
      replyTo: 'info@tedxamman.org',
    });

    const confirmationStatus = delivery.success ? 'SENT' : 'FAILED';
    const { error: updateError } = await db.from('speaker_nominations').update({
      confirmation_delivery_status: confirmationStatus,
      confirmation_sent_at: delivery.success ? new Date().toISOString() : null,
      confirmation_error: delivery.success ? null : String(delivery.error || 'Email delivery failed').slice(0, 1000),
    }).eq('id', data.id);
    if (updateError) console.error('Nomination confirmation state update failed', { code: updateError.code });

    return json(201, headers, {
      message: 'Your speaker nomination has been received.',
      reference: data.reference,
      confirmationDelivered: delivery.success,
    });
  } catch (error) {
    if (error instanceof PublicRequestError) {
      return json(error.statusCode, { ...headers, ...(error.statusCode === 429 ? { 'Retry-After': '900' } : {}) }, { error: error.message });
    }
    console.error('Speaker nomination error', error instanceof Error ? error.message : 'Unknown error');
    return json(500, headers, { error: 'We could not save the nomination. Please try again.' });
  }
};
