import { EVENT_2027 } from '../../src/content/event2027';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {HandlerEvent} from '@netlify/functions';
import crypto from 'crypto';
import { readServerAsset } from '../shared/server-assets';
import { sendSecureEmail, EMAIL_CONFIG } from '../shared/email-utils';
import { configuredCardGateway } from '../shared/card-gateway';
import { assertTicketAvailability } from '../shared/ticket-availability';
import { allocateTicketAmounts, calculateCheckout, CheckoutValidationError } from '../shared/ticket-checkout';
import { enforcePublicRateLimit, escapeHtml, parsePublicBody, publicEmail, publicText, PublicRequestError, trustedClientIp } from '../shared/public-request';
import { getCorsHeaders } from '../shared/admin-security';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const emailImgHero = readServerAsset('src/assets/tedxamman_54968990630_o.jpg');
const emailImgAudience = readServerAsset('src/assets/audience.jpg');
const emailImgConf = readServerAsset('src/assets/tedxamman-conference_54984123942_o.jpg');
const emailImgSpeaker = readServerAsset('src/assets/stage_speaker.jpg');
const emailImgCrowd = readServerAsset('src/assets/tedxamman_54968944189_o.jpg');


interface CheckoutReceipt {
  success: true;
  replayed: boolean;
  orderId: string;
  count: number;
  paymentStatus: 'PENDING';
  confirmationEmailStatus: 'unconfirmed' | 'sent';
}

async function readReceipt(db: SupabaseClient, requestId: string, inputHash: string): Promise<CheckoutReceipt | null> {
  const { data, error } = await db.rpc('public_ticket_checkout_receipt', {
    p_request_id: requestId, p_input_hash: inputHash,
  });
  if (error?.code === '22023') throw new CheckoutValidationError('This checkout was already used with different details. Check your order reference before starting a new order.', 409);
  if (error) throw new CheckoutValidationError('Unable to verify this reservation. Retry the same checkout or contact ticketing.', 503);
  return data;
}

export const handler = async (event: HandlerEvent) => {
  const headers = {...getCorsHeaders(event, 'POST, OPTIONS'), 'Cache-Control': 'no-store'};

  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: 'Method Not Allowed' };

  if (!supabase) return { statusCode: 500, headers, body: JSON.stringify({ error: 'Ticket checkout is temporarily unavailable.' }) };

  let retryIdentity: { requestId: string; inputHash: string } | undefined;
  let savedReceipt: CheckoutReceipt | undefined;
  const success = (receipt: CheckoutReceipt) => ({statusCode: 200, headers, body: JSON.stringify(receipt)});

  try {
    const payload = parsePublicBody(event);
    const ticketType = publicText(payload.ticketType, 'Ticket type', 100);
    const requestedSendMethod = publicText(payload.sendMethod, 'Ticket delivery method', 20, false) || 'individual';
    if (!['individual', 'buyer'].includes(requestedSendMethod)) {
      throw new PublicRequestError('Ticket delivery method is invalid.');
    }
    if (!Array.isArray(payload.attendees)) {
      throw new PublicRequestError('A valid attendees list is required.');
    }
    const rawAttendees = payload.attendees as unknown[];
    if (rawAttendees.length === 0 || rawAttendees.length > 10) throw new PublicRequestError('An order must include 1 to 10 attendees.');
    const attendees = rawAttendees.map((raw, index) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new PublicRequestError('Attendee details are invalid.');
      const item = raw as Record<string, unknown>;
      const fullName = publicText(item.fullName, 'Attendee name', 160);
      const emailRequired = requestedSendMethod === 'individual' || index === 0;
      const email = emailRequired
        ? publicEmail(item.email)
        : (item.email == null || item.email === '' ? '' : publicEmail(item.email));
      const phoneNumber = publicText(item.phoneNumber, 'Phone number', 40);
      if (!/^[+0-9()\-\s]{7,40}$/.test(phoneNumber)) throw new PublicRequestError('Phone number is invalid.');
      const ageValue = typeof item.age === 'number' ? String(item.age) : publicText(item.age, 'Age', 3);
      const age = Number(ageValue);
      if (!Number.isInteger(age) || age < 12 || age > 120) throw new PublicRequestError('Attendee age must be between 12 and 120.');
      const sex = publicText(item.sex, 'Sex', 20);
      if (!['Male', 'Female'].includes(sex)) throw new PublicRequestError('Sex must be Male or Female.');
      return { fullName, email, phoneNumber, age: String(age), sex };
    });
    const sendMethod = requestedSendMethod;
    const promoCodeId = payload.promoCodeId == null || payload.promoCodeId === '' ? null : publicText(payload.promoCodeId, 'Promo code', 100);
    const requestedPaymentMethod = payload.paymentMethod;
    const cliqAlias = payload.cliqAlias == null || payload.cliqAlias === '' ? '' : publicText(payload.cliqAlias, 'CliQ alias', 100);
    const paymentSessionId = payload.paymentSessionId == null || payload.paymentSessionId === '' ? null : publicText(payload.paymentSessionId, 'Payment session', 100);
    const deliveryAddress = payload.deliveryAddress == null || payload.deliveryAddress === '' ? '' : publicText(payload.deliveryAddress, 'Delivery address', 500);

    const buyer = attendees[0];
    const buyerEmail = buyer.email;
    await enforcePublicRateLimit(supabase, event, 'purchase-ticket', buyerEmail);

    // Existing clients can still finish checkout. The current website supplies one
    // UUID per order, retaining it across network retries and uncertain responses.
    const requestId = payload.checkoutRequestId ?? crypto.randomUUID();
    if (typeof requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
      throw new PublicRequestError('Invalid checkout reference.');
    }
    const inputHash = crypto.createHash('sha256').update(JSON.stringify([
      ticketType, attendees, sendMethod, requestedPaymentMethod, promoCodeId,
      requestedPaymentMethod === 'cliq' ? cliqAlias : null,
      requestedPaymentMethod === 'cash_on_delivery' ? deliveryAddress : null,
      ['credit_card','apple_pay'].includes(String(requestedPaymentMethod)) ? paymentSessionId : null,
    ])).digest('hex');
    const previous = await readReceipt(supabase, requestId, inputHash);
    if (previous) return success(previous);
    retryIdentity = {requestId,inputHash};

    const isGatewayPayment = requestedPaymentMethod === 'credit_card' || requestedPaymentMethod === 'apple_pay';
    const gatewayMode = isGatewayPayment ? configuredCardGateway() : null;
    if (isGatewayPayment && !gatewayMode) {
      throw new CheckoutValidationError('Card and wallet payments are currently unavailable.', 409);
    }

    const checkout = await calculateCheckout(supabase, {
      ticketType,
      quantity: attendees.length,
      paymentMethod: requestedPaymentMethod,
      promoCodeId,
      buyerEmail,
    });
    await assertTicketAvailability(supabase, checkout.ticketType, checkout.quantity);
    const paymentMethod = checkout.paymentMethod;
    const { baseCost, discountAmount, serviceCharge, totalCost } = checkout;

    if (isGatewayPayment && (!paymentSessionId || !/^PS-[A-F0-9]{16,64}$/.test(paymentSessionId))) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'A secure card or wallet session is required.' }) };
    }

    if (paymentMethod === 'cash_on_delivery' && (typeof deliveryAddress !== 'string' || deliveryAddress.trim().length < 15)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'A complete delivery address is required.' }) };
    }

    if (paymentMethod === 'cliq' && (typeof cliqAlias !== 'string' || cliqAlias.trim().length < 3)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'A valid CliQ alias is required.' }) };
    }

    // ─── ANTI-FRAUD: Verify payment session ───
    // For gateway payments, verify the session exists and amount matches
    if (isGatewayPayment) {
      const clientIp = trustedClientIp(event);
      const auditReference = crypto.createHash('sha256').update(paymentSessionId!).digest('hex').slice(0, 24);

      // 1. Fetch the payment session
      const { data: session, error: sessionError } = await supabase
        .from('payment_sessions')
        .select('status,expires_at,expected_amount,ticket_type,quantity,payment_method,promo_code_id,client_ip,currency,bae_environment')
        .eq('session_id', paymentSessionId!)
        .single();

      if (sessionError || !session) {
        if (sessionError && sessionError.code !== 'PGRST116') throw new CheckoutValidationError('Unable to verify your payment session. Retry the same checkout.', 503);
        await supabase.from('audit_logs').insert({
          action: 'FRAUD_ATTEMPT',
          entity_type: 'PAYMENT',
          entity_id: auditReference,
          reason: 'No matching card payment session was found.',
          ip_address: clientIp,
          user_agent: event.headers['user-agent'] || 'unknown'
        });
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Invalid payment session. Please start a new payment.' }) };
      }

      // 2. Check session is PENDING (not already used)
      if (session.status !== 'PENDING') {
        // A matching concurrent checkout may have committed while this request
        // was pricing the order. Recover that receipt before recording a mismatch.
        const committed = await readReceipt(supabase, requestId, inputHash);
        if (committed) return success(committed);
        await supabase.from('audit_logs').insert({
          action: 'FRAUD_ATTEMPT',
          entity_type: 'PAYMENT',
          entity_id: auditReference,
          reason: `Attempted reuse of payment session (status: ${session.status})`,
          ip_address: clientIp,
          user_agent: event.headers['user-agent'] || 'unknown'
        });
        throw new CheckoutValidationError('This payment session has already been used. Check your order reference before continuing.', 409);
      }

      // 3. Check session hasn't expired (30 minute window)
      if (!Number.isFinite(Date.parse(session.expires_at)) || Date.parse(session.expires_at) <= Date.now()) {
        throw new CheckoutValidationError('Payment session expired. Check your reservation before continuing.', 409);
      }

      // 4. Verify the server-created session is bound to this exact checkout.
      const expectedAmount = parseFloat(session.expected_amount);
      const checkoutMismatch = (session.bae_environment != null && session.bae_environment !== gatewayMode)
        || !Number.isFinite(expectedAmount) || session.currency !== checkout.currency
        || Math.round(expectedAmount * 1000) !== Math.round(totalCost * 1000)
        || session.ticket_type !== checkout.ticketType
        || Number(session.quantity) !== checkout.quantity
        || (session.payment_method && session.payment_method !== checkout.paymentMethod)
        || (session.promo_code_id || null) !== checkout.promoCodeId;
      const ipMismatch = session.client_ip && session.client_ip !== 'unknown' && clientIp !== 'unknown' && session.client_ip !== clientIp;
      if (checkoutMismatch || ipMismatch) {
        await supabase.from('audit_logs').insert({
          action: 'FRAUD_ATTEMPT',
          entity_type: 'PAYMENT',
          entity_id: auditReference,
          reason: checkoutMismatch ? 'Payment session checkout details did not match.' : 'Payment session IP binding did not match.',
          ip_address: clientIp,
          user_agent: event.headers['user-agent'] || 'unknown'
        });
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Payment session verification failed.' }) };
      }

      // Session consumption happens with order creation in the database transaction.

    }

    const dbInserts = [];
    const orderId = 'ORD-' + crypto.randomUUID().replaceAll('-', '').slice(0,20).toUpperCase();

    // The browser SDK completion signal is not bank-side settlement proof.
    // A separate server-verified payment transition makes the reservation eligible for admission.
    const initialPaymentStatus = 'PENDING';

    const amounts = allocateTicketAmounts(totalCost, attendees.length);
    for (let i = 0; i < attendees.length; i++) {
      const attendee = attendees[i];
      const attendeeEmail = sendMethod === 'buyer' ? buyerEmail : attendee.email;

      dbInserts.push({
        id: crypto.randomUUID(),
        full_name: attendee.fullName,
        email: attendeeEmail,
        phone_number: attendee.phoneNumber,
        sex: attendee.sex,
        age: parseInt(attendee.age) || 0,
        ticket_type: ticketType,
        status: 'VALID',
        order_id: orderId,
        payment_status: initialPaymentStatus,
        issue_type: 'purchased',
        price_original: baseCost / attendees.length,
        final_amount: amounts[i],
      });
    }

    const { data: receipt, error: orderError } = await supabase.rpc('create_public_ticket_checkout', {
      p_request_id: requestId, p_input_hash: inputHash,
      p_order: {
        id: orderId, buyer_name: buyer.fullName, buyer_email: buyer.email, buyer_phone: buyer.phoneNumber,
        ticket_qty: attendees.length, base_cost: baseCost, promo_code_id: checkout.promoCodeId,
        discount_amount: discountAmount, service_charge: serviceCharge, net_amount: totalCost,
        payment_method: paymentMethod, payment_status: initialPaymentStatus,
        cliq_alias: cliqAlias || null, delivery_address: deliveryAddress || null,
        notes: paymentMethod === 'cash_on_delivery' ? `COD Order - Delivery Address: ${deliveryAddress}` : null,
      },
      p_tickets: dbInserts,
      p_session_id: isGatewayPayment ? paymentSessionId : null,
    });
    if (orderError) {
      console.error('Atomic checkout failed:', orderError.code);
      if (orderError.code === 'P0001') throw new CheckoutValidationError(orderError.message, 409);
      if (orderError.code === '22023') throw new CheckoutValidationError('The checkout details changed. Verify your order before continuing.', 409);
      throw new CheckoutValidationError('Unable to verify whether your order was saved. Retry this same checkout or contact ticketing.', 503);
    }
    if (!receipt?.success || !receipt.orderId) throw new CheckoutValidationError('Unable to verify your order. Retry the same checkout.', 503);
    savedReceipt = receipt as CheckoutReceipt;
    // Sandbox purchases exercise reservations without sending real attendee mail.
    if (savedReceipt.replayed || gatewayMode === 'sandbox') return success(savedReceipt);

    const pendingMethodLabel = paymentMethod === 'cash_on_delivery'
      ? 'Cash on Delivery'
      : paymentMethod === 'cliq'
        ? 'CliQ Transfer'
        : paymentMethod === 'etihad'
          ? 'Bank al Etihad Transfer'
          : 'Card / Digital Wallet';
    const pendingInstructions = paymentMethod === 'cash_on_delivery'
      ? 'Tickets will be generated and emailed after cash is collected and confirmed. Please have the exact amount ready upon delivery.'
      : isGatewayPayment ? 'Your seats are reserved and payment is pending. If you have already completed the bank step or its outcome is unclear, keep this order reference and contact ticketing before making another payment. Admission tickets are sent after payment is verified.'
      : 'Tickets will be generated and emailed only after the TEDxAmman ticketing team verifies the transfer. Keep your payment reference for follow-up.';
    const pendingExtraRows = paymentMethod === 'cash_on_delivery'
      ? `<tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Delivery Fee (included)</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#f59e0b;text-align:right;">3.500 JOD</td></tr>
           <tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Delivery Address</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;max-width:250px;">${escapeHtml(deliveryAddress)}</td></tr>`
      : `<tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Payment Method</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;">${pendingMethodLabel}</td></tr>
         ${paymentMethod === 'cliq' ? `<tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">CliQ Alias</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;">${escapeHtml(cliqAlias)}</td></tr>` : ''}`;
    const codEmailHTML = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Inter', Helvetica, Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:30px 0;background-color:#050505;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:#121212;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 15px 50px rgba(0,0,0,0.8);">
          <!-- Top Accent Bar -->
          <tr><td style="background:#f59e0b;height:5px;box-shadow:0 0 20px rgba(245,158,11,0.5);"></td></tr>

          <!-- Logo Header -->
          <tr>
            <td style="padding:24px 40px;background-color:#0a0a0a;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">
              <span style="font-size:32px;font-weight:900;color:#e62b1e;letter-spacing:-1.5px;line-height:1;">TEDx</span><span style="font-size:32px;font-weight:900;color:#ffffff;letter-spacing:-1.5px;line-height:1;">Amman</span>
              <p style="margin:8px 0 0;font-size:11px;color:#e62b1e;letter-spacing:5px;text-transform:uppercase;font-weight:800;">${EVENT_2027.theme}</p>
            </td>
          </tr>

          <!-- Hero Image -->
          <tr>
            <td style="padding:0;background-color:#000;">
              <img src="cid:heroImg" alt="TEDxAmman Event" style="width:100%;display:block;border-bottom:1px solid rgba(245,158,11,0.2);" />
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:40px;background-color:#121212;">
              <p style="margin:0 0 20px;font-size:18px;color:#ffffff;font-weight:600;">Dear ${escapeHtml(buyer.fullName)},</p>
              <p style="margin:0 0 25px;font-size:15px;color:#a0a0a0;line-height:1.7;">
              Thank you for your interest in the <strong style="color:#e0e0e0;">${EVENT_2027.name} — ${EVENT_2027.theme}</strong> event. Your order has been received.
              </p>

              <!-- Payment Pending Card -->
              <div style="background:linear-gradient(145deg, rgba(245,158,11,0.1) 0%, rgba(245,158,11,0.02) 100%);border:2px solid rgba(245,158,11,0.4);border-radius:16px;padding:28px;margin-bottom:30px;text-align:center;box-shadow:0 5px 20px rgba(0,0,0,0.3);">
                <div style="width:64px;height:64px;margin:0 auto 14px;background:rgba(245,158,11,0.15);border:1px solid rgba(245,158,11,0.35);border-radius:50%;line-height:64px;font-size:32px;">⏳</div>
                <h2 style="margin:0 0 10px;font-size:22px;color:#f59e0b;font-weight:900;letter-spacing:1px;">PAYMENT PENDING</h2>
                <p style="margin:0;font-size:14px;color:#a0a0a0;line-height:1.6;">Your order has been placed using ${pendingMethodLabel}. ${pendingInstructions}</p>
              </div>

              <!-- Order Details Table -->
              <div style="background-color:#1a1a1a;border:1px solid rgba(255,255,255,0.06);border-radius:14px;overflow:hidden;margin-bottom:30px;box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                <div style="background:linear-gradient(135deg, #1a1a2e 0%, #0a0a0a 100%);padding:14px 20px;border-bottom:1px solid rgba(255,255,255,0.06);">
                  <p style="margin:0;font-size:12px;color:#f59e0b;font-weight:800;text-transform:uppercase;letter-spacing:2px;">📋 Order Details</p>
                </div>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Order Number</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;font-weight:700;font-family:monospace;">${orderId}</td></tr>
                  <tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Ticket Type</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#e62b1e;text-align:right;font-weight:600;">${escapeHtml(ticketType)}</td></tr>
                  <tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Quantity</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;">${attendees.length}</td></tr>
                ${pendingExtraRows}
                  <tr style="background:rgba(245,158,11,0.05);"><td style="padding:16px 20px;font-size:15px;color:#fff;font-weight:700;">Total Amount</td><td style="padding:16px 20px;font-size:18px;color:#f59e0b;text-align:right;font-weight:900;">${totalCost.toFixed(3)} JOD</td></tr>
                  <tr><td style="padding:14px 20px;font-size:13px;color:#888;">Payment Status</td><td style="padding:14px 20px;text-align:right;"><span style="background:rgba(245,158,11,0.2);color:#f59e0b;padding:5px 14px;border-radius:20px;font-size:11px;font-weight:800;letter-spacing:1px;border:1px solid rgba(245,158,11,0.3);">⏳ PENDING</span></td></tr>
                </table>
              </div>

              <!-- Important Notice -->
              <div style="background:rgba(245,158,11,0.06);border:1px solid rgba(245,158,11,0.2);border-left:4px solid #f59e0b;border-radius:0 12px 12px 0;padding:18px 20px;margin-bottom:30px;">
                <p style="margin:0;font-size:13px;color:#a0a0a0;line-height:1.7;">
                  <strong style="color:#f59e0b;">⚠️ Important:</strong> ${pendingInstructions}
                </p>
              </div>

              <!-- What to Expect Gallery -->
              <h3 style="color:#ffffff;margin-bottom:20px;font-size:20px;letter-spacing:1px;text-align:center;">What to Expect</h3>
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                <tr>
                  <td width="48%" valign="top">
                    <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                      <img src="cid:speakerImg" alt="Speakers" style="width:100%;display:block;height:140px;object-fit:cover;" />
                      <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                        <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">🎤 World-Class Speakers</p>
                      </div>
                    </div>
                  </td>
                  <td width="4%"></td>
                  <td width="48%" valign="top">
                    <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                      <img src="cid:audienceImg" alt="Audience" style="width:100%;display:block;height:140px;object-fit:cover;" />
                      <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                        <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">4,000+ expected attendees</p>
                      </div>
                    </div>
                  </td>
                </tr>
              </table>
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
                <tr>
                  <td width="48%" valign="top">
                    <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                      <img src="cid:confImg" alt="Concert" style="width:100%;display:block;height:140px;object-fit:cover;" />
                      <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                        <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">Musical & artistic performances (planned)</p>
                      </div>
                    </div>
                  </td>
                  <td width="4%"></td>
                  <td width="48%" valign="top">
                    <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                      <img src="cid:crowdImg" alt="Crowd" style="width:100%;display:block;height:140px;object-fit:cover;" />
                      <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                        <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">🎭 Immersive Experience</p>
                      </div>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Event Details -->
              <div style="margin:20px 0;background-color:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);padding:25px;border-radius:14px;">
                <h4 style="margin:0 0 16px;color:#ffffff;font-size:15px;text-transform:uppercase;letter-spacing:2px;">📍 Event Details</h4>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;width:100px;"><strong>Event</strong></td><td style="font-size:14px;color:#a0a0a0;">TEDxAmman 2027</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Date</strong></td><td style="font-size:14px;color:#a0a0a0;">Planned: ${EVENT_2027.plannedDate}</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Location</strong></td><td style="font-size:14px;color:#a0a0a0;">${EVENT_2027.venues.map(v => v.name).join(', ')} — ${EVENT_2027.location} (planned)</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Doors</strong></td><td style="font-size:14px;color:#a0a0a0;">Arrival details to follow</td></tr>
                </table>
              </div>
            </td>
          </tr>

          <!-- Premium Footer -->
          <tr>
            <td style="background-color:#0a0a0a;padding:35px 40px;text-align:center;border-top:1px solid rgba(255,255,255,0.04);">
              <div style="margin-bottom:16px;"><span style="font-size:24px;font-weight:900;color:#e62b1e;letter-spacing:-1px;">TEDx</span><span style="font-size:24px;font-weight:900;color:#ffffff;letter-spacing:-1px;">Amman</span></div>
              <p style="margin:0 0 12px;font-size:13px;color:#e0e0e0;font-weight:600;">Best regards, TEDxAmman Team</p>
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;">
                <tr>
                  <td style="text-align:center;">
                    <span style="font-size:12px;color:#888;">✉️ contact@TEDxAmman.org</span>
                    <span style="color:#333;margin:0 8px;">|</span>
                    <span style="font-size:12px;color:#888;">📞 +962 79 693 9305</span>
                    <span style="color:#333;margin:0 8px;">|</span>
                    <span style="font-size:12px;color:#888;">🌐 TEDxAmman.org</span>
                  </td>
                </tr>
              </table>
              <table cellpadding="0" cellspacing="0" style="margin:0 auto 16px;">
                <tr>
                  <td style="padding:0 10px;"><a href="https://www.instagram.com/tedx_amman" style="color:#e62b1e;text-decoration:none;font-size:13px;font-weight:700;">📸 Instagram</a></td>
                  <td style="color:#333;">•</td>
                  <td style="padding:0 10px;"><a href="https://www.facebook.com/TEDxAmman/" style="color:#e62b1e;text-decoration:none;font-size:13px;font-weight:700;">📘 Facebook</a></td>
                  <td style="color:#333;">•</td>
                  <td style="padding:0 10px;"><a href="https://www.linkedin.com/company/TEDxAmman/" style="color:#e62b1e;text-decoration:none;font-size:13px;font-weight:700;">💼 LinkedIn</a></td>
                  <td style="color:#333;">•</td>
                  <td style="padding:0 10px;"><a href="https://TEDxAmman.org" style="color:#e62b1e;text-decoration:none;font-size:13px;font-weight:700;">🌐 Website</a></td>
                </tr>
              </table>
              <div style="border-top:1px solid rgba(255,255,255,0.04);padding-top:14px;">
                <p style="margin:0 0 4px;font-size:10px;color:#444;">The Roman Theatre, Amman, Jordan &nbsp;|&nbsp; © ${new Date().getFullYear()} TEDxAmman. All rights reserved.</p>
                <p style="margin:0;font-size:10px;color:#333;">This event is independently organized under license from TED.</p>
              </div>
            </td>
          </tr>

          <!-- Bottom Accent Bar -->
          <tr><td style="background:#f59e0b;height:5px;"></td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    // The reservation acknowledgement contains no QR or admission ticket.
    const codAttachments = [];
    if (emailImgHero) codAttachments.push({ filename: 'hero.jpg', content: emailImgHero, cid: 'heroImg' });
    if (emailImgAudience) codAttachments.push({ filename: 'audience.jpg', content: emailImgAudience, cid: 'audienceImg' });
    if (emailImgConf) codAttachments.push({ filename: 'conf.jpg', content: emailImgConf, cid: 'confImg' });
    if (emailImgSpeaker) codAttachments.push({ filename: 'speaker.jpg', content: emailImgSpeaker, cid: 'speakerImg' });
    if (emailImgCrowd) codAttachments.push({ filename: 'crowd.jpg', content: emailImgCrowd, cid: 'crowdImg' });

    const delivery = await sendSecureEmail({
      from: `"TEDxAmman Ticketing" <${EMAIL_CONFIG.SMTP_USER}>`,
      to: buyerEmail,
      subject: `⏳ TEDxAmman - Order Placed (${pendingMethodLabel})`,
      html: codEmailHTML,
      attachments: codAttachments,
      emailType: 'PAYMENT_PENDING',
      messageId: `<ticket-reservation-${requestId}@tedxamman.org>`,
      ...(isGatewayPayment ? {retries: 1, smtpTimeoutMs: 5000} : {}),
    });
    if (delivery.success) {
      savedReceipt.confirmationEmailStatus = 'sent';
      const { error } = await supabase.from('ticket_checkout_requests')
        .update({confirmation_email_status: 'sent'}).eq('request_id',requestId);
      if (error) console.warn('Reservation email status could not be recorded.');
    }

    return success(savedReceipt);

  } catch (cause) {
    let error: unknown = cause;
    // Email transport or audit can fail after the reservation committed. The
    // order still exists. Returning an order failure here invites a second payment.
    if (savedReceipt) return success(savedReceipt);
    if (retryIdentity) {
      try {
        const previous = await readReceipt(supabase, retryIdentity.requestId, retryIdentity.inputHash);
        if (previous) return success(previous);
      } catch (receiptError) {
        if (receiptError instanceof CheckoutValidationError) error = receiptError;
      }
    }
    if (error instanceof CheckoutValidationError || error instanceof PublicRequestError) {
      return { statusCode: error.statusCode, headers, body: JSON.stringify({ success: false, error: error.message }) };
    }
    return { statusCode: 503, headers, body: JSON.stringify({ success: false, error: 'Unable to verify this order. Retry the same checkout or contact ticketing.' }) };
  }
};
