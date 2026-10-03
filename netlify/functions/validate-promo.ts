import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { enforcePublicRateLimit, parsePublicBody, publicEmail, publicText, PublicRequestError } from '../shared/public-request';
import { getCorsHeaders } from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: 'Method Not Allowed' };
  }

  try {
    const rawBody = parsePublicBody(event);
    const code = publicText(rawBody.code, 'Promo code', 50).toUpperCase();
    const ticketType = publicText(rawBody.ticketType, 'Ticket type', 100, false);
    const buyerEmail = rawBody.buyerEmail == null || rawBody.buyerEmail === '' ? '' : publicEmail(rawBody.buyerEmail);
    await enforcePublicRateLimit(supabase, event, 'validate-promo', buyerEmail || undefined);

    if (!code || !/^[A-Z0-9_-]{2,50}$/.test(code)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Promo code is required.' }) };
    }

    const { data, error } = await supabase
      .from('promo_codes')
      .select('id, code, discount_type, discount_value, current_uses, max_uses, quantity_used, quantity_limit, start_at, end_at, allowed_ticket_types, status, max_uses_per_email')
      .eq('code', code)
      .maybeSingle();

    if (error || !data) {
      return { statusCode: 404, headers, body: JSON.stringify({ error: 'Invalid or expired promo code.' }) };
    }

    // Check if active
    if (data.status === 'inactive' || data.status === 'deleted') {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'This promo code is no longer active.' }) };
    }

    // Check usage limits
    const used = data.current_uses || data.quantity_used || 0;
    const limit = data.max_uses || data.quantity_limit;
    if (limit !== null && limit !== undefined && used >= limit) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Promo code usage limit reached.' }) };
    }

    // Check per-email usage limit
    if (data.max_uses_per_email && buyerEmail) {
      const { count, error: countError } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('promo_code_id', data.id)
        .ilike('buyer_email', buyerEmail.trim());

      if (!countError && count !== null && count >= data.max_uses_per_email) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: `This promo code can only be used ${data.max_uses_per_email} time(s) per email.` }) };
      }
    }

    // Check date range
    const now = new Date();
    if (data.start_at && new Date(data.start_at) > now) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'This promo code is not yet active.' }) };
    }
    if (data.end_at && new Date(data.end_at) < now) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'This promo code has expired.' }) };
    }

    // Check allowed ticket types
    if (data.allowed_ticket_types && ticketType) {
      let allowedTypes: string[] = [];
      try {
        allowedTypes = typeof data.allowed_ticket_types === 'string'
          ? JSON.parse(data.allowed_ticket_types)
          : data.allowed_ticket_types;
      } catch (e) {
        allowedTypes = [];
      }

      if (Array.isArray(allowedTypes) && allowedTypes.length > 0 && !allowedTypes.includes(ticketType)) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: `This promo code is not valid for ${ticketType} tickets.` }) };
      }
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        id: data.id,
        code: data.code,
        discount_type: data.discount_type,
        discount_value: data.discount_value
      })
    };

  } catch (error: any) {
    console.error('Validate Promo Error:', error);
    if (error instanceof PublicRequestError) {
      return { statusCode: error.statusCode, headers, body: JSON.stringify({ error: error.message }) };
    }
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Internal Server Error' }) };
  }
};
