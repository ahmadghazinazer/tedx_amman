import { EVENT_2027 } from '../../src/content/event2027';
import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { generateBrandedTicketQr } from '../shared/branded-ticket-qr';
import { generateReceiptPDF } from './admin-issue-ticket';
import { sendSecureEmail, EMAIL_CONFIG } from '../shared/email-utils';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';


const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    const decodedUser = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Ticketing Manager'], { pages: ['/admin/registrations'] });

    const { action, ticketId, reason } = JSON.parse(event.body || '{}');
    if (!ticketId || !action) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing ticketId or action' }) };
    }

    // Fetch the ticket
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select('*')
      .eq('id', ticketId)
      .single();

    if (ticketError || !ticket) {
      return { statusCode: 404, headers, body: JSON.stringify({ error: 'Ticket not found' }) };
    }

    const adminId = decodedUser.id || null;

    if (action === 'deactivate') {
      if (!reason) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Reason required for deactivation' }) };

      const { error: updateErr } = await supabase
        .from('tickets')
        .update({
          status: 'CANCELLED',
          cancelled_at: new Date().toISOString(),
          cancelled_by_admin_id: adminId
        })
        .eq('id', ticketId);

      if (updateErr) throw updateErr;

      // Log the event
      const { error: auditError } = await supabase.from('audit_logs').insert({
        action: 'DEACTIVATE_TICKET',
        entity_type: 'TICKET',
        entity_id: ticketId,
        admin_id: adminId,
        reason: reason,
        ip_address: event.headers['client-ip'] || 'unknown',
        user_agent: event.headers['user-agent'] || 'unknown'
      });
      if (auditError) {
        await supabase.from('tickets').update({ status: ticket.status, cancelled_at: ticket.cancelled_at, cancelled_by_admin_id: ticket.cancelled_by_admin_id }).eq('id', ticketId);
        throw new Error('Required audit logging failed; the ticket change was rolled back.');
      }

      // Send Premium Email Alarm
      await sendSecureEmail({
        from: `"TEDxAmman Security System" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
        subject: `⚠️ TICKET DEACTIVATED: ${ticket.ticket_number || ticket.id}`,
        emailType: 'TICKET_CANCELLED',
        adminId: adminId,
        html: `
<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#050505;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:30px 0;background:#050505;"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#121212;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);">
  <tr><td style="background:#e62b1e;height:5px;"></td></tr>
  <tr><td style="padding:24px 40px;background:#0a0a0a;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">
    <span style="font-size:24px;font-weight:900;color:#e62b1e;">TEDx</span><span style="font-size:24px;font-weight:900;color:#fff;">Amman</span>
    <p style="margin:6px 0 0;font-size:10px;color:#e62b1e;letter-spacing:4px;text-transform:uppercase;font-weight:700;">Security System</p>
  </td></tr>
  <tr><td style="padding:40px;">
    <div style="background:linear-gradient(135deg,rgba(230,43,30,0.15) 0%,rgba(230,43,30,0.03) 100%);border:1px solid rgba(230,43,30,0.3);border-left:4px solid #e62b1e;border-radius:12px;padding:20px 24px;margin-bottom:30px;">
      <p style="margin:0 0 4px;font-size:11px;color:#e62b1e;text-transform:uppercase;letter-spacing:3px;font-weight:800;">⚠️ Alert</p>
      <h2 style="margin:0;color:#fff;font-size:22px;font-weight:900;">Ticket Deactivated</h2>
    </div>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr><td style="padding:10px 16px;background:rgba(255,255,255,0.03);border-bottom:1px solid rgba(255,255,255,0.04);">
        <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Admin</span><br/>
        <span style="font-size:15px;color:#fff;font-weight:600;">${decodedUser.username}</span>
      </td></tr>
      <tr><td style="padding:10px 16px;background:rgba(255,255,255,0.02);border-bottom:1px solid rgba(255,255,255,0.04);">
        <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Attendee</span><br/>
        <span style="font-size:15px;color:#fff;font-weight:600;">${ticket.full_name}</span>
        <span style="font-size:13px;color:#888;"> (${ticket.email})</span>
      </td></tr>
      <tr><td style="padding:10px 16px;background:rgba(255,255,255,0.03);border-bottom:1px solid rgba(255,255,255,0.04);">
        <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Ticket</span><br/>
        <span style="font-size:14px;color:#fff;font-family:monospace;">${ticket.ticket_number || ticket.id}</span>
        <span style="font-size:12px;color:#888;"> · ${ticket.ticket_type}</span>
      </td></tr>
      <tr><td style="padding:10px 16px;background:rgba(255,255,255,0.02);">
        <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Reason</span><br/>
        <span style="font-size:14px;color:#f87171;font-weight:600;">${reason}</span>
      </td></tr>
    </table>
    <div style="background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.2);border-radius:10px;padding:16px;text-align:center;">
      <p style="margin:0;font-size:14px;color:#f87171;font-weight:700;">🚫 This ticket is now INVALID for entry at the door.</p>
    </div>
    <p style="margin:20px 0 0;font-size:11px;color:#555;text-align:center;">Timestamp: ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Amman', dateStyle: 'full', timeStyle: 'medium' })}</p>
  </td></tr>
  <tr><td style="background:#0a0a0a;padding:20px;text-align:center;border-top:1px solid rgba(255,255,255,0.04);">
    <p style="margin:0;font-size:10px;color:#444;">© ${new Date().getFullYear()} TEDxAmman · Automated Security Alert</p>
  </td></tr>
  <tr><td style="background:#e62b1e;height:4px;"></td></tr>
</table>
</td></tr></table>
</body></html>
        `
      });

      return { statusCode: 200, headers, body: JSON.stringify({ success: true, message: 'Ticket deactivated successfully' }) };

    } else if (action === 'reactivate') {
      if (!reason) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Reason required for reactivation' }) };

      const { error: updateErr } = await supabase
        .from('tickets')
        .update({
          status: 'VALID',
          cancelled_at: null,
          cancelled_by_admin_id: null
        })
        .eq('id', ticketId);

      if (updateErr?.code === 'PT409') {
        return { statusCode: 409, headers, body: JSON.stringify({ error: 'There are no available seats in this ticket class. The ticket remains inactive.' }) };
      }
      if (updateErr) throw updateErr;

      // Log the event
      const { error: auditError } = await supabase.from('audit_logs').insert({
        action: 'REACTIVATE_TICKET',
        entity_type: 'TICKET',
        entity_id: ticketId,
        admin_id: adminId,
        reason: reason,
        ip_address: event.headers['client-ip'] || 'unknown',
        user_agent: event.headers['user-agent'] || 'unknown'
      });
      if (auditError) {
        await supabase.from('tickets').update({ status: ticket.status, cancelled_at: ticket.cancelled_at, cancelled_by_admin_id: ticket.cancelled_by_admin_id }).eq('id', ticketId);
        throw new Error('Required audit logging failed; the ticket change was rolled back.');
      }

      // Send Premium Email Alarm
      await sendSecureEmail({
        from: `"TEDxAmman Security System" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
        subject: `✅ TICKET REACTIVATED: ${ticket.ticket_number || ticket.id}`,
        emailType: 'ADMIN_ALERT',
        adminId: adminId,
        html: `
<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#050505;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:30px 0;background:#050505;"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#121212;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);">
  <tr><td style="background:#22c55e;height:5px;"></td></tr>
  <tr><td style="padding:24px 40px;background:#0a0a0a;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">
    <span style="font-size:24px;font-weight:900;color:#e62b1e;">TEDx</span><span style="font-size:24px;font-weight:900;color:#fff;">Amman</span>
    <p style="margin:6px 0 0;font-size:10px;color:#22c55e;letter-spacing:4px;text-transform:uppercase;font-weight:700;">Security System</p>
  </td></tr>
  <tr><td style="padding:40px;">
    <div style="background:linear-gradient(135deg,rgba(34,197,94,0.15) 0%,rgba(34,197,94,0.03) 100%);border:1px solid rgba(34,197,94,0.3);border-left:4px solid #22c55e;border-radius:12px;padding:20px 24px;margin-bottom:30px;">
      <p style="margin:0 0 4px;font-size:11px;color:#22c55e;text-transform:uppercase;letter-spacing:3px;font-weight:800;">✅ Restored</p>
      <h2 style="margin:0;color:#fff;font-size:22px;font-weight:900;">Ticket Reactivated</h2>
    </div>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr><td style="padding:10px 16px;background:rgba(255,255,255,0.03);border-bottom:1px solid rgba(255,255,255,0.04);">
        <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Admin</span><br/>
        <span style="font-size:15px;color:#fff;font-weight:600;">${decodedUser.username}</span>
      </td></tr>
      <tr><td style="padding:10px 16px;background:rgba(255,255,255,0.02);border-bottom:1px solid rgba(255,255,255,0.04);">
        <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Attendee</span><br/>
        <span style="font-size:15px;color:#fff;font-weight:600;">${ticket.full_name}</span>
        <span style="font-size:13px;color:#888;"> (${ticket.email})</span>
      </td></tr>
      <tr><td style="padding:10px 16px;background:rgba(255,255,255,0.03);border-bottom:1px solid rgba(255,255,255,0.04);">
        <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Ticket</span><br/>
        <span style="font-size:14px;color:#fff;font-family:monospace;">${ticket.ticket_number || ticket.id}</span>
        <span style="font-size:12px;color:#888;"> · ${ticket.ticket_type}</span>
      </td></tr>
      <tr><td style="padding:10px 16px;background:rgba(255,255,255,0.02);">
        <span style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">Reason</span><br/>
        <span style="font-size:14px;color:#4ade80;font-weight:600;">${reason}</span>
      </td></tr>
    </table>
    <div style="background:rgba(34,197,94,0.1);border:1px solid rgba(34,197,94,0.2);border-radius:10px;padding:16px;text-align:center;">
      <p style="margin:0;font-size:14px;color:#4ade80;font-weight:700;">✅ This ticket is now VALID for entry at the door.</p>
    </div>
    <p style="margin:20px 0 0;font-size:11px;color:#555;text-align:center;">Timestamp: ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Amman', dateStyle: 'full', timeStyle: 'medium' })}</p>
  </td></tr>
  <tr><td style="background:#0a0a0a;padding:20px;text-align:center;border-top:1px solid rgba(255,255,255,0.04);">
    <p style="margin:0;font-size:10px;color:#444;">© ${new Date().getFullYear()} TEDxAmman · Automated Security Alert</p>
  </td></tr>
  <tr><td style="background:#22c55e;height:4px;"></td></tr>
</table>
</td></tr></table>
</body></html>
        `
      });

      return { statusCode: 200, headers, body: JSON.stringify({ success: true, message: 'Ticket reactivated successfully' }) };

    } else if (action === 'resend_email') {

      const canIssueQr = ticket.payment_status === 'PAID'
        || ticket.payment_status === 'WAIVED'
        || ['gifted', 'complimentary', 'speaker_guest', 'staff_team', 'sponsor_allocation'].includes(ticket.issue_type);
      if (!canIssueQr || ticket.status !== 'VALID') {
        return {
          statusCode: 409,
          headers,
          body: JSON.stringify({ error: 'A QR ticket can only be sent for a valid, paid or explicitly waived allocation.' }),
        };
      }

      // We need to re-generate the PDF and send it
      const buyer = {
        fullName: ticket.full_name,
        email: ticket.email,
        phoneNumber: ticket.phone_number
      };

      const brandedQr = await generateBrandedTicketQr(ticket.id);
      const base64Data = brandedQr.base64;
      const ticketsWithQR = [{
        dbTicket: ticket,
        base64Data,
        cid: 'ticketQrCode0'
      }];

      // Call the shared function
      const pdfBuffer = await generateReceiptPDF(
        buyer,
        [{ fullName: ticket.full_name, email: ticket.email, phoneNumber: ticket.phone_number, age: ticket.age, sex: ticket.sex }],
        ticket.ticket_type,
        ticket.final_amount || 0,
        ticket.order_id || 'RE-ISSUED',
        ticketsWithQR,
        false, // includeReceipt
        null
      );

      const gate = ticket.ticket_type?.toLowerCase().includes('networking') || ticket.ticket_type?.toLowerCase().includes('dinner') || ticket.ticket_type?.toLowerCase().includes('orchestra') || ticket.ticket_type?.toLowerCase().includes('vip') ? 'VIP Entrance' : 'Main Gate';

      await sendSecureEmail({
        from: `"TEDxAmman Tickets" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: ticket.email,
        subject: `Your Re-issued TEDxAmman 2027 Ticket`,
        emailType: 'TICKET_RESEND',
        adminId: adminId,
        html: `
<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#050505;font-family:'Inter',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:30px 0;background:#050505;"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#121212;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 15px 50px rgba(0,0,0,0.8);">
  <tr><td style="background:#e62b1e;height:5px;box-shadow:0 0 20px rgba(230,43,30,0.5);"></td></tr>
  <tr><td style="padding:24px 40px;background:#0a0a0a;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">
    <span style="font-size:28px;font-weight:900;color:#e62b1e;">TEDx</span><span style="font-size:28px;font-weight:900;color:#fff;">Amman</span>
    <p style="margin:8px 0 0;font-size:11px;color:#e62b1e;letter-spacing:5px;text-transform:uppercase;font-weight:800;">${EVENT_2027.theme}</p>
  </td></tr>
  <tr><td style="padding:40px;background:#121212;">
    <div style="background:linear-gradient(135deg,rgba(34,197,94,0.12) 0%,rgba(34,197,94,0.02) 100%);border:1px solid rgba(34,197,94,0.25);border-left:4px solid #22c55e;border-radius:12px;padding:16px 20px;margin-bottom:28px;">
      <p style="margin:0;font-size:13px;color:#4ade80;font-weight:700;">🔄 Your ticket has been re-issued by our administrative team.</p>
    </div>
    <p style="margin:0 0 20px;font-size:18px;color:#fff;font-weight:600;">Dear ${ticket.full_name},</p>
    <p style="margin:0 0 28px;font-size:15px;color:#a0a0a0;line-height:1.7;">Your <strong style="color:#e0e0e0;">TEDxAmman 2027</strong> ticket has been re-issued and is attached below. The QR code is your entry pass - keep it safe!</p>

    <div style="background:#1a1a1a;border-radius:16px;overflow:hidden;margin-bottom:30px;border:1px solid rgba(255,255,255,0.08);box-shadow:0 15px 40px rgba(0,0,0,0.6);">
      <div style="background:linear-gradient(135deg,#e62b1e 0%,#8b0000 100%);padding:22px 24px;">
        <table width="100%" cellpadding="0" cellspacing="0"><tr>
          <td>
            <p style="margin:0 0 4px;font-size:10px;color:rgba(255,255,255,0.7);text-transform:uppercase;letter-spacing:3px;font-weight:600;">TEDxAmman 2027</p>
            <h3 style="margin:0;font-size:20px;color:#fff;text-transform:uppercase;letter-spacing:2px;font-weight:900;">${ticket.ticket_type}</h3>
          </td>
          <td style="text-align:right;">
            <p style="margin:0;font-size:11px;color:rgba(255,255,255,0.6);letter-spacing:1px;">TKT-${ticket.id.split('-')[0].toUpperCase().slice(0, 6)}</p>
            <p style="margin:4px 0 0;font-size:11px;color:rgba(255,255,255,0.8);font-weight:700;">🚪 ${gate}</p>
          </td>
        </tr></table>
      </div>
      <div style="padding:24px 24px 0;background:#1a1a1a;">
        <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:2px;">Admit One</p>
        <h2 style="margin:0;color:#fff;font-size:26px;font-weight:900;letter-spacing:-0.5px;">${ticket.full_name}</h2>
      </div>
      <div style="padding:20px 24px 24px;text-align:center;background:#1a1a1a;">
        <div style="background:#fff;padding:16px;border-radius:14px;display:inline-block;box-shadow:0 8px 25px rgba(0,0,0,0.3);border:3px solid #e62b1e;">
          <img src="cid:ticketQrCode0" alt="QR Code" style="width:220px;height:220px;display:block;border-radius:4px;" />
        </div>
        <p style="margin:14px 0 0;font-size:11px;color:#e62b1e;font-weight:800;text-transform:uppercase;letter-spacing:3px;">Scan for Entry</p>
        <p style="margin:6px 0 0;font-size:10px;color:#555;font-family:monospace;letter-spacing:1px;">${ticket.id}</p>
      </div>
      <div style="background:#111;padding:14px 24px;border-top:1px solid rgba(255,255,255,0.05);">
        <table width="100%" cellpadding="0" cellspacing="0"><tr>
          <td style="font-size:11px;color:#888;">📅 Sat, 10 Jul 2027</td>
          <td style="font-size:11px;color:#888;text-align:center;">📍 Roman Theater</td>
          <td style="font-size:11px;color:#888;text-align:right;">Arrival details to follow</td>
        </tr></table>
      </div>
    </div>

    <div style="margin-bottom:24px;">
      <p style="margin:0 0 12px;font-size:15px;color:#fff;font-weight:600;">Before the event:</p>
      <table cellpadding="0" cellspacing="0" width="100%">
        <tr><td style="padding:8px 0;font-size:14px;color:#a0a0a0;line-height:1.6;">✅ &nbsp; Bring your ticket (QR code) - printed or on your phone</td></tr>
        <tr><td style="padding:8px 0;font-size:14px;color:#a0a0a0;line-height:1.6;">🔒 &nbsp; Do <strong style="color:#e62b1e;">not</strong> share your QR code - it's your responsibility</td></tr>
        <tr><td style="padding:8px 0;font-size:14px;color:#a0a0a0;line-height:1.6;">📄 &nbsp; Download the attached PDF for gate assignments</td></tr>
      </table>
    </div>

    <div style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);padding:20px;border-radius:14px;">
      <h4 style="margin:0 0 14px;color:#fff;font-size:14px;text-transform:uppercase;letter-spacing:2px;">📍 Event Details</h4>
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="font-size:13px;color:#e0e0e0;padding:5px 0;width:90px;"><strong>Event</strong></td><td style="font-size:13px;color:#a0a0a0;">TEDxAmman 2027</td></tr>
        <tr><td style="font-size:13px;color:#e0e0e0;padding:5px 0;"><strong>Date</strong></td><td style="font-size:13px;color:#a0a0a0;">Planned: ${EVENT_2027.plannedDate}</td></tr>
        <tr><td style="font-size:13px;color:#e0e0e0;padding:5px 0;"><strong>Location</strong></td><td style="font-size:13px;color:#a0a0a0;">${EVENT_2027.venues.map(v => v.name).join(', ')} — ${EVENT_2027.location} (planned)</td></tr>
        <tr><td style="font-size:13px;color:#e0e0e0;padding:5px 0;"><strong>Doors</strong></td><td style="font-size:13px;color:#a0a0a0;">Arrival details to follow</td></tr>
      </table>
    </div>
  </td></tr>
  <tr><td style="background:#0a0a0a;padding:30px 40px;text-align:center;border-top:1px solid rgba(255,255,255,0.04);">
    <span style="font-size:22px;font-weight:900;color:#e62b1e;">TEDx</span><span style="font-size:22px;font-weight:900;color:#fff;">Amman</span>
    <p style="margin:10px 0;font-size:13px;color:#e0e0e0;font-weight:600;">Best regards, TEDxAmman Team</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;"><tr><td style="text-align:center;">
      <span style="font-size:11px;color:#888;">✉️ contact@TEDxAmman.org</span>
      <span style="color:#333;margin:0 6px;">|</span>
      <span style="font-size:11px;color:#888;">📞 +962 79 693 9305</span>
    </td></tr></table>
    <table cellpadding="0" cellspacing="0" style="margin:0 auto 14px;"><tr>
      <td style="padding:0 8px;"><a href="https://www.instagram.com/tedx_amman" style="color:#e62b1e;text-decoration:none;font-size:12px;font-weight:700;">📸 Instagram</a></td>
      <td style="color:#333;">•</td>
      <td style="padding:0 8px;"><a href="https://www.facebook.com/TEDxAmman/" style="color:#e62b1e;text-decoration:none;font-size:12px;font-weight:700;">📘 Facebook</a></td>
      <td style="color:#333;">•</td>
      <td style="padding:0 8px;"><a href="https://www.linkedin.com/company/TEDxAmman/" style="color:#e62b1e;text-decoration:none;font-size:12px;font-weight:700;">💼 LinkedIn</a></td>
      <td style="color:#333;">•</td>
      <td style="padding:0 8px;"><a href="https://TEDxAmman.org" style="color:#e62b1e;text-decoration:none;font-size:12px;font-weight:700;">🌐 Website</a></td>
    </tr></table>
    <div style="border-top:1px solid rgba(255,255,255,0.04);padding-top:12px;">
      <p style="margin:0;font-size:10px;color:#444;">© ${new Date().getFullYear()} TEDxAmman · Independently organized under license from TED</p>
    </div>
  </td></tr>
  <tr><td style="background:#e62b1e;height:5px;"></td></tr>
</table>
</td></tr></table>
</body></html>
        `,
        attachments: [
          {
            filename: `TEDxAmman_Ticket_${ticket.full_name.replace(/\s+/g, '_')}.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf'
          },
          {
            filename: 'qr_code.png',
            content: base64Data,
            encoding: 'base64' as const,
            cid: 'ticketQrCode0'
          }
        ]
      });

      // Log the event
      const { error: auditError } = await supabase.from('audit_logs').insert({
        action: 'RESEND_TICKET_EMAIL',
        entity_type: 'TICKET',
        entity_id: ticketId,
        admin_id: adminId,
        reason: 'Super Admin triggered resend',
        ip_address: event.headers['client-ip'] || 'unknown',
        user_agent: event.headers['user-agent'] || 'unknown'
      });
      if (auditError) throw new Error('Ticket email sent, but the audit record could not be written.');

      return { statusCode: 200, headers, body: JSON.stringify({ success: true, message: 'Ticket email resent successfully' }) };

    } else {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid action' }) };
    }

  } catch (error: any) {
    if (error instanceof AdminAuthorizationError) {
      return { statusCode: error.statusCode, headers, body: JSON.stringify({ error: error.statusCode === 500 ? 'Authentication is temporarily unavailable' : 'Unauthorized' }) };
    }
    console.error('Error in ticket action:', error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Internal server error', details: error.message }) };
  }
};
