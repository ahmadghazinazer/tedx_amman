import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { assertTicketAvailability } from '../shared/ticket-availability';
import { calculateCheckout, CheckoutValidationError } from '../shared/ticket-checkout';
import { enforcePublicRateLimit, parsePublicBody, publicEmail, PublicRequestError, trustedClientIp } from '../shared/public-request';
import { getCorsHeaders as getAdminCorsHeaders } from '../shared/admin-security';

import { readyCardGateway, requestBankCapture } from '../shared/card-gateway';
import { verifyCaptureContext } from '../shared/bae-signatures';

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://tedxamman.org';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export const handler: Handler = async (event) => {
  const headers = { ...getAdminCorsHeaders(event, 'POST, OPTIONS'), 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: 'Method Not Allowed' };

  const mode = await readyCardGateway(supabase);
  if (!mode || !supabase) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Card and wallet payments are currently unavailable.' }) };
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

    const data = await requestBankCapture(mode, process.env.ETIHAD_AUTH_TOKEN!, ALLOWED_ORIGIN, checkout.totalCost, checkout.currency);
    const verified = await verifyCaptureContext(data.token, mode);
    const sessionId = 'PS-' + crypto.randomUUID().replaceAll('-', '').toUpperCase();
    const clientIp = trustedClientIp(event);

    const { error: sessionInsertError } = await supabase.from('payment_sessions').insert({
      session_id: sessionId,
      bae_context_id: verified.contextId,
      bae_result_jwk: verified.resultJwk,
      bae_environment: mode,
      bank_token_hash: crypto.createHash('sha256').update(data.token).digest('hex').substring(0, 32),
      expected_amount: checkout.totalCost,
      currency: checkout.currency,
      ticket_type: checkout.ticketType,
      quantity: checkout.quantity,
      payment_method: checkout.paymentMethod,
      promo_code_id: checkout.promoCodeId,
      client_ip: clientIp,
      status: 'PENDING',
      expires_at: new Date(Math.min(verified.expiresAt.getTime(), Date.now() + 30 * 60 * 1000)).toISOString(),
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

  } catch (err: unknown) {
    if (!(err instanceof CheckoutValidationError || err instanceof PublicRequestError)) console.error('Unable to initialize hosted ticket payment.');
    const statusCode = err instanceof CheckoutValidationError || err instanceof PublicRequestError ? err.statusCode : 500;
    const message = err instanceof CheckoutValidationError || err instanceof PublicRequestError ? err.message : 'Unable to create the payment session.';
    return { statusCode, headers, body: JSON.stringify({ error: message }) };
  }
};
