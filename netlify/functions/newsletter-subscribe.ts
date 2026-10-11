import { renderNewsletterWelcome } from '../shared/community-email-templates';
import { parsePublicBody, publicEmail, enforcePublicRateLimit, PublicRequestError } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { sendSecureEmail } from '../shared/email-utils';
import { getCorsHeaders } from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    const payload = parsePublicBody(event);
    const email = publicEmail(payload.email);
    await enforcePublicRateLimit(supabase, event, 'newsletter-subscribe', email);

    // Insert into Supabase
    const { error: dbError } = await supabase
      .from('newsletter_subscribers')
      .insert({ email })
      .select()
      .single();

    if (dbError) {
      // If error is unique violation (23505), they are already subscribed.
      if (dbError.code === '23505') {
        return { statusCode: 200, headers, body: JSON.stringify({ message: 'Your subscription request has been received.' }) };
      }
      console.error('Newsletter DB Error:', dbError);
      throw new Error('Database error');
    }

    // Send confirmation email
    await sendSecureEmail({
      to: email,
      subject: 'TEDxAmman 2027 — Welcome to Beyond Why',
      html: renderNewsletterWelcome(),
      emailType: 'newsletter_signup',
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Your subscription request has been received.' }),
    };

  } catch (error: unknown) {
    if (error instanceof PublicRequestError) return {
      statusCode: error.statusCode,
      headers: { ...headers, ...(error.statusCode === 429 ? { 'Retry-After': '900' } : {}) },
      body: JSON.stringify({ error: error.message }),
    };
    console.error('Newsletter Function Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
