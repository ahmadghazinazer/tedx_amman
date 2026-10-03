import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { EMAIL_CONFIG, invalidateSmtpRuntime, sendSecureEmail } from '../shared/email-utils';
import { generateBrandedTicketQr } from '../shared/branded-ticket-qr';
import { verifyInvitationTicketDelivery } from '../shared/invitation-security';
import {
  generatePremiumEmailHTML,
  generateReceiptPDF,
  getPremiumTicketMediaAttachments,
} from './admin-issue-ticket';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const MANAGEMENT_CC = 'team-management@tedxamman.org';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

interface InvitationTicketRecord {
  id: string;
  ticket_number: string;
  order_id: string;
  full_name: string;
  email: string;
  phone_number?: string | null;
  sex?: string | null;
  age?: number | null;
  organization?: string | null;
  job_title?: string | null;
  notes?: string | null;
  ticket_type: string;
  status: string;
  payment_status: string;
  issue_type: string;
  created_by_admin_id?: string | null;
  emailed_at?: string | null;
}

const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character] || character);

const adminRsvpEmail = (ticket: InvitationTicketRecord) => {
  const rows = [
    ['Participant', ticket.full_name],
    ['Email', ticket.email],
    ['Phone', ticket.phone_number || 'Not provided'],
    ['Age', ticket.age ?? 'Not provided'],
    ['Gender', ticket.sex || 'Not provided'],
    ['Organization', ticket.organization || 'Not provided'],
    ['Job title', ticket.job_title || 'Not provided'],
    ['Additional notes', ticket.notes || 'Not provided'],
    ['Ticket type', ticket.ticket_type],
    ['Ticket number', ticket.ticket_number],
  ].map(([label, value]) => `<tr><td style="padding:10px 12px;border-bottom:1px solid #27272a;color:#71717a;font-size:12px;vertical-align:top">${escapeHtml(label)}</td><td style="padding:10px 12px;border-bottom:1px solid #27272a;color:#fff;font-size:12px;text-align:right;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`).join('');

  return `<!doctype html><html><body style="margin:0;background:#050505;font-family:Arial,Helvetica,sans-serif;color:#fff"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;background:#050505"><tr><td align="center"><table width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;background:#111;border:1px solid #27272a;border-radius:16px;overflow:hidden"><tr><td style="height:5px;background:#e62b1e"></td></tr><tr><td style="padding:28px 34px;background:#090909"><span style="font-size:25px;font-weight:900;color:#e62b1e">TEDx</span><span style="font-size:25px;font-weight:900;color:#fff">Amman</span><span style="float:right;color:#e62b1e;font-size:10px;font-weight:800;letter-spacing:2px">RSVP COMPLETED</span></td></tr><tr><td style="padding:32px 34px"><h1 style="margin:0 0 8px;font-size:23px">Invitation attendee details</h1><p style="margin:0 0 24px;color:#a1a1aa;font-size:13px;line-height:1.6">The attendee’s RSVP has been securely recorded and the ticket email has been delivered.</p><table width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #27272a;border-radius:12px;overflow:hidden">${rows}</table><p style="margin:22px 0 0;color:#71717a;font-size:11px;line-height:1.6">These details are also permanently available in Invitations and Registrations. The archive receives this notification automatically.</p></td></tr></table></td></tr></table></body></html>`;
};

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  let ticketId = '';
  try {
    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    const claims = verifyInvitationTicketDelivery(body.deliveryToken);
    ticketId = claims.sub;

    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select('id, ticket_number, order_id, full_name, email, phone_number, sex, age, organization, job_title, notes, ticket_type, status, payment_status, issue_type, created_by_admin_id, emailed_at')
      .eq('id', ticketId)
      .eq('order_id', claims.orderId)
      .maybeSingle();
    if (ticketError) throw ticketError;
    const invitationTicket = ticket as InvitationTicketRecord | null;
    if (!invitationTicket || invitationTicket.status !== 'VALID' || invitationTicket.payment_status !== 'WAIVED' || invitationTicket.issue_type !== 'complimentary') {
      return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Invitation ticket is not available for delivery.' }) };
    }
    if (invitationTicket.emailed_at) {
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, alreadyDelivered: true }) };
    }

    const tenMinutesAgo = new Date(Date.now() - 10 * 60_000).toISOString();
    const { data: activeDelivery } = await supabase.from('audit_logs')
      .select('id')
      .eq('entity_id', ticketId)
      .eq('action', 'INVITATION_TICKET_DELIVERY_STARTED')
      .gte('created_at', tenMinutesAgo)
      .limit(1)
      .maybeSingle();
    if (activeDelivery) {
      return { statusCode: 202, headers: HEADERS, body: JSON.stringify({ success: true, alreadyProcessing: true }) };
    }

    await supabase.from('audit_logs').insert({
      admin_id: invitationTicket.created_by_admin_id || null,
      action: 'INVITATION_TICKET_DELIVERY_STARTED',
      entity_type: 'TICKET',
      entity_id: invitationTicket.id,
      new_value_json: JSON.stringify({ ticketNumber: invitationTicket.ticket_number, recipient: invitationTicket.email }),
      reason: 'Background generation of the invitation QR, PDF, and ticket email started.',
    });

    const brandedQr = await generateBrandedTicketQr(invitationTicket.id);
    const attendee = {
      fullName: invitationTicket.full_name,
      email: invitationTicket.email,
      phoneNumber: invitationTicket.phone_number,
      age: invitationTicket.age,
      sex: invitationTicket.sex,
    };
    const ticketForDelivery = {
      dbTicket: invitationTicket,
      base64Data: brandedQr.base64,
      cid: 'ticketQr',
    };
    const financials = { baseCost: 0, discountAmount: 0, serviceCharge: 0, totalCost: 0 };
    const pdfBuffer = await generateReceiptPDF(
      attendee,
      [attendee],
      invitationTicket.ticket_type,
      0,
      invitationTicket.order_id,
      [ticketForDelivery],
      true,
      financials,
    );
    const attachments = [
      { filename: `TEDxAmman-${invitationTicket.ticket_number}-QR.png`, content: brandedQr.buffer, cid: 'ticketQr' },
      { filename: `TEDxAmman_Complimentary_Ticket_${invitationTicket.ticket_number}.pdf`, content: pdfBuffer },
      ...getPremiumTicketMediaAttachments(),
    ];

    invalidateSmtpRuntime();
    const delivery = await sendSecureEmail({
      from: `"TEDxAmman Ticketing" <${EMAIL_CONFIG.SMTP_USER}>`,
      to: invitationTicket.email,
      cc: MANAGEMENT_CC,
      bcc: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
      subject: '🎟️ Your TEDxAmman Complimentary Ticket is Here!',
      emailType: 'TICKET_QR',
      adminId: invitationTicket.created_by_admin_id || null,
      attachments,
      html: generatePremiumEmailHTML(invitationTicket.full_name, [ticketForDelivery], invitationTicket.order_id, true, financials),
    });

    if (!delivery.success) {
      await supabase.from('audit_logs').insert({
        admin_id: invitationTicket.created_by_admin_id || null,
        action: 'INVITATION_TICKET_DELIVERY_FAILED',
        entity_type: 'TICKET',
        entity_id: invitationTicket.id,
        new_value_json: JSON.stringify({ ticketNumber: invitationTicket.ticket_number, recipient: invitationTicket.email, error: delivery.error || null }),
        reason: 'The invitation RSVP was saved, but ticket email delivery failed.',
      });
      throw new Error(delivery.error || 'Ticket email delivery failed');
    }

    const emailedAt = new Date().toISOString();
    await supabase.from('tickets').update({ emailed_at: emailedAt }).eq('id', invitationTicket.id);

    const adminNotification = await sendSecureEmail({
      from: `"TEDxAmman Invitations" <${EMAIL_CONFIG.SMTP_USER}>`,
      to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
      subject: `Invitation RSVP completed: ${invitationTicket.full_name}`.replace(/[\r\n]/g, ' '),
      emailType: 'INVITATION_RSVP_ADMIN_NOTIFICATION',
      adminId: invitationTicket.created_by_admin_id || null,
      html: adminRsvpEmail(invitationTicket),
    });

    await supabase.from('audit_logs').insert({
      admin_id: invitationTicket.created_by_admin_id || null,
      action: 'INVITATION_TICKET_DELIVERED',
      entity_type: 'TICKET',
      entity_id: invitationTicket.id,
      new_value_json: JSON.stringify({
        ticketNumber: invitationTicket.ticket_number,
        ticketType: invitationTicket.ticket_type,
        participantEmail: invitationTicket.email,
        emailedAt,
        adminNotificationSent: adminNotification.success,
        adminNotificationError: adminNotification.error || null,
      }),
      reason: 'Invitation ticket QR and PDF delivered; administrator RSVP summary processed.',
    });

    return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, emailedAt }) };
  } catch (error) {
    console.error('Invitation background ticket delivery failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Ticket delivery could not be completed.', ticketId: ticketId || undefined }) };
  }
};
