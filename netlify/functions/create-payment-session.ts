import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { assertTicketAvailability } from '../shared/ticket-availability';
import { calculateCheckout, CheckoutValidationError } from '../shared/ticket-checkout';
import { enforcePublicRateLimit, parsePublicBody, publicEmail, PublicRequestError, trustedClientIp } from '../shared/public-request';
import { getCorsHeaders as getAdminCorsHeaders } from '../shared/admin-security';

const ETIHAD_AUTH_TOKEN = process.env.ETIHAD_AUTH_TOKEN;
const IS_PROD = process.env.ETIHAD_ENV === 'production';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://tedxamman.org';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
let supabase: any;
if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

export const handler: Handler = async (event) => {
  const headers = getAdminCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: 'Method Not Allowed' };

  // Fail explicitly if auth token is missing
  if (!ETIHAD_AUTH_TOKEN) {
    console.error('FATAL: ETIHAD_AUTH_TOKEN environment variable is not configured.');
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Payment gateway not configured' }) };
  }

  if (!supabase) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Secure payment storage is not configured.' }) };
  }

  try {
    const payload = parsePublicBody(event);
    const { ticketType, quantity, paymentMethod, promoCodeId } = payload;
    const buyerEmail = payload.buyerEmail == null || payload.buyerEmail === ''
      ? ''
      : publicEmail(payload.buyerEmail);
    await enforcePublicRateLimit(supabase, event, 'create-payment-session', buyerEmail || undefined);
    const checkout = await calculateCheckout(supabase, {
      ticketType,
      quantity,
      paymentMethod,
      promoCodeId,
      buyerEmail,
    });
    await assertTicketAvailability(supabase, checkout.ticketType, checkout.quantity);
    if (!['credit_card', 'apple_pay'].includes(checkout.paymentMethod)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'A gateway session can only be created for card or wallet payments.' }) };
    }

    // SECURITY: targetOrigins must be set server-side only - never accept from client
    const targetOrigins = [ALLOWED_ORIGIN];

    const apiUrl = IS_PROD
      ? 'https://merchant-order-token.bankaletihad.com/v1/payments/app2/capture-context'
      : 'https://merchant-order-token.baelab.net/v1/payments/capture-context';

    const requestBody = {
      targetOrigins,
      totalAmount: checkout.totalCost.toFixed(3),
      currency: checkout.currency,
      withDecode: true
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': ETIHAD_AUTH_TOKEN
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Bank al Etihad API Error:', errorData);
      throw new Error('Failed to create payment session with Bank al Etihad');
    }

    const data = await response.json();

    // ─── ANTI-FRAUD: Create a pending payment session in DB ───
    // This binds the session token to an exact amount, IP, and timestamp.
    // When purchase-ticket is called, it MUST match against this record.
    const sessionId = 'PS-' + crypto.randomUUID().split('-').join('').substring(0, 16).toUpperCase();
    const clientIp = trustedClientIp(event);

    const { error: sessionInsertError } = await supabase.from('payment_sessions').insert({
      session_id: sessionId,
      bank_token_hash: crypto.createHash('sha256').update(data.token || '').digest('hex').substring(0, 32),
      expected_amount: checkout.totalCost,
      currency: checkout.currency,
      ticket_type: checkout.ticketType,
      quantity: checkout.quantity,
      payment_method: checkout.paymentMethod,
      promo_code_id: checkout.promoCodeId,
      client_ip: clientIp,
      status: 'PENDING',
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    });
    if (sessionInsertError) {
      console.error('Unable to persist payment session:', sessionInsertError.code);
      throw new Error('Unable to create a secure payment session. Please try again.');
    }

    // Return the session data + our internal sessionId for tracking
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ...data,
        sessionId,
        pricing: checkout,
      })
    };

  } catch (err: any) {
    console.error('Session creation error:', err);
    const statusCode = err instanceof CheckoutValidationError || err instanceof PublicRequestError ? err.statusCode : 500;
    const message = err instanceof CheckoutValidationError || err instanceof PublicRequestError ? err.message : 'Unable to create the payment session.';
    return { statusCode, headers, body: JSON.stringify({ error: message }) };
  }
};
