import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { signInvitationTicketDelivery, verifyInvitationAccess } from '../shared/invitation-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://TEDxAmman.org';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const HEADERS = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

const clean = (value: unknown, max = 500) => String(value || '').trim().slice(0, max);
const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value) && value.length <= 320;

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const requestStartedAt = Date.now();
    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    if (clean(body['bot-field'])) {
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
    }

    const claims = verifyInvitationAccess(body.invitationAccessToken, 'free_ticket');
    const firstName = clean(body.firstName, 100);
    const lastName = clean(body.lastName, 100);
    const fullName = `${firstName} ${lastName}`.trim();
    const email = clean(body.email, 320).toLowerCase();
    const phone = clean(body.phone, 60);
    if (!firstName || !lastName || !isEmail(email) || !phone) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Complete all required registration fields.' }) };
    }
    const assignedTicketType = clean(claims.ticketType || 'Class C Maxima', 100);
    const { data: inventoryRecord, error: inventoryError } = await supabase
      .from('ticket_inventory')
      .select('ticket_type, status')
      .eq('ticket_type', assignedTicketType)
      .maybeSingle();
    if (inventoryError) throw inventoryError;
    if (!inventoryRecord) {
      return {
        statusCode: 409,
        headers: HEADERS,
        body: JSON.stringify({ error: `The assigned ticket class (${assignedTicketType}) is missing from ticket inventory. Ask a TEDxAmman administrator to initialize ticket inventory.` }),
      };
    }
    if (inventoryRecord.status === 'closed') {
      return { statusCode: 409, headers: HEADERS, body: JSON.stringify({ error: 'This ticket class is currently closed. Please contact the TEDxAmman Management Team.' }) };
    }

    const metadata = {
      phone,
      age: clean(body.age, 3),
      gender: clean(body.gender, 40),
      company: clean(body.company, 160),
      jobTitle: clean(body.jobTitle, 160),
      notes: clean(body.notes, 2000),
      source: 'free-ticket-invitation-form',
      assignedInviteeName: clean(claims.inviteeName, 200),
      assignedInviteeEmail: clean(claims.inviteeEmail, 320).toLowerCase(),
      submittedAt: new Date().toISOString(),
      identityEdited: Boolean(
        (claims.inviteeName && clean(claims.inviteeName, 200).toLowerCase() !== fullName.toLowerCase())
        || (claims.inviteeEmail && clean(claims.inviteeEmail, 320).toLowerCase() !== email)
      ),
    };
    const ticketId = crypto.randomUUID();
    const orderId = `ORD-INV-${crypto.randomUUID().split('-')[0].toUpperCase()}`;
    const ticketNumber = `TKT-INV-${ticketId.split('-')[0].toUpperCase()}`;

    const { data: issuer } = await supabase.from('invitation_tokens')
      .select('created_by_admin_id')
      .eq('id', claims.sub)
      .maybeSingle();

    const { data, error } = await supabase.rpc('complete_free_ticket_invitation', {
      p_access_jti: claims.accessJti,
      p_participant_name: fullName,
      p_participant_email: email,
      p_participant_phone: phone,
      p_metadata: metadata,
      p_ticket_id: ticketId,
      p_order_id: orderId,
      p_ticket_number: ticketNumber,
    });
    if (error) throw error;
    const issuance = Array.isArray(data) ? data[0] : data;
    if (!issuance?.issued_ticket_id) {
      return { statusCode: 409, headers: HEADERS, body: JSON.stringify({ error: 'This invitation registration has already been completed.' }) };
    }

    const ticketType = clean(issuance.issued_ticket_type || claims.ticketType || 'Class C Maxima', 100);
    const deliveryToken = signInvitationTicketDelivery(ticketId, orderId);
    const { error: auditError } = await supabase.from('audit_logs').insert({
      admin_id: issuer?.created_by_admin_id || null,
      action: 'INVITATION_RSVP_COMPLETED',
      entity_type: 'TICKET',
      entity_id: ticketId,
      new_value_json: JSON.stringify({
        ticketNumber,
        ticketType,
        participantEmail: email,
        organization: metadata.company || null,
        jobTitle: metadata.jobTitle || null,
        notesProvided: Boolean(metadata.notes),
        identityEdited: metadata.identityEdited,
        emailDeliveryQueued: true,
        processingMs: Date.now() - requestStartedAt,
      }),
      reason: 'Free-ticket invitation RSVP completed; permanent ticket record created and delivery queued.',
    });
    if (auditError) console.error('Unable to write secondary RSVP audit record:', auditError.message);

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        success: true,
        reference: String(issuance.token_id).slice(0, 8).toUpperCase(),
        ticketIssued: true,
        ticketNumber,
        ticketType,
        emailQueued: true,
        emailSent: false,
        deliveryToken,
      }),
    };
  } catch (error) {
    const rawMessage = error instanceof Error
      ? error.message
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: unknown }).message || '')
        : String(error || '');
    console.error('Free invitation registration failed:', rawMessage || 'unknown error');
    const migrationMissing = /complete_free_ticket_invitation|PGRST202/i.test(rawMessage);
    const duplicateTicket = /already exists for this participant/i.test(rawMessage);
    const inventoryMissing = /not configured in ticket inventory/i.test(rawMessage);
    const message = migrationMissing
      ? 'The invitation ticket service is not active yet. Ask the TEDxAmman administrator to apply the latest database update.'
      : duplicateTicket
        ? 'A valid ticket of this type already exists for this email address.'
        : inventoryMissing
            ? 'The selected ticket type is not available in the ticket inventory. Please contact the TEDxAmman Management Team.'
            : 'Unable to complete the invitation registration right now.';
    const statusCode = migrationMissing ? 503 : duplicateTicket ? 409 : inventoryMissing ? 409 : 500;
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
