import { formatJod, jodFils } from '../../src/utils/jod';
import { invoicePricing } from '../shared/invoice-pricing';
import { readAllPages } from '../shared/paginated-read';
import { TICKET_PRICES_JOD } from '../shared/ticket-checkout';
import { validatePromo } from '../shared/promo-validation';
import { escapeHtml } from '../shared/public-request';
import { canAccessAdminApi, canAccessAdminRoute } from '../../src/utils/admin-permissions';
import { AdminInputError, adminId, adminRecord, adminText, parseAdminBody } from '../shared/admin-input';
import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
// @ts-ignore
import PDFDocument from 'pdfkit';
import { sendSecureEmail, EMAIL_CONFIG } from '../shared/email-utils';
import { AdminAuthorizationError, verifyAdminRequest, getCorsHeaders } from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);


// Helper for immutable audit logs
const logAudit = async (
  adminId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  oldValue: any,
  newValue: any,
  reason: string,
  headers: any,
  adminNote?: string
) => {
  const { error } = await supabase.from('audit_logs').insert({
    admin_id: adminId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    old_value_json: oldValue || null,
    new_value_json: newValue || null,
    reason,
    admin_note: adminNote || null,
    ip_address: headers['client-ip'] || headers['x-forwarded-for'] || 'unknown',
    user_agent: headers['user-agent'] || 'unknown'
  });
  if (error) throw new Error(`Required audit logging failed: ${error.message}`);
};

const sendAdminAlert = async (subject: string, messageHtml: string) => {
  try {
    const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Amman' });
    const alertId = 'ALT-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const ADMIN_ALERT_EMAILS = EMAIL_CONFIG.ADMIN_ALERT_EMAILS;

    await sendSecureEmail({
      to: ADMIN_ALERT_EMAILS,
      from: `"TEDxAmman Alerts" <${EMAIL_CONFIG.SMTP_USER}>`,
      subject: `🚨 CRITICAL ALERT: ${subject}`,
      emailType: 'ADMIN_ALERT',
      skipBcc: false,
      skipLogging: true,
      html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Inter',Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;background-color:#050505;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;border:1px solid #222;box-shadow:0 20px 40px rgba(0,0,0,0.8);max-width:600px;width:100%;">

          <!-- Top Red Bar -->
          <tr><td style="background:#e62b1e;height:6px;border-top-left-radius:16px;border-top-right-radius:16px;box-shadow:0 0 20px rgba(230,43,30,0.5);"></td></tr>

          <!-- Header -->
          <tr>
            <td style="padding:30px 40px 20px;background-color:#0a0a0a;border-bottom:1px solid #1a1a1a;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-size:22px;font-weight:900;color:#e62b1e;letter-spacing:-0.5px;">TEDx</span><span style="font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">Amman</span>
                    <span style="display:inline-block;margin-left:8px;background:rgba(230,43,30,0.15);color:#e62b1e;font-size:9px;font-weight:800;padding:3px 8px;border-radius:4px;letter-spacing:1.5px;vertical-align:middle;">SYSTEM ALERT</span>
                  </td>
                  <td align="right" style="font-size:11px;color:#555;font-family:monospace;letter-spacing:0.5px;">
                    ${alertId}<br/>${timestamp}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Alert Icon + Title -->
          <tr>
            <td style="padding:35px 40px 20px;text-align:center;">
              <div style="width:56px;height:56px;margin:0 auto 16px;background:rgba(230,43,30,0.1);border:1px solid rgba(230,43,30,0.25);border-radius:14px;line-height:56px;font-size:28px;">🚨</div>
              <div style="font-size:10px;color:#e62b1e;font-weight:800;letter-spacing:3px;text-transform:uppercase;margin-bottom:8px;">Critical Alert</div>
              <h1 style="margin:0;font-size:22px;color:#ffffff;font-weight:800;letter-spacing:-0.3px;line-height:1.3;">${subject}</h1>
            </td>
          </tr>

          <!-- Perforation -->
          <tr>
            <td style="padding:0 30px;">
              <div style="border-top:2px dashed #2a2a2a;"></div>
            </td>
          </tr>

          <!-- Alert Details -->
          <tr>
            <td style="padding:25px 40px 35px;">
              <div style="background:rgba(230,43,30,0.04);border:1px solid rgba(230,43,30,0.15);border-left:4px solid #e62b1e;border-radius:0 10px 10px 0;padding:20px 24px;">
                <div style="font-size:14px;color:#d0d0d0;line-height:1.7;">
                  ${messageHtml}
                </div>
              </div>
            </td>
          </tr>

          <!-- Action Required Notice -->
          <tr>
            <td style="padding:0 40px 30px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);border-radius:10px;">
                <tr>
                  <td style="padding:14px 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td width="30" valign="top" style="font-size:16px;">⚡</td>
                        <td style="font-size:12px;color:#a0a0a0;line-height:1.5;">
                          <strong style="color:#ffffff;">Action may be required.</strong> Review this alert in the
                          <a href="https://TEDxAmman.org/admin/audit-logs" style="color:#e62b1e;text-decoration:none;font-weight:600;">Admin Panel → System Logs</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#0a0a0a;padding:24px 40px;border-bottom-left-radius:16px;border-bottom-right-radius:16px;border-top:1px solid #1a1a1a;text-align:center;">
              <p style="margin:0 0 8px;font-size:11px;color:#4b4b4b;">Automated alert from TEDxAmman Ticketing System</p>
              <p style="margin:0;font-size:10px;color:#333;">© ${new Date().getFullYear()} TEDxAmman · Roman Theater, Amman · TEDxAmman.org</p>
            </td>
          </tr>

          <!-- Bottom Red Bar -->
          <tr><td style="background:#e62b1e;height:4px;border-bottom-left-radius:16px;border-bottom-right-radius:16px;"></td></tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `
    });
  } catch (err) {
    console.error('Failed to send admin alert email', err);
  }
};

// Helper to build an attendee timeline from ticket data, audit logs, and email logs
function buildTimeline(ticket: any, auditLogs: any[], emailLogs: any[], contactMsgs: any[] = []): any[] {
  const events: any[] = [];

  // Registration created
  if (ticket.created_at) {
    events.push({
      time: ticket.created_at,
      icon: 'ticket',
      title: 'Ticket Created',
      description: ticket.created_by_admin?.username
        ? `Issued by ${ticket.created_by_admin.username} (${ticket.issue_type || 'manual'})`
        : `Online purchase (${ticket.ticket_type})`,
      type: 'info'
    });
  }

  // Payment
  if (ticket.orders?.paid_at && ticket.orders?.payment_status === 'PAID') {
    events.push({
      time: ticket.orders.paid_at,
      icon: 'payment',
      title: 'Payment Completed',
      description: `${ticket.orders.net_amount || 0} JOD via ${ticket.orders.payment_method || 'N/A'}`,
      type: 'success'
    });
  } else if (ticket.payment_status === 'WAIVED') {
    events.push({
      time: ticket.created_at,
      icon: 'gift',
      title: 'Payment Waived',
      description: `Ticket issued as ${ticket.issue_type || 'gifted'} - no payment required`,
      type: 'info'
    });
  }

  // Promo code applied
  if (ticket.orders?.promo_codes?.code) {
    events.push({
      time: ticket.created_at,
      icon: 'promo',
      title: 'Promo Code Applied',
      description: `Code "${ticket.orders.promo_codes.code}" - ${ticket.orders.promo_codes.discount_type === 'percentage' ? ticket.orders.promo_codes.discount_value + '%' : ticket.orders.promo_codes.discount_value + ' JOD'} off`,
      type: 'info'
    });
  }

  // Ticket emailed
  if (ticket.emailed_at) {
    events.push({
      time: ticket.emailed_at,
      icon: 'email',
      title: 'Ticket Emailed',
      description: `Sent to ${ticket.email}`,
      type: 'info'
    });
  }

  // Scanned
  if (ticket.scanned_at) {
    events.push({
      time: ticket.scanned_at,
      icon: 'scan',
      title: 'Ticket Scanned',
      description: ticket.scanned_by_admin?.username
        ? `Scanned by ${ticket.scanned_by_admin.username}`
        : 'Scanned at gate',
      type: 'success'
    });
  }

  // Cancelled
  if (ticket.cancelled_at) {
    events.push({
      time: ticket.cancelled_at,
      icon: 'cancel',
      title: 'Ticket Cancelled',
      description: ticket.cancelled_by_admin?.username
        ? `Cancelled by ${ticket.cancelled_by_admin.username}${ticket.cancel_reason ? ': ' + ticket.cancel_reason : ''}`
        : 'Cancelled',
      type: 'error'
    });
  }

  // Add audit log events
  auditLogs.forEach(log => {
    events.push({
      time: log.created_at,
      icon: 'admin',
      title: log.action?.replace(/_/g, ' ') || 'Admin Action',
      description: `${log.admin?.username || 'System'}${log.reason ? ': ' + log.reason : ''}`,
      type: log.action?.includes('CANCEL') || log.action?.includes('VOID') ? 'error' : 'info'
    });
  });

  // Email Logs
  emailLogs.forEach(log => {
    // Avoid duplicating the ticket emailed event if the timestamps are identical
    if (ticket.emailed_at && Math.abs(new Date(ticket.emailed_at).getTime() - new Date(log.created_at).getTime()) < 5000) return;
    events.push({
      time: log.created_at,
      icon: 'email',
      title: `Email Sent: ${log.subject || 'Notification'}`,
      description: `Delivery status: ${log.status || 'success'}`,
      type: log.status === 'error' || log.status === 'failed' ? 'error' : 'info'
    });
  });

  // Contact Messages
  contactMsgs.forEach(msg => {
    events.push({
      time: msg.created_at,
      icon: 'mail',
      title: `Contact Message Submitted: ${msg.subject || 'Support Request'}`,
      description: `Status: ${msg.status || 'New'}`,
      type: 'info'
    });
  });

  // Sort by time descending
  events.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

  return events;
}

// =======================================================================
// Invoice PDF Generator - Premium TEDxAmman Branded
// =======================================================================
async function generateInvoicePDF(invoice: any): Promise<Buffer> {
  // Generate QR code for verification
  const verifyUrl = `https://TEDxAmman.org/admin/invoices?id=${invoice.id}`;
  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 80, margin: 0, color: { dark: '#111111', light: '#ffffff' } });
  } catch (e) { /* QR generation failed, skip */ }

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 36, bufferPages: false });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;
    const H = doc.page.height;
    const M = 36;
    const PW = W - M * 2;
    const R = W - M;
    const RED = '#e62b1e';
    const DARK = '#111111';
    const CHARCOAL = '#1f2937';
    const MID = '#4b5563';
    const LIGHT = '#9ca3af';
    const BORDER = '#e5e7eb';
    const CARD_BG = '#f9fafb';

    const isPaid = invoice.invoice_status === 'PAID';
    const isCancelled = invoice.invoice_status === 'CANCELLED' || invoice.invoice_status === 'VOIDED';
    const total = Number(invoice.amount || 0);
    const amountPaid = isPaid ? total : 0;

    // Helper: format number with commas
    const fmt = formatJod;

    // Helper: format date safely
    const fmtDate = (d: any) => {
      if (!d) return 'N/A';
      const date = new Date(d);
      if (isNaN(date.getTime())) return 'N/A';
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    // ── HEADER - Dark band with logo + INVOICE title ──
    doc.rect(0, 0, W, 80).fill(DARK);
    doc.rect(0, 80, W, 3).fill(RED);

    doc.fontSize(20).font('Helvetica-Bold').fillColor(RED).text('TEDx', M, 18, { continued: true });
    doc.fillColor('#ffffff').text('Amman');
    doc.fontSize(8).fillColor('#9ca3af').font('Helvetica').text('TEDxAmman 2027  \u2014  Roman Theater, Amman', M, 42);
    doc.fontSize(7).fillColor('#6b7280').text('Where Ideas Meet History  \u2014  Independently organized TED event', M, 54);

    doc.fontSize(24).fillColor('#ffffff').font('Helvetica-Bold').text('INVOICE', 350, 16, { width: R - 350, align: 'right' });
    doc.fontSize(10).fillColor(RED).font('Helvetica-Bold').text(invoice.invoice_number || 'INV-0000', 350, 45, { width: R - 350, align: 'right' });

    // Status badge
    const statusText = invoice.invoice_status || 'ISSUED';
    const badgeColor = isPaid ? '#22c55e' : isCancelled ? '#ef4444' : '#3b82f6';
    const badgeW = doc.widthOfString(statusText) + 16;
    const badgeX = R - badgeW;
    doc.roundedRect(badgeX, 60, badgeW, 16, 8).fill(badgeColor);
    doc.fontSize(7).fillColor('#ffffff').font('Helvetica-Bold').text(statusText, badgeX, 64, { width: badgeW, align: 'center' });

    // ── METADATA ROW - 4 cards ──
    let y = 92;
    const metaW = (PW - 12) / 4;
    const metaItems = [
      { label: 'INVOICE DATE', value: fmtDate(invoice.generated_at) },
      { label: isPaid ? 'PAID ON' : 'DUE DATE', value: isPaid && invoice.paid_at ? fmtDate(invoice.paid_at) : (invoice.due_date ? fmtDate(invoice.due_date) : 'Upon Receipt') },
      { label: 'CURRENCY', value: invoice.currency || 'JOD' },
      { label: 'ORDER REF', value: invoice.order_id ? invoice.order_id.substring(0, 12) + '\u2026' : 'Standalone' },
    ];
    metaItems.forEach((item, i) => {
      const x = M + i * (metaW + 4);
      doc.roundedRect(x, y, metaW, 32, 3).fillAndStroke(CARD_BG, BORDER);
      doc.fontSize(5.5).fillColor(LIGHT).font('Helvetica-Bold').text(item.label, x + 6, y + 5);
      doc.fontSize(8).fillColor(CHARCOAL).font('Helvetica-Bold').text(item.value, x + 6, y + 16, { width: metaW - 12 });
    });

    // ── BILL TO / FROM ──
    y = 133;
    const cardW = (PW - 12) / 2;

    doc.roundedRect(M, y, cardW, 72, 4).fillAndStroke(CARD_BG, BORDER);
    doc.fontSize(5.5).fillColor(RED).font('Helvetica-Bold').text('BILL TO', M + 8, y + 6);
    doc.fontSize(10).fillColor(DARK).font('Helvetica-Bold').text(
      (invoice.company_name || invoice.buyer_name || 'N/A').substring(0, 40), M + 8, y + 16
    );
    let bY = y + 30;
    if (invoice.company_name && invoice.buyer_name) {
      doc.fontSize(7.5).fillColor(MID).font('Helvetica').text('Attn: ' + invoice.buyer_name, M + 8, bY); bY += 10;
    }
    if (invoice.buyer_email) {
      doc.fontSize(7).fillColor(LIGHT).font('Helvetica').text(invoice.buyer_email, M + 8, bY); bY += 9;
    }
    if (invoice.buyer_phone) {
      doc.fontSize(7).fillColor(LIGHT).font('Helvetica').text(invoice.buyer_phone, M + 8, bY); bY += 9;
    }
    if (invoice.company_address) {
      doc.fontSize(7).fillColor(LIGHT).font('Helvetica').text(invoice.company_address.substring(0, 50), M + 8, bY);
    }

    const fX = M + cardW + 12;
    doc.roundedRect(fX, y, cardW, 72, 4).fillAndStroke(CARD_BG, BORDER);
    doc.fontSize(5.5).fillColor(RED).font('Helvetica-Bold').text('FROM', fX + 8, y + 6);
    doc.fontSize(10).fillColor(DARK).font('Helvetica-Bold').text('TEDxAmman', fX + 8, y + 16);
    doc.fontSize(7.5).fillColor(MID).font('Helvetica').text('TEDxAmman 2027 Organizing Team', fX + 8, y + 30);
    doc.fontSize(7).fillColor(LIGHT).text('team-management@TEDxAmman.org', fX + 8, y + 41);
    doc.fontSize(7).fillColor(LIGHT).text('www.TEDxAmman.org', fX + 8, y + 51);
    doc.fontSize(7).fillColor(LIGHT).text('Amman, Jordan', fX + 8, y + 61);

    // ── LINE ITEMS TABLE ──
    y = 215;
    const recordedSubtotal = Number(invoice.subtotal) || (jodFils(total) + jodFils(invoice.discount_amount || 0) - jodFils(invoice.tax_amount || 0)) / 1000;
    const legacyQuantity = Number(invoice.ticket_qty) || 1;
    const subtotalFils = jodFils(recordedSubtotal);
    const lineItems: any[] = Array.isArray(invoice.line_items) && invoice.line_items.length > 0
      ? invoice.line_items
      : [{ description: invoice.ticket_type ? invoice.ticket_type + ' \u2014 TEDxAmman 2027' : 'TEDxAmman 2027 Ticket', qty: legacyQuantity, unitPrice: subtotalFils % legacyQuantity === 0 ? subtotalFils / legacyQuantity / 1000 : null, total: recordedSubtotal }];

    doc.rect(M, y, PW, 18).fill(DARK);
    doc.fontSize(6).fillColor('#ffffff').font('Helvetica-Bold');
    doc.text('#', M + 6, y + 6, { width: 16 });
    doc.text('ITEM DESCRIPTION', M + 22, y + 6, { width: 220 });
    doc.text('QTY', 310, y + 6, { width: 35, align: 'center' });
    doc.text('UNIT PRICE', 345, y + 6, { width: 65, align: 'right' });
    doc.text('DISCOUNT', 410, y + 6, { width: 55, align: 'right' });
    doc.text('TOTAL', 465, y + 6, { width: R - 465 - 6, align: 'right' });
    y += 18;

    const itemDiscount = lineItems.length === 1 ? Number(invoice.discount_amount || 0) : 0;
    lineItems.forEach((item: any, i: number) => {
      const bg = i % 2 === 0 ? '#ffffff' : '#f9fafb';
      doc.rect(M, y, PW, 18).fill(bg);
      doc.rect(M, y + 18, PW, 0.5).fill(BORDER);
      doc.fontSize(7.5).fillColor(CHARCOAL).font('Helvetica');
      doc.text(String(i + 1), M + 6, y + 5, { width: 16 });
      doc.font('Helvetica-Bold').text((item.description || '').substring(0, 55), M + 22, y + 5, { width: 220 });
      doc.font('Helvetica').text(String(item.qty || 1), 310, y + 5, { width: 35, align: 'center' });
      doc.text(item.unitPrice == null ? '—' : fmt(item.unitPrice), 345, y + 5, { width: 65, align: 'right' });
      doc.fillColor(itemDiscount > 0 && i === 0 ? RED : LIGHT).text(
        itemDiscount > 0 && i === 0 ? '-' + fmt(itemDiscount) : '\u2014', 410, y + 5, { width: 55, align: 'right' }
      );
      doc.fillColor(CHARCOAL).font('Helvetica-Bold').text(fmt(Number(item.total || 0)), 465, y + 5, { width: R - 465 - 6, align: 'right' });
      y += 18;
    });

    // ── PAYMENT BREAKDOWN - Right-aligned totals card ──
    const totalsY = y + 6;
    const totalsX = 340;
    const totalsCardW = R - totalsX;
    let tY = totalsY + 6;
    const totalsH = isPaid ? 105 : 82;

    doc.roundedRect(totalsX, totalsY, totalsCardW, totalsH, 4).fillAndStroke(CARD_BG, BORDER);

    const subtotal = recordedSubtotal;
    const discount = Number(invoice.discount_amount || 0);
    const tax = Number(invoice.tax_amount || 0);

    doc.fontSize(7.5).fillColor(MID).font('Helvetica').text('Subtotal', totalsX + 8, tY, { width: 80 });
    doc.fillColor(CHARCOAL).text(fmt(subtotal) + ' JOD', totalsX + 90, tY, { width: totalsCardW - 98, align: 'right' }); tY += 14;

    if (discount > 0) {
      doc.fillColor(MID).text(invoice.discount_description || 'Discount', totalsX + 8, tY, { width: 80 });
      doc.fillColor(RED).font('Helvetica-Bold').text('-' + fmt(discount) + ' JOD', totalsX + 90, tY, { width: totalsCardW - 98, align: 'right' }); tY += 14;
    }

    if (tax > 0) {
      doc.fillColor(MID).font('Helvetica').text('Tax / Fees', totalsX + 8, tY, { width: 80 });
      doc.fillColor(CHARCOAL).text(fmt(tax) + ' JOD', totalsX + 90, tY, { width: totalsCardW - 98, align: 'right' }); tY += 14;
    }

    doc.moveTo(totalsX + 8, tY).lineTo(R - 8, tY).strokeColor(BORDER).lineWidth(0.5).stroke(); tY += 6;

    doc.fontSize(8.5).fillColor(CHARCOAL).font('Helvetica-Bold').text('Total', totalsX + 8, tY, { width: 80 });
    doc.text(fmt(total) + ' JOD', totalsX + 90, tY, { width: totalsCardW - 98, align: 'right' }); tY += 14;

    if (isPaid) {
      doc.fontSize(7.5).fillColor('#22c55e').font('Helvetica-Bold').text('Amount Paid', totalsX + 8, tY, { width: 80 });
      doc.text(fmt(amountPaid) + ' JOD', totalsX + 90, tY, { width: totalsCardW - 98, align: 'right' }); tY += 14;
    }

    tY += 2;
    const dueLabel = isPaid ? 'BALANCE DUE' : 'TOTAL DUE';
    const dueAmount = isPaid || isCancelled ? 0 : total;
    const dueBarColor = isPaid ? '#22c55e' : RED;
    doc.roundedRect(totalsX + 4, tY - 2, totalsCardW - 8, 22, 3).fill(dueBarColor);
    doc.fontSize(8).fillColor('#ffffff').font('Helvetica-Bold').text(dueLabel, totalsX + 12, tY + 4, { width: 90 });
    doc.fontSize(11).text(fmt(dueAmount) + ' JOD', totalsX + 90, tY + 1, { width: totalsCardW - 102, align: 'right' });

    // ── LEFT SIDE: NOTES & DISCOUNT (beside totals) ──
    let leftY = totalsY;
    const leftW = totalsX - M - 10;

    if (discount > 0 && invoice.discount_description) {
      doc.fontSize(5.5).fillColor(RED).font('Helvetica-Bold').text('DISCOUNT APPLIED', M, leftY);
      doc.fontSize(7).fillColor(MID).font('Helvetica').text(invoice.discount_description + ': -' + fmt(discount) + ' JOD', M, leftY + 10, { width: leftW });
      leftY += 28;
    }

    if (invoice.notes) {
      const noteText = isPaid
        ? invoice.notes.replace(/please\s+pay/gi, 'Payment received').replace(/please\s+paid/gi, 'Payment received')
        : invoice.notes;
      doc.fontSize(5.5).fillColor(RED).font('Helvetica-Bold').text('NOTES', M, leftY);
      doc.fontSize(7).fillColor(MID).font('Helvetica').text(noteText, M, leftY + 10, { width: leftW });
    }

    // ── TICKET ISSUANCE STATUS ──
    y = totalsY + totalsH + 10;
    doc.roundedRect(M, y, PW, 38, 4).fillAndStroke(CARD_BG, BORDER);
    doc.fontSize(5.5).fillColor(RED).font('Helvetica-Bold').text('TICKET STATUS', M + 8, y + 5);

    const ticketFields = [
      { label: 'Tickets', value: String(invoice.ticket_qty || lineItems.reduce((s: number, li: any) => s + (li.qty || 1), 0)) },
      { label: 'Type', value: invoice.ticket_type || 'General' },
      { label: 'Generated', value: isCancelled ? 'Cancelled' : isPaid ? 'Yes' : 'Pending Payment' },
      { label: 'Mode', value: invoice.order_id ? 'Invoice + Ticket' : 'Invoice Only' },
    ];
    const tfW = (PW - 16) / 4;
    ticketFields.forEach((tf, i) => {
      const tx = M + 8 + i * tfW;
      doc.fontSize(5.5).fillColor(LIGHT).font('Helvetica-Bold').text(tf.label, tx, y + 16);
      doc.fontSize(7.5).fillColor(CHARCOAL).font('Helvetica-Bold').text(tf.value, tx, y + 25, { width: tfW - 4 });
    });

    // ── PAYMENT INSTRUCTIONS / PAYMENT CONFIRMATION ──
    y += 48;
    const payInst = invoice.payment_instructions || 'Bank Transfer to TEDxAmman. Please include the invoice number in your transfer description. For payment confirmation: team-management@TEDxAmman.org';

    if (!isPaid && !isCancelled) {
      doc.roundedRect(M, y, PW * 0.65, 48, 4).fillAndStroke('#fffbeb', '#fbbf24');
      doc.fontSize(5.5).fillColor('#92400e').font('Helvetica-Bold').text('PAYMENT INSTRUCTIONS', M + 8, y + 6);
      doc.fontSize(7).fillColor('#78350f').font('Helvetica').text(payInst, M + 8, y + 16, { width: PW * 0.65 - 16 });
    } else if (isPaid) {
      doc.roundedRect(M, y, PW * 0.65, 28, 4).fillAndStroke('#f0fdf4', '#86efac');
      doc.fontSize(5.5).fillColor('#166534').font('Helvetica-Bold').text('PAYMENT STATUS', M + 8, y + 6);
      const paidMsg = 'Payment received. No outstanding balance.' + (invoice.payment_method ? ' Method: ' + invoice.payment_method : '') + (invoice.payment_reference ? ' Ref: ' + invoice.payment_reference : '');
      doc.fontSize(7).fillColor('#15803d').font('Helvetica-Bold').text(paidMsg, M + 8, y + 16, { width: PW * 0.65 - 16 });
    }

    // QR Code
    if (qrDataUrl) {
      const qrX = M + PW * 0.65 + 12;
      const qrBoxW = PW * 0.35 - 12;
      const qrBoxH = isPaid ? 28 : 48;
      doc.roundedRect(qrX, y, qrBoxW, qrBoxH, 4).fillAndStroke(CARD_BG, BORDER);
      try {
        const qrImgData = qrDataUrl.replace(/^data:image\/png;base64,/, '');
        const qrBuffer = Buffer.from(qrImgData, 'base64');
        const qrImgSize = qrBoxH - 16;
        doc.image(qrBuffer, qrX + 6, y + 8, { width: qrImgSize, height: qrImgSize });
        doc.fontSize(5.5).fillColor(MID).font('Helvetica').text('Scan to verify', qrX + qrImgSize + 10, y + 10, { width: qrBoxW - qrImgSize - 20 });
        doc.fontSize(5).fillColor(LIGHT).text('invoice status', qrX + qrImgSize + 10, y + 18);
      } catch (e) { /* skip QR errors */ }
    }

    // ── FOOTER ──
    const footerY = H - 42;
    doc.rect(0, footerY - 8, W, 1).fill(RED);
    doc.fontSize(6.5).fillColor(RED).font('Helvetica-Bold').text('TEDxAmman 2027', M, footerY, { continued: true });
    doc.fillColor(LIGHT).font('Helvetica').text('  \u00B7  Where Ideas Meet History  \u00B7  Roman Theater, Amman');
    doc.fontSize(5.5).fillColor('#9ca3af').font('Helvetica').text('www.TEDxAmman.org  \u00B7  team-management@TEDxAmman.org  \u00B7  instagram.com/tedx_amman', M, footerY + 11);
    doc.fontSize(5).fillColor('#d1d5db').text('This invoice was generated electronically by the TEDxAmman Admin Panel. TEDx is a program of TED.', M, footerY + 21);

    doc.end();
  });
}

function generateInvoiceEmailHTML(invoice: any): string {
  const total = Number(invoice.amount || 0);
  const isPaid = invoice.invoice_status === 'PAID';
  const isCancelled = invoice.invoice_status === 'CANCELLED' || invoice.invoice_status === 'VOIDED';
  const dueDate = invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Upon Receipt';
  const invoiceDate = invoice.generated_at ? new Date(invoice.generated_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const buyerName = escapeHtml(invoice.buyer_name || invoice.company_name || 'Valued Client');
  const companyName = invoice.company_name ? escapeHtml(invoice.company_name) : buyerName;
  const fmt = formatJod;

  const statusColor = isPaid ? '#22c55e' : isCancelled ? '#ef4444' : '#e62b1e';
  const statusText = isPaid ? 'PAID' : isCancelled ? 'CANCELLED' : (invoice.invoice_status || 'ISSUED');
  const balanceDue = isPaid || isCancelled ? 0 : total;

  // Status-aware message
  const statusMessage = isPaid
    ? `Thank you for your payment. This invoice has been <strong style="color:#22c55e;">fully paid</strong>. No further action is required.`
    : isCancelled
      ? `This invoice has been <strong style="color:#ef4444;">cancelled</strong>. No payment is required.`
      : `Please find your invoice attached as a PDF document. The total amount due is <strong style="color:#e62b1e;">${fmt(total)} JOD</strong>.`;

  // Notes (auto-correct "please pay" on paid invoices)
  let notesHtml = '';
  if (invoice.notes) {
    const noteText = isPaid
      ? invoice.notes.replace(/please\s+pay/gi, 'Payment received').replace(/please\s+paid/gi, 'Payment received')
      : invoice.notes;
    notesHtml = `
              <tr>
                <td style="padding:0 40px 25px;">
                  <div style="background:rgba(230,43,30,0.04);border:1px solid rgba(230,43,30,0.15);border-left:4px solid #e62b1e;border-radius:0 10px 10px 0;padding:16px 20px;">
                    <div style="font-size:10px;color:#e62b1e;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:6px;">Notes</div>
                    <p style="margin:0;font-size:13px;color:#a0a0a0;line-height:1.6;font-style:italic;">${escapeHtml(noteText)}</p>
                  </div>
                </td>
              </tr>`;
  }

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Inter',Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;background-color:#050505;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;border:1px solid #222;box-shadow:0 20px 40px rgba(0,0,0,0.8);max-width:600px;width:100%;">

          <!-- Top Red Bar -->
          <tr><td style="background:#e62b1e;height:6px;border-top-left-radius:16px;border-top-right-radius:16px;box-shadow:0 0 15px rgba(230,43,30,0.6);"></td></tr>

          <!-- Header -->
          <tr>
            <td style="padding:30px 40px 20px;background-color:#0a0a0a;border-bottom:1px solid #1a1a1a;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-size:22px;font-weight:900;color:#e62b1e;letter-spacing:-0.5px;">TEDx</span><span style="font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">Amman</span>
                    <span style="display:inline-block;margin-left:8px;background:rgba(230,43,30,0.15);color:#e62b1e;font-size:9px;font-weight:800;padding:3px 8px;border-radius:4px;letter-spacing:1.5px;vertical-align:middle;">FINANCE</span>
                  </td>
                  <td align="right" style="font-size:11px;color:#555;font-family:monospace;">
                    ${invoiceDate}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Invoice Badge + Number -->
          <tr>
            <td style="padding:35px 40px 20px;text-align:center;">
              <div style="display:inline-block;background:rgba(230,43,30,0.08);border:1px solid rgba(230,43,30,0.2);border-radius:6px;padding:4px 14px;margin-bottom:12px;">
                <span style="font-size:10px;color:#e62b1e;font-weight:800;letter-spacing:3px;text-transform:uppercase;">Invoice</span>
              </div>
              <h1 style="margin:8px 0 12px;font-size:28px;color:#ffffff;font-weight:900;letter-spacing:-0.5px;">${escapeHtml(invoice.invoice_number)}</h1>
              <div style="display:inline-block;background:${statusColor};color:#ffffff;font-size:10px;font-weight:800;padding:4px 14px;border-radius:20px;letter-spacing:1.5px;text-transform:uppercase;">${escapeHtml(statusText)}</div>
            </td>
          </tr>

          <!-- Perforation -->
          <tr><td style="padding:0 30px;"><div style="border-top:2px dashed #2a2a2a;"></div></td></tr>

          <!-- Invoice Details Card -->
          <tr>
            <td style="padding:25px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:16px 20px;border-bottom:1px solid #2a2a2a;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Bill To</td>
                        <td align="right" style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">From</td>
                      </tr>
                      <tr>
                        <td style="font-size:15px;color:#ffffff;font-weight:700;padding-top:4px;">${companyName}</td>
                        <td align="right" style="font-size:15px;color:#ffffff;font-weight:700;padding-top:4px;">TEDxAmman</td>
                      </tr>
                      ${invoice.buyer_email ? `<tr><td style="font-size:12px;color:#6b7280;padding-top:2px;">${escapeHtml(invoice.buyer_email)}</td><td align="right" style="font-size:12px;color:#6b7280;padding-top:2px;">team-management@TEDxAmman.org</td></tr>` : ''}
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td width="50%" style="font-size:11px;color:#6b7280;">Due Date</td>
                        <td width="50%" align="right" style="font-size:11px;color:#6b7280;">Currency</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#ffffff;font-weight:600;padding-top:2px;">${isPaid ? 'Paid' : dueDate}</td>
                        <td align="right" style="font-size:13px;color:#ffffff;font-weight:600;padding-top:2px;">${escapeHtml(invoice.currency || 'JOD')}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Amount Due / Balance Card -->
          <tr>
            <td style="padding:0 40px 25px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:${isPaid ? 'rgba(34,197,94,0.08)' : 'rgba(230,43,30,0.08)'};border:1px solid ${isPaid ? 'rgba(34,197,94,0.2)' : 'rgba(230,43,30,0.2)'};border-radius:12px;">
                <tr>
                  <td style="padding:20px;text-align:center;">
                    <div style="font-size:10px;color:${statusColor};font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:6px;">${isPaid ? 'Amount Paid' : isCancelled ? 'Cancelled' : 'Total Due'}</div>
                    <div style="font-size:32px;color:${statusColor};font-weight:900;letter-spacing:-1px;">${fmt(isPaid ? total : balanceDue)} JOD</div>
                    ${isPaid ? '<div style="font-size:12px;color:#22c55e;margin-top:4px;font-weight:600;">✓ Balance Due: 0.000 JOD</div>' : ''}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Message -->
          <tr>
            <td style="padding:0 40px 25px;">
              <p style="color:#e0e0e0;font-size:15px;line-height:1.6;margin:0 0 12px;">Dear ${buyerName},</p>
              <p style="color:#a0a0a0;font-size:14px;line-height:1.7;margin:0;">${statusMessage}</p>
            </td>
          </tr>

          <!-- Notes (conditional) -->
          ${notesHtml}

          <!-- Payment Instructions (unpaid only) -->
          ${!isPaid && !isCancelled ? `
          <tr>
            <td style="padding:0 40px 25px;">
              <div style="background:rgba(251,191,36,0.06);border:1px solid rgba(251,191,36,0.2);border-left:4px solid #fbbf24;border-radius:0 10px 10px 0;padding:16px 20px;">
                <div style="font-size:10px;color:#fbbf24;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:6px;">Payment Instructions</div>
                <p style="margin:0;font-size:13px;color:#a0a0a0;line-height:1.6;">${escapeHtml(invoice.payment_instructions || 'Bank Transfer to TEDxAmman. Please include the invoice number in your transfer description.')}</p>
              </div>
            </td>
          </tr>` : ''}

          <!-- CTA -->
          <tr>
            <td style="padding:0 40px 30px;text-align:center;">
              <p style="color:#a0a0a0;font-size:13px;margin:0 0 15px;">The full invoice PDF is attached to this email.</p>
              <a href="mailto:team-management@TEDxAmman.org?subject=Invoice%20${encodeURIComponent(invoice.invoice_number)}" style="display:inline-block;background:#e62b1e;color:#ffffff;font-size:13px;font-weight:700;padding:12px 32px;border-radius:8px;text-decoration:none;letter-spacing:0.5px;box-shadow:0 4px 14px rgba(230,43,30,0.3);">Contact Finance Team</a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#0a0a0a;padding:30px 40px;border-bottom-left-radius:16px;border-bottom-right-radius:16px;border-top:1px solid #1a1a1a;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding-bottom:15px;">
                    <span style="font-size:18px;font-weight:900;color:#e62b1e;">TEDx</span><span style="font-size:18px;font-weight:900;color:#ffffff;">Amman</span>
                    <p style="margin:4px 0 0;font-size:10px;color:#555;letter-spacing:2px;text-transform:uppercase;">Where Ideas Meet History</p>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom:12px;">
                    <a href="https://www.instagram.com/tedx_amman" style="color:#e62b1e;text-decoration:none;font-size:12px;margin:0 8px;">Instagram</a>
                    <span style="color:#333;">|</span>
                    <a href="https://www.facebook.com/TEDxAmman/" style="color:#e62b1e;text-decoration:none;font-size:12px;margin:0 8px;">Facebook</a>
                    <span style="color:#333;">|</span>
                    <a href="https://TEDxAmman.org" style="color:#e62b1e;text-decoration:none;font-size:12px;margin:0 8px;">Website</a>
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <p style="margin:0;font-size:10px;color:#444;">© ${new Date().getFullYear()} TEDxAmman · Roman Theater, Amman, Jordan</p>
                    <p style="margin:4px 0 0;font-size:9px;color:#333;">This event is independently organized under license from TED.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Bottom Red Bar -->
          <tr><td style="background:#e62b1e;height:4px;border-bottom-left-radius:16px;border-bottom-right-radius:16px;"></td></tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const handler: Handler = async (event) => {
  const HEADERS = getCorsHeaders(event, 'GET, POST, PUT, DELETE, OPTIONS');

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: 'OK' };
  }

  let adminUser;
  try {
    adminUser = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      supabase,
      ['Super Admin', 'Read-only Viewer', 'Ticketing Manager', 'Content Manager', 'Communications Lead'],
    );
  } catch (err) {
    const statusCode = err instanceof AdminAuthorizationError ? err.statusCode : 500;
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: statusCode === 500 ? 'Authentication is temporarily unavailable' : 'Unauthorized' }) };
  }

  const pathParts = event.path.split('/');
  // Find the index of 'admin-api' in the path
  const apiIndex = pathParts.findIndex(p => p === 'admin-api');
  const actionPath = apiIndex >= 0 && apiIndex + 1 < pathParts.length
    ? pathParts.slice(apiIndex + 1).join('/') // e.g. "ticket-detail/UUID" or "stats"
    : pathParts[pathParts.length - 1];
  const parts = actionPath.split('/');
  const action = parts[0];
  const id = parts[1];

  if (!canAccessAdminApi(adminUser.role, event.httpMethod, action, adminUser.pageAccess)) {
    return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
  }

  try {
    if (event.body && event.httpMethod !== 'GET') event = { ...event, body: JSON.stringify(adminRecord(parseAdminBody(event.body, event.isBase64Encoded))), isBase64Encoded: false };
    // =======================================================================
    // Contact Messages API
    // =======================================================================
    if (event.httpMethod === 'GET' && action === 'contact-messages' && !id) {
      if (!['Super Admin', 'Communications Lead'].includes(adminUser.role)) {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }
      const { data, error } = await readAllPages((from,to) => supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).order('id').range(from,to));
      if (error) return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: error.message }) };
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    if (event.httpMethod === 'PATCH' && action === 'contact-messages' && id && id !== 'bulk') {
      const body = adminRecord(parseAdminBody(event.body,event.isBase64Encoded));
      if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
        || !['new','unread','in_progress','pending','replied','resolved','spam'].includes(String(body.status))
        || typeof body.previousStatus !== 'string') return {statusCode:400,headers:HEADERS,body:JSON.stringify({error:'Invalid message status update'})};
      const {data,error} = await supabase.rpc('admin_contact_status',{p_id:id,p_admin:adminUser.id,p_status:body.status,p_previous:body.previousStatus});
      if (error) return {statusCode:error.code === 'P0002' ? 404 : error.code === '22023' ? 409 : 503,headers:HEADERS,body:JSON.stringify({error:error.code === '22023' ? error.message : 'Unable to update message status. Refresh to check its current state.'})};
      return {statusCode:200,headers:HEADERS,body:JSON.stringify(data)};
    }

    if (event.httpMethod === 'DELETE' && action === 'contact-messages' && id === 'bulk') {
      if (adminUser.role !== 'Super Admin') return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      try {
        const { ids } = JSON.parse(event.body || '{}');
        if (!ids || !Array.isArray(ids) || ids.length === 0) {
          return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'No IDs provided' }) };
        }

        const { error } = await supabase.from('contact_messages').delete().in('id', ids);
        if (error) throw error;

        await logAudit(adminUser.id, 'BULK_DELETE_CONTACT_MESSAGES', 'contact_messages', 'multiple', null, { count: ids.length }, `Bulk deleted ${ids.length} contact messages`, event.headers);

        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
      } catch (err: any) {
        return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: err.message }) };
      }
    }

    if (event.httpMethod === 'DELETE' && action === 'contact-messages' && id && id !== 'bulk') {
      if (adminUser.role !== 'Super Admin') return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      const { data, error } = await supabase.from('contact_messages').delete().eq('id', id).select().single();
      if (error) return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: error.message }) };

      await logAudit(adminUser.id, 'DELETE_CONTACT_MESSAGE', 'contact_messages', id, data, null, 'Deleted contact message', event.headers);

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
    }

    // =======================================================================
    // GET /stats - Enhanced Dashboard Overview
    // =======================================================================
    if (event.httpMethod === 'GET' && action === 'stats') {
      // Query tickets - fall back to minimal columns if extended ones don't exist
      let ticketsData: any[] | null = null;
      let ticketsError: any = null;
      const ticketsResult = await readAllPages((from, to) => supabase.from('tickets').select('status, scan_status, issue_type, ticket_type, final_amount, payment_status, created_at').order('id').range(from, to));
      if (ticketsResult.error) {
        console.error('Stats: tickets full query failed:', ticketsResult.error.message);
        const fallback = await readAllPages((from, to) => supabase.from('tickets').select('status, scan_status, ticket_type, created_at').order('id').range(from, to));
        ticketsData = fallback.data;
        ticketsError = fallback.error;
        if (ticketsError) console.error('Stats: tickets fallback also failed:', ticketsError.message);
      } else {
        ticketsData = ticketsResult.data;
      }

      // Query orders - invoice_status may not exist if Phase 2 migration hasn't run
      let ordersData: any[] | null = null;
      let ordersError: any = null;
      const ordersResult = await readAllPages((from, to) => supabase.from('orders').select('net_amount, payment_status, payment_method, discount_amount, created_at, invoice_status').order('id').range(from, to));
      if (ordersResult.error) {
        console.error('Stats: orders full query failed:', ordersResult.error.message);
        const fallback = await readAllPages((from, to) => supabase.from('orders').select('net_amount, payment_status, payment_method, discount_amount, created_at').order('id').range(from, to));
        ordersData = fallback.data;
        ordersError = fallback.error;
        if (ordersError) console.error('Stats: orders fallback also failed:', ordersError.message);
      } else {
        ordersData = ordersResult.data;
      }

      // Query promo codes - current_uses/status may not exist in older schemas
      let promoData: any[] | null = null;
      let promoError: any = null;
      const promoResult = await readAllPages((from, to) => supabase.from('promo_codes').select('id, code, discount_type, discount_value, quantity_used, quantity_limit, status, current_uses').order('id').range(from, to));
      if (promoResult.error) {
        console.error('Stats: promo_codes full query failed:', promoResult.error.message);
        // Try without current_uses
        const fallback1 = await readAllPages((from, to) => supabase.from('promo_codes').select('id, code, discount_type, discount_value, quantity_used, quantity_limit, status').order('id').range(from, to));
        if (fallback1.error) {
          console.error('Stats: promo_codes fallback1 failed:', fallback1.error.message);
          // Try without status too
          const fallback2 = await readAllPages((from, to) => supabase.from('promo_codes').select('id, code, discount_type, discount_value, quantity_used, quantity_limit').order('id').range(from, to));
          promoData = fallback2.data;
          promoError = fallback2.error;
          if (promoError) console.error('Stats: promo_codes fallback2 also failed:', promoError.message);
        } else {
          promoData = fallback1.data;
        }
      } else {
        promoData = promoResult.data;
      }

      if (ticketsError || ordersError || promoError) {
        console.error('Stats: Final error state -', { ticketsError, ordersError, promoError });
        throw new Error(`Failed to fetch stats: tickets=${!!ticketsError}, orders=${!!ordersError}, promos=${!!promoError}`);
      }

      const tickets = ticketsData || [];
      const orders = ordersData || [];
      const promos = promoData || [];

      // Core stats
      const paidOrders = orders.filter((o: any) => o.payment_status === 'PAID');
      const totalRevenue = paidOrders.reduce((sum: number, o: any) => sum + (Number(o.net_amount) || 0), 0);

      // Revenue by ticket type - ONLY from PAID tickets (actual collected revenue)
      const revenueByTicketType: Record<string, { count: number, revenue: number }> = {};
      // Ticket value issued - face value of ALL valid tickets (including waived)
      const ticketValueByType: Record<string, { count: number, value: number }> = {};
      tickets.filter((t: any) => t.status === 'VALID').forEach((t: any) => {
        const type = t.ticket_type || 'Unknown';
        if (!ticketValueByType[type]) ticketValueByType[type] = { count: 0, value: 0 };
        ticketValueByType[type].count++;
        ticketValueByType[type].value += Number(t.final_amount ?? t.price_original ?? 0);

        // Only count as revenue if actually PAID
        if (t.payment_status === 'PAID') {
          if (!revenueByTicketType[type]) revenueByTicketType[type] = { count: 0, revenue: 0 };
          revenueByTicketType[type].count++;
          revenueByTicketType[type].revenue += Number(t.final_amount) || 0;
        }
      });

      // Revenue by payment method
      const revenueByPaymentMethod: Record<string, { count: number, revenue: number }> = {};
      paidOrders.forEach((o: any) => {
        const method = o.payment_method || 'unknown';
        if (!revenueByPaymentMethod[method]) revenueByPaymentMethod[method] = { count: 0, revenue: 0 };
        revenueByPaymentMethod[method].count++;
        revenueByPaymentMethod[method].revenue += Number(o.net_amount) || 0;
      });

      // Ticket type breakdown (count + scanned)
      const ticketTypeBreakdown: Record<string, { total: number, scanned: number, valid: number, cancelled: number }> = {};
      tickets.forEach((t: any) => {
        const type = t.ticket_type || 'Unknown';
        if (!ticketTypeBreakdown[type]) ticketTypeBreakdown[type] = { total: 0, scanned: 0, valid: 0, cancelled: 0 };
        ticketTypeBreakdown[type].total++;
        if (t.status === 'VALID' && t.scan_status === 'SCANNED') ticketTypeBreakdown[type].scanned++;
        if (t.status === 'VALID') ticketTypeBreakdown[type].valid++;
        if (t.status === 'CANCELLED') ticketTypeBreakdown[type].cancelled++;
      });

      // Daily registration trend (last 14 days)
      const dailyRegistrations: Record<string, number> = {};
      const now = new Date();
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        dailyRegistrations[d.toISOString().split('T')[0]] = 0;
      }
      tickets.forEach((t: any) => {
        if (t.created_at) {
          const day = new Date(t.created_at).toISOString().split('T')[0];
          if (Object.prototype.hasOwnProperty.call(dailyRegistrations, day)) {
            dailyRegistrations[day]++;
          }
        }
      });

      // Promo code summary
      const totalPromoUsage = promos.reduce((sum: number, p: any) => sum + (p.current_uses || p.quantity_used || 0), 0);
      const totalDiscountGiven = orders.reduce((sum: number, o: any) => sum + (Number(o.discount_amount) || 0), 0);

      const validTickets = tickets.filter((t: any) => t.status === 'VALID');
      const scannedTickets = validTickets.filter((t: any) => t.scan_status === 'SCANNED');

      // Status-corrected counts
      const waivedOrders = orders.filter((o: any) => o.payment_status === 'WAIVED');
      const unpaidOrders = orders.filter((o: any) => o.payment_status === 'UNPAID' || o.payment_status === 'PENDING');
      const failedOrders = orders.filter((o: any) => o.payment_status === 'FAILED');
      const refundedOrders = orders.filter((o: any) => o.payment_status === 'REFUNDED');
      // Waived/Gifted: only tickets that are truly waived (payment_status = WAIVED), not custom price with amount > 0
      const waivedGiftedTickets = tickets.filter((t: any) => t.payment_status === 'WAIVED');

      const stats = {
        // Core numbers
        totalRevenue,
        totalRegistrations: tickets.length,
        // paidAttendees = valid tickets with payment_status explicitly PAID
        paidAttendees: validTickets.filter((t: any) => t.payment_status === 'PAID').length,
        paidOrders: paidOrders.length,
        unpaidRegistrations: unpaidOrders.length,
        waivedGiftedTickets: waivedGiftedTickets.length,
        giftedTickets: tickets.filter((t: any) => t.issue_type === 'gifted').length,
        complimentaryTickets: tickets.filter((t: any) => t.issue_type === 'complimentary').length,
        manualTickets: tickets.filter((t: any) => t.issue_type === 'manual' || t.issue_type === 'custom_price').length,
        customPriceTickets: tickets.filter((t: any) => t.issue_type === 'custom_price').length,
        sponsorTickets: tickets.filter((t: any) => t.issue_type === 'sponsor_allocation').length,
        speakerGuestTickets: tickets.filter((t: any) => t.issue_type === 'speaker_guest').length,
        staffTeamTickets: tickets.filter((t: any) => t.issue_type === 'staff_team').length,
        promoCodeUsage: totalPromoUsage,
        totalDiscountGiven,
        ticketsScanned: scannedTickets.length,
        ticketsNotScanned: validTickets.filter((t: any) => t.scan_status !== 'SCANNED').length,
        cancelledTickets: tickets.filter((t: any) => t.status === 'CANCELLED').length,
        failedPayments: failedOrders.length,
        refundedOrders: refundedOrders.length,
        pendingInvoices: orders.filter((o: any) => o.invoice_status === 'PENDING').length,
        validAttendees: validTickets.length,
        scanPercentage: validTickets.length > 0 ? Math.round((scannedTickets.length / validTickets.length) * 100) : 0,

        // Breakdowns
        revenueByTicketType,
        ticketValueByType,
        revenueByPaymentMethod,
        ticketTypeBreakdown,
        dailyRegistrations,
      };

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(stats) };
    }

    // =======================================================================
    // GET /registrations - Full list with admin user joins
    // =======================================================================
    const fullRegistrations = canAccessAdminRoute(adminUser.role, '/admin/registrations', adminUser.pageAccess);
    if (event.httpMethod === 'GET' && (action === 'unpaid-registrations' || (action === 'registrations' && !fullRegistrations))) {
      const { data, error } = await readAllPages((from, to) => supabase
        .from('admin_unpaid_registrations')
        .select('id,full_name,email,phone_number,ticket_type,created_at,orders')
        .order('created_at', { ascending: false }).order('id').range(from, to));
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }
    if (event.httpMethod === 'GET' && action === 'registrations') {
      // Try full query first - may fail if Phase 2 migration hasn't run
      let data: any[] | null = null;
      let error: any = null;

      const fullResult = await readAllPages((from, to) => supabase
        .from('tickets')
        .select(`
          *,
          orders (
            id,
            buyer_name,
            buyer_email,
            buyer_phone,
            ticket_qty,
            base_cost,
            discount_amount,
            service_charge,
            net_amount,
            payment_method,
            payment_status,
            payment_reference,
            payment_date,
            amount_received,
            paid_at,
            created_at,
            admin_note,
            notes,
            invoice_status,
            promo_codes ( code, discount_type, discount_value )
          ),
          created_by_admin:admin_users!tickets_created_by_admin_id_fkey ( username ),
          scanned_by_admin:admin_users!tickets_scanned_by_admin_id_fkey ( username ),
          cancelled_by_admin:admin_users!tickets_cancelled_by_admin_id_fkey ( username )
        `)
        .order('created_at', { ascending: false }).order('id').range(from, to));

      if (fullResult.error) {
        // Fallback: query without Phase 2 columns
        const fallback = await readAllPages((from, to) => supabase
          .from('tickets')
          .select(`
            *,
            orders (
              id,
              buyer_name,
              buyer_email,
              buyer_phone,
              ticket_qty,
              base_cost,
              discount_amount,
              service_charge,
              net_amount,
              payment_method,
              payment_status,
              created_at,
              promo_codes ( code, discount_type, discount_value )
            ),
            created_by_admin:admin_users!tickets_created_by_admin_id_fkey ( username ),
            scanned_by_admin:admin_users!tickets_scanned_by_admin_id_fkey ( username ),
            cancelled_by_admin:admin_users!tickets_cancelled_by_admin_id_fkey ( username )
          `)
          .order('created_at', { ascending: false }).order('id').range(from, to));
        data = fallback.data;
        error = fallback.error;
      } else {
        data = fullResult.data;
      }

      if (error) throw error;

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // =======================================================================
    // GET /ticket-detail/:id - Full ticket detail with timeline
    // =======================================================================
    if (event.httpMethod === 'GET' && action?.startsWith('ticket-detail')) {
      const ticketId = action.split('/')[1] || pathParts[pathParts.length - 1];

      if (!ticketId || ticketId === 'ticket-detail') {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Ticket ID required' }) };
      }

      // Fetch ticket with full joins
      const { data: ticket, error: ticketError } = await supabase
        .from('tickets')
        .select(`
          *,
          orders (
            id, buyer_name, buyer_email, buyer_phone, ticket_qty,
            base_cost, discount_amount, service_charge, net_amount,
            payment_method, payment_status, payment_reference, payment_date,
            amount_received, admin_note, invoice_status, notes, created_at, paid_at,
            promo_codes ( id, code, discount_type, discount_value )
          ),
          created_by_admin:admin_users!tickets_created_by_admin_id_fkey ( id, username, role ),
          scanned_by_admin:admin_users!tickets_scanned_by_admin_id_fkey ( id, username, role ),
          cancelled_by_admin:admin_users!tickets_cancelled_by_admin_id_fkey ( id, username, role )
        `)
        .eq('id', ticketId)
        .maybeSingle();

      if (ticketError) {
        // Fallback without Phase 4 columns
        const { data: fallbackTicket, error: fbError } = await supabase
          .from('tickets')
          .select(`
            *,
            orders (
              id, buyer_name, buyer_email, buyer_phone, ticket_qty,
              base_cost, discount_amount, service_charge, net_amount,
              payment_method, payment_status, admin_note, created_at, paid_at,
              promo_codes ( id, code, discount_type, discount_value )
            ),
            created_by_admin:admin_users!tickets_created_by_admin_id_fkey ( id, username, role ),
            scanned_by_admin:admin_users!tickets_scanned_by_admin_id_fkey ( id, username, role ),
            cancelled_by_admin:admin_users!tickets_cancelled_by_admin_id_fkey ( id, username, role )
          `)
          .eq('id', ticketId)
          .maybeSingle();

        if (fbError || !fallbackTicket) {
          return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Ticket not found' }) };
        }
        // Use fallback data
        const timeline = buildTimeline(fallbackTicket, [], []);
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ticket: fallbackTicket, timeline, auditLogs: [], emailLogs: [] }) };
      }

      if (!ticket) {
        return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Ticket not found' }) };
      }

      // Fetch audit logs for this ticket
      let auditLogs: any[] = [];
      try {
        const { data: logs } = await supabase
          .from('audit_logs')
          .select('*, admin:admin_users!audit_logs_admin_id_fkey ( username )')
          .eq('entity_id', ticketId)
          .order('created_at', { ascending: true });
        auditLogs = logs || [];
      } catch (e) { /* audit_logs might not exist */ }

      // Also check audit logs by order ID
      if (ticket.order_id) {
        try {
          const { data: orderLogs } = await supabase
            .from('audit_logs')
            .select('*, admin:admin_users!audit_logs_admin_id_fkey ( username )')
            .eq('entity_id', ticket.order_id)
            .order('created_at', { ascending: true });
          if (orderLogs) auditLogs = [...auditLogs, ...orderLogs];
        } catch (e) { /* ignore */ }
      }

      // Fetch email logs for this attendee
      let emailLogs: any[] = [];
      try {
        const { data: emails } = await supabase
          .from('email_logs')
          .select('*')
          .eq('sent_to', ticket.email)
          .order('created_at', { ascending: true });
        emailLogs = emails || [];
      } catch (e) { /* email_logs might not exist */ }

      // Fetch invoice for this order
      let invoice: any = null;
      if (ticket.order_id) {
        try {
          const { data: inv } = await supabase
            .from('invoices')
            .select('*')
            .eq('order_id', ticket.order_id)
            .maybeSingle();
          invoice = inv;
        } catch (e) { /* ignore */ }
      }

      // Fetch contact messages for this attendee
      let contactMsgs: any[] = [];
      if (ticket.email) {
        try {
          const { data: msgs } = await supabase
            .from('contact_messages')
            .select('id, subject, status, created_at')
            .eq('email', ticket.email)
            .order('created_at', { ascending: true });
          contactMsgs = msgs || [];
        } catch (e) { /* ignore */ }
      }

      // Build timeline
      const timeline = buildTimeline(ticket, auditLogs, emailLogs, contactMsgs);

      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({ ticket, timeline, auditLogs, emailLogs, invoice })
      };
    }

    // =======================================================================
    // GET /audit-logs - View system logs (Super Admin only)
    // =======================================================================
    if (event.httpMethod === 'GET' && action === 'audit-logs') {
      if (adminUser.role !== 'Super Admin') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Only Super Admins can view audit logs' }) };
      }

      const { data, error } = await supabase
        .from('audit_logs')
        .select(`
          *,
          admin_users ( username, role )
        `)
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // =======================================================================
    // GET /global-search - Unified omni-search for the admin dashboard (Cmd+K)
    // =======================================================================
    if (event.httpMethod === 'GET' && action === 'global-search') {
      const q = (event.queryStringParameters?.q || '').trim().slice(0, 100);
      if (!q || q.length < 2) return { statusCode: 200, headers: HEADERS, body: JSON.stringify([]) };

      // Quote PostgREST filter values; delimiters in a search must remain literal.
      const searchPattern = JSON.stringify(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
      const results: any[] = [];

      if (canAccessAdminRoute(adminUser.role, '/admin/registrations', adminUser.pageAccess)) {
      // 1. Search Tickets (Registrations)
      const { data: tickets } = await supabase
        .from('tickets')
        .select('id, full_name, email')
        .or(`full_name.ilike.${searchPattern},email.ilike.${searchPattern}`)
        .limit(5);

      if (tickets) {
        tickets.forEach(t => results.push({
          type: 'registration',
          id: t.id,
          title: t.full_name,
          subtitle: t.email,
          url: '/admin/registrations' // Cannot link directly to modal, but takes them to the page
        }));
      }

      }

      if (canAccessAdminRoute(adminUser.role, '/admin/sponsor-pipeline', adminUser.pageAccess)) {
      // 2. Search Sponsors
      const { data: sponsors } = await supabase
        .from('sponsor_pipeline')
        .select('id, company_name, contact_name, contact_email')
        .or(`company_name.ilike.${searchPattern},contact_name.ilike.${searchPattern},contact_email.ilike.${searchPattern}`)
        .limit(5);

      if (sponsors) {
        sponsors.forEach(s => results.push({
          type: 'sponsor',
          id: s.id,
          title: s.company_name,
          subtitle: `${s.contact_name} - ${s.contact_email}`,
          url: '/admin/sponsor-pipeline'
        }));
      }

      }

      if (canAccessAdminRoute(adminUser.role, '/admin/contact-messages', adminUser.pageAccess)) {
      // 3. Search Contact Messages
      const { data: contacts } = await supabase
        .from('contact_messages')
        .select('id, name, email')
        .or(`name.ilike.${searchPattern},email.ilike.${searchPattern}`)
        .limit(5);

      if (contacts) {
        contacts.forEach(c => results.push({
          type: 'contact',
          id: c.id,
          title: c.name,
          subtitle: c.email,
          url: '/admin/contact-messages'
        }));
      }

      }

      if (canAccessAdminRoute(adminUser.role, '/admin/organizer-registrations', adminUser.pageAccess)) {
      // 4. Search Organizer Registrations
      const { data: organizers } = await supabase
        .from('organizer_registrations')
        .select('id, first_name, last_name, email')
        .or(`first_name.ilike.${searchPattern},last_name.ilike.${searchPattern},email.ilike.${searchPattern}`)
        .limit(5);

      if (organizers) {
        organizers.forEach(o => results.push({
          type: 'organizer',
          id: o.id,
          title: `${o.first_name} ${o.last_name}`,
          subtitle: o.email,
          url: '/admin/organizer-registrations'
        }));
      }

      }

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(results) };
    }

    // =======================================================================
    // GET /ticket-inventory - Live inventory stats per ticket type
    // =======================================================================
    if (event.httpMethod === 'GET' && action === 'ticket-inventory') {
      // Get all tickets grouped by type
      const { data: tickets, error: ticketsError } = await readAllPages((from, to) => supabase
        .from('tickets')
        .select('ticket_type, status, payment_status, issue_type, scan_status, final_amount, price_original')
        .eq('status', 'VALID').order('id').range(from, to));

      if (ticketsError) throw ticketsError;

      // Try to get capacity settings from ticket_inventory table
      let inventorySettings: any[] = [];
      try {
        const { data, error } = await supabase.from('ticket_inventory').select('*');
        if (error) throw error;
        inventorySettings = data || [];
      } catch { throw new Error('Unable to read live ticket capacity settings.'); }

      // Build per-type stats
      const TIER_NAMES = ['Class C Maxima', 'Class B Media', 'Class A Prima', 'Orchestra Class (VIP)', 'Networking Class + Luxury Dinner'];
      const TIER_PRICES: Record<string, number> = { 'Class C Maxima': 40, 'Class B Media': 65, 'Class A Prima': 85, 'Orchestra Class (VIP)': 150, 'Networking Class + Luxury Dinner': 177 };

      const inventory = TIER_NAMES.map(tierName => {
        const tierTickets = (tickets || []).filter((t: any) => t.ticket_type === tierName && !['FAILED', 'REFUNDED', 'VOIDED', 'CANCELLED', 'ABANDONED'].includes(t.payment_status));
        const setting = inventorySettings.find((s: any) => s.ticket_type === tierName);

        const sold = tierTickets.filter((t: any) =>
          t.payment_status === 'PAID' && !['gifted', 'complimentary', 'speaker_guest', 'staff_team', 'sponsor_allocation'].includes(t.issue_type)
        ).length;

        const gifted = tierTickets.filter((t: any) =>
          ['gifted', 'complimentary', 'speaker_guest', 'staff_team', 'sponsor_allocation'].includes(t.issue_type) || t.payment_status === 'WAIVED'
        ).length;

        const scanned = tierTickets.filter((t: any) => t.scan_status === 'SCANNED').length;

        const revenue = tierTickets
          .filter((t: any) => t.payment_status === 'PAID')
          .reduce((sum: number, t: any) => sum + (Number(t.final_amount ?? t.price_original ?? 0)), 0);

        const capacity = setting?.total_capacity || 0;
        const pending = tierTickets.filter((t: any) => !['PAID', 'WAIVED'].includes(t.payment_status) && !['gifted', 'complimentary', 'speaker_guest', 'staff_team', 'sponsor_allocation'].includes(t.issue_type)).length;
        const reserved = (setting?.reserved || 0) + pending;

        return {
          name: tierName,
          price: TIER_PRICES[tierName] || 0,
          capacity,
          sold,
          gifted,
          reserved,
          scanned,
          revenue: Math.round(revenue * 100) / 100,
          remaining: capacity > 0 ? Math.max(0, capacity - sold - gifted - reserved) : 0,
          visibility: setting?.visibility || 'public',
          status: setting?.status || 'active',
        };
      });

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(inventory) };
    }

    // =======================================================================
    // PUT /ticket-inventory - Update capacity, visibility, status
    // =======================================================================
    if (event.httpMethod === 'PUT' && action === 'ticket-inventory') {
      if (adminUser.role === 'Read-only Viewer' || adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const { ticket_type, total_capacity, visibility, status: invStatus } = adminRecord(parseAdminBody(event.body, event.isBase64Encoded));
      if (typeof ticket_type !== 'string' || !Object.hasOwn(TICKET_PRICES_JOD, ticket_type) || !Number.isSafeInteger(total_capacity) || Number(total_capacity) < 0 || !['public', 'hidden', 'internal'].includes(String(visibility)) || !['active', 'closed', 'coming_soon', 'sold_out'].includes(String(invStatus))) throw new AdminInputError('Invalid ticket type, capacity, visibility, or status.');

      // Upsert into ticket_inventory
      const { data, error } = await supabase.from('ticket_inventory').upsert({
        ticket_type,
        total_capacity: total_capacity || 0,
        visibility: visibility || 'public',
        status: invStatus || 'active',
        updated_at: new Date().toISOString(),
      }, { onConflict: 'ticket_type' }).select().single();

      if (error) throw error;

      await logAudit(
        adminUser.id, 'UPDATE_INVENTORY', 'TICKET_INVENTORY', ticket_type,
        null, { total_capacity, visibility, status: invStatus },
        `Updated capacity/visibility for ${ticket_type}`,
        event.headers
      );

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // =======================================================================
    // PUT /registrations/payment-status - Update payment status of an order
    // =======================================================================
    if (event.httpMethod === 'PUT' && (action === 'payment-status' || action === 'unpaid-payment-status')) {
      if (!['Super Admin', 'Ticketing Manager'].includes(adminUser.role)) {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const { orderId, newStatus, adminNote, paymentMethod, paymentReference, paymentDate } = adminRecord(parseAdminBody(event.body, event.isBase64Encoded));
      const note = adminText(adminNote, 'Admin reason', 2000, true);
      const order = adminText(orderId, 'Order ID', 50, true);
      const statuses = ['PAID', 'WAIVED', 'UNPAID', 'PENDING', 'FAILED', 'REFUNDED', 'VOIDED', 'CANCELLED', 'ABANDONED'];
      if (typeof newStatus !== 'string' || !statuses.includes(newStatus)) throw new AdminInputError('Invalid payment status.');
      if (paymentDate && (typeof paymentDate !== 'string' || !Number.isFinite(Date.parse(paymentDate)))) throw new AdminInputError('Invalid payment date.');
      const payment = { p_order_id: order, p_status: newStatus, p_admin_id: adminUser.id, p_note: note };
      const unpaidOnly = !fullRegistrations || action === 'unpaid-payment-status';
      if (unpaidOnly && !['PAID', 'VOIDED'].includes(newStatus)) {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Action unavailable in the unpaid workspace.' }) };
      }
      const { data: result, error } = !unpaidOnly ? await supabase.rpc('admin_set_order_payment', {
        ...payment,
        p_method: adminText(paymentMethod, 'Payment method', 50) || null,
        p_reference: adminText(paymentReference, 'Payment reference', 255) || null,
        p_paid_at: paymentDate || null,
      }) : await supabase.rpc('admin_set_unpaid_order_payment', payment);
      if (error) {
        if (error.code === 'PT409') return { statusCode: 409, headers: HEADERS, body: JSON.stringify({ error: 'There are too few available seats to restore this order. Its payment status is unchanged.' }) };
        if (error.code === 'P0002') return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Order not found' }) };
        throw error;
      }
      const data = result.order;
      const oldData = { payment_status: result.previousStatus };

      // Send Critical Alert
      await sendAdminAlert(
        `Payment Status Changed - Order ${orderId}`,
        `<p><strong>Admin:</strong> ${adminUser.username} (${adminUser.id})</p>
         <p><strong>Action:</strong> Manually changed payment status</p>
         <p><strong>Old Status:</strong> ${oldData.payment_status}</p>
         <p><strong>New Status:</strong> ${newStatus}</p>
         <p><strong>Admin Note/Reason:</strong> ${escapeHtml(note)}</p>
        <p><strong>Order ID:</strong> ${escapeHtml(order)}</p>`
      );

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // =======================================================================
    // PROMO CODES
    // =======================================================================
    if (event.httpMethod === 'GET' && action === 'promo-codes') {
      const { data, error } = await readAllPages((from,to) => supabase.from('promo_codes').select('*').order('created_at', { ascending: false }).order('id').range(from,to));
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // GET /promo-usage - Get usage details for a specific promo code
    if (event.httpMethod === 'GET' && action === 'promo-usage') {
      const promoId = event.queryStringParameters?.promoId;
      if (!promoId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing promoId' }) };

      const { data, error } = await readAllPages((from,to) => supabase
        .from('orders')
        .select('id, buyer_name, buyer_email, net_amount, discount_amount, payment_status, created_at')
        .eq('promo_code_id', promoId)
        .order('created_at', { ascending: false }).order('id').range(from,to));

      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data || []) };
    }

    if (event.httpMethod === 'POST' && action === 'promo-codes') {
      if (adminUser.role === 'Read-only Viewer' || adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const body = JSON.parse(event.body || '{}');
      const { code, discount_type, discount_value, quantity_limit, start_at, end_at, allowed_ticket_types, max_uses_per_email } = validatePromo(adminRecord(body));
      const { data, error } = await supabase.from('promo_codes').insert({
        code: code,
        discount_type: discount_type,
        discount_value: discount_value,
        quantity_limit: quantity_limit || null,
        max_uses_per_email: max_uses_per_email || null,
        start_at: start_at || null,
        end_at: end_at || null,
        allowed_ticket_types: allowed_ticket_types,
        created_by_admin_id: adminUser.id
      }).select().single();

      if (error) throw error;

      await logAudit(
        adminUser.id, 'CREATE_PROMO', 'PROMO_CODE', data.id, null, data,
        `Admin created new promo code: ${code}`,
        event.headers
      );

      await sendAdminAlert(
        `Promo Code Created - ${code}`,
        `<p><strong>Admin:</strong> ${adminUser.username}</p>
         <p><strong>Code:</strong> ${code}</p>
         <p><strong>Type/Value:</strong> ${discount_type} / ${discount_value}</p>
         <p><strong>Limit:</strong> ${quantity_limit || 'Unlimited'}</p>
         <p><strong>Valid:</strong> ${start_at ? new Date(String(start_at)).toLocaleDateString() : 'Immediate'} - ${end_at ? new Date(String(end_at)).toLocaleDateString() : 'No end'}</p>`
      );

      return { statusCode: 201, headers: HEADERS, body: JSON.stringify(data) };
    }

    // PUT /promo-codes - Edit existing promo code
    if (event.httpMethod === 'PUT' && action === 'promo-codes') {
      if (adminUser.role === 'Read-only Viewer' || adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const body = JSON.parse(event.body || '{}');
      const { id, discount_type, discount_value, quantity_limit, start_at, end_at, allowed_ticket_types, max_uses_per_email } = body;
      if (!id) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing promo code ID' }) };

      const { data: oldData, error: fetchError } = await supabase.from('promo_codes').select('*').eq('id', id).single();
      if (fetchError || !oldData) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Promo code not found' }) };

      const validated = validatePromo({ ...oldData, ...body });
      const updateData: any = { updated_at: new Date().toISOString() };
      if (discount_type !== undefined) updateData.discount_type = discount_type;
      if (discount_value !== undefined) updateData.discount_value = discount_value;
      if (quantity_limit !== undefined) updateData.quantity_limit = quantity_limit || null;
      if (max_uses_per_email !== undefined) updateData.max_uses_per_email = max_uses_per_email || null;
      if (start_at !== undefined) updateData.start_at = start_at || null;
      if (end_at !== undefined) updateData.end_at = end_at || null;
      if (allowed_ticket_types !== undefined) updateData.allowed_ticket_types = validated.allowed_ticket_types;

      const { data, error } = await supabase.from('promo_codes').update(updateData).eq('id', id).select().single();
      if (error) throw error;

      await logAudit(
        adminUser.id, 'EDIT_PROMO', 'PROMO_CODE', id, oldData, data,
        `Admin edited promo code: ${oldData.code}`,
        event.headers
      );

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // =======================================================================
    // DELETE operations
    // =======================================================================
    if (event.httpMethod === 'DELETE') {

      if (action === 'registrations' && id) {
        const { data, error } = await supabase.from('tickets').delete().eq('id', adminId(id)).select('id').maybeSingle();
        if (error) throw error;
        if (!data) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Ticket not found' }) };
        await logAudit(adminUser.id, 'DELETE_REGISTRATION', 'TICKET', id, null, null, 'Admin deleted ticket registration', event.headers);
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
      }

      if (action === 'organizer-registrations' && id) {
        const { data, error } = await supabase.from('organizer_registrations').delete().eq('id', adminId(id)).select('id').maybeSingle();
        if (error) throw error;
        if (!data) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Organizer registration not found' }) };
        await logAudit(adminUser.id, 'DELETE_ORGANIZER_REG', 'ORGANIZER_REG', id, null, null, 'Admin deleted organizer registration', event.headers);
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
      }

      if (action === 'interview-slots' && id) {
        return { statusCode: 409, headers: HEADERS, body: JSON.stringify({ error: 'Use interview management to delete slots and reconcile calendar and invitations.' }) };
      }

      if (action === 'audit-logs' && id) {
        if (adminUser.role !== 'Super Admin') {
          return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden. Only Super Admins can delete audit logs.' }) };
        }

        if (!id) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing ID' }) };

        // 1. Fetch the log to include in the alert
        const { data: logToDelete, error: fetchError } = await supabase.from('audit_logs').select('*').eq('id', id).single();
        if (fetchError || !logToDelete) {
          return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Audit log not found' }) };
        }

        // 2. Delete the log
        const { error } = await supabase.from('audit_logs').delete().eq('id', id);
        if (error) throw error;

        // 3. Log the deletion itself
        await logAudit(adminUser.id, 'DELETE_AUDIT_LOG', 'AUDIT_LOG', id, logToDelete, null, 'Super Admin permanently deleted an audit log', event.headers);

        // 4. Send security alert
        await sendAdminAlert(
          `SECURITY ALERT: Audit Log Permanently Deleted`,
          `<p><strong>Super Admin:</strong> ${adminUser.username}</p>
           <p><strong>Log ID:</strong> ${logToDelete.id}</p>
           <p><strong>Original Action:</strong> ${logToDelete.action}</p>
           <p><strong>Entity:</strong> ${logToDelete.entity_type} (${logToDelete.entity_id})</p>
           <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
           <p style="color: red;"><strong>WARNING:</strong> An operational audit log was permanently deleted from the database. A new log recording this deletion has been created.</p>`
        );

        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
      }
    }

    if (event.httpMethod === 'DELETE' && action === 'promo-codes') {
      // Allow both Super Admin and Admin to deactivate
      if (adminUser.role === 'Read-only Viewer' || adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const { id } = JSON.parse(event.body || '{}');
      if (!id) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Missing promo code ID' }) };

      const { data: codeData, error: fetchError } = await supabase.from('promo_codes').select('*').eq('id', id).single();
      if (fetchError || !codeData) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Promo code not found' }) };

      const { error: updateError } = await supabase.from('promo_codes').update({
        status: 'inactive',
        deleted_or_deactivated_by_admin_id: adminUser.id
      }).eq('id', id);
      if (updateError) throw updateError;

      await logAudit(
        adminUser.id, 'DEACTIVATE_PROMO', 'PROMO_CODE', id, { status: codeData.status }, { status: 'inactive' },
        `Admin deactivated promo code: ${codeData.code}`,
        event.headers
      );

      await sendAdminAlert(
        `Promo Code Deactivated - ${codeData.code}`,
        `<p><strong>Admin:</strong> ${adminUser.username}</p>
         <p><strong>Code:</strong> ${codeData.code}</p>
         <p><strong>Action:</strong> Deactivated / Soft Deleted</p>`
      );

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
    }

    // =======================================================================
    // POST /log-export - Audit Log Excel Exports
    // =======================================================================
    if (event.httpMethod === 'POST' && action === 'log-export') {
      await logAudit(
        adminUser.id, 'EXPORT_EXCEL', 'SYSTEM', 'N/A',
        null, null,
        `Admin exported registrations to Excel`,
        event.headers
      );
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
    }

    // =======================================================================
    // EMAIL LOGS
    // =======================================================================
    if (event.httpMethod === 'GET' && action === 'email-logs') {
      if (adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const emailType = event.queryStringParameters?.emailType;
      const recipient = event.queryStringParameters?.recipient;
      const rawLimit = Number(event.queryStringParameters?.limit || 200);
      if (!Number.isSafeInteger(rawLimit) || rawLimit < 1 || rawLimit > 500) throw new AdminInputError('Email log limit must be between 1 and 500.');
      const limit = rawLimit;

      let query = supabase
        .from('email_logs')
        .select('*, admin_users(username)')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (emailType && emailType !== 'ALL') {
        query = query.eq('email_type', emailType);
      }
      if (recipient) {
        query = query.ilike('sent_to', `%${recipient}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data || []) };
    }

    // =======================================================================
    // NEWSLETTER SUBSCRIBERS
    // =======================================================================

    if (event.httpMethod === 'GET' && action === 'newsletter-subscribers') {
      if (adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const { data, error } = await readAllPages((from,to) => supabase
        .from('newsletter_subscribers')
        .select('*').order('id').range(from,to));

      if (error) {
        console.error('admin-api: Error fetching newsletter subscribers:', error);
        throw error;
      }

      const sorted = (data || []).sort((a: any, b: any) => {
        const dateA = new Date(a.subscribed_at || a.created_at || 0).getTime();
        const dateB = new Date(b.subscribed_at || b.created_at || 0).getTime();
        return dateB - dateA;
      });

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(sorted) };
    }

    // =======================================================================
    // INVOICES
    // =======================================================================
    if (event.httpMethod === 'GET' && action === 'invoices') {
      if (adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const { data, error } = await readAllPages((from,to) => supabase
        .from('invoices')
        .select(`
          *,
          orders (
            id, buyer_name, buyer_email, net_amount, payment_status, payment_method
          ),
          admin_users!invoices_generated_by_admin_id_fkey ( username )
        `)
        .order('generated_at', { ascending: false }).order('id').range(from,to));

      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data || []) };
    }

    // =======================================================================
    // POST /invoices - Create standalone or order-linked invoice
    // =======================================================================
    if (event.httpMethod === 'POST' && action === 'invoices') {
      if (adminUser.role === 'Read-only Viewer' || adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const body = JSON.parse(event.body || '{}');
      const {
        order_id, buyer_name, buyer_email, buyer_phone,
        company_name, company_address, line_items,
        subtotal, discount_amount, discount_description, tax_amount, amount,
        notes, due_date, ticket_type, ticket_qty, payment_instructions
      } = body;

      // Validate: need either order_id or buyer info
      if (!order_id && !buyer_name) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Buyer name is required for standalone invoices' }) };
      }
      let pricing;
      try { pricing = invoicePricing({amount, subtotal, discount_amount, tax_amount, line_items}); }
      catch (error) { return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: error instanceof Error ? error.message : 'Invalid invoice amounts.' }) }; }

      // Auto-generate invoice number: INV-YEAR-XXXX
      const year = new Date().getFullYear();
      const { count } = await supabase.from('invoices').select('id', { count: 'exact', head: true });
      const nextNum = String((count || 0) + 1).padStart(4, '0');
      const invoice_number = `INV-${year}-${nextNum}`;

      const insertPayload: any = {
        invoice_number,
        ...pricing,
        invoice_status: 'ISSUED',
        generated_by_admin_id: adminUser.id,
        buyer_name: buyer_name || null,
        buyer_email: buyer_email || null,
        buyer_phone: buyer_phone || null,
        company_name: company_name || null,
        company_address: company_address || null,
        discount_description: discount_description || null,
        notes: notes || null,
        due_date: due_date || null,
        ticket_type: ticket_type || null,
        ticket_qty: ticket_qty || 0,
        payment_instructions: payment_instructions || null,
      };

      // Link to order if provided
      if (order_id) {
        insertPayload.order_id = order_id;
      }

      const { data, error } = await supabase.from('invoices').insert(insertPayload).select().single();
      if (error) throw error;

      // If linked to order, update order invoice_status
      if (order_id) {
        await supabase.from('orders').update({ invoice_status: 'SENT' }).eq('id', order_id);
      }

      await logAudit(
        adminUser.id, 'CREATE_INVOICE', 'INVOICE', data.id, null, data,
        `Admin generated invoice ${invoice_number} for ${company_name || buyer_name || 'unknown'}`,
        event.headers
      );

      return { statusCode: 201, headers: HEADERS, body: JSON.stringify(data) };
    }

    // =======================================================================
    // POST /invoice-send - Send invoice via email
    // =======================================================================
    if (event.httpMethod === 'POST' && action === 'invoice-send') {
      if (adminUser.role === 'Read-only Viewer' || adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const { invoiceId } = JSON.parse(event.body || '{}');
      if (!invoiceId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'invoiceId required' }) };

      // Fetch invoice
      const { data: invoice, error: invErr } = await supabase.from('invoices').select('*').eq('id', invoiceId).single();
      if (invErr || !invoice) throw new Error('Invoice not found');

      const recipientEmail = invoice.buyer_email || invoice.orders?.buyer_email;
      if (!recipientEmail) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'No email address on this invoice' }) };
      }

      // Generate PDF in-memory
      const pdfBuffer = await generateInvoicePDF(invoice);

      // Send email with retry, BCC archiving, and failure logging
      const emailResult = await sendSecureEmail({
        from: `"TEDxAmman Finance" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: recipientEmail,
        subject: `📄 Invoice ${invoice.invoice_number} - TEDxAmman 2027`,
        html: generateInvoiceEmailHTML(invoice),
        attachments: [{
          filename: `${invoice.invoice_number}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf'
        }],
        emailType: 'INVOICE',
        adminId: adminUser.id,
      });

      if (!emailResult.success) {
        return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: `Email delivery failed: ${emailResult.error}`, deliveryStatus: emailResult.deliveryStatus }) };
      }

      // Update sent_at
      await supabase.from('invoices').update({ sent_at: new Date().toISOString() }).eq('id', invoiceId);

      await logAudit(
        adminUser.id, 'SEND_INVOICE', 'INVOICE', invoiceId, null, { recipientEmail },
        `Admin sent invoice ${invoice.invoice_number} to ${recipientEmail}`,
        event.headers
      );

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, sentTo: recipientEmail }) };
    }

    // =======================================================================
    // GET /invoice-pdf/:id - Generate and return PDF
    // =======================================================================
    if (event.httpMethod === 'GET' && action.startsWith('invoice-pdf')) {
      const invoiceId = action.split('/')[1] || pathParts[pathParts.length - 1];
      if (!invoiceId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invoice ID required' }) };

      const { data: invoice, error: invErr } = await supabase.from('invoices').select('*').eq('id', invoiceId).single();
      if (invErr || !invoice) throw new Error('Invoice not found');

      const pdfBuffer = await generateInvoicePDF(invoice);

      return {
        statusCode: 200,
        headers: {
          ...HEADERS,
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${invoice.invoice_number}.pdf"`,
        },
        body: pdfBuffer.toString('base64'),
        isBase64Encoded: true,
      };
    }

    if (event.httpMethod === 'PUT' && action === 'invoices') {
      if (adminUser.role === 'Read-only Viewer' || adminUser.role === 'Check-in Scanner') {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Forbidden' }) };
      }

      const body = JSON.parse(event.body || '{}');
      const { id, invoice_status } = body;
      if (!id || !invoice_status) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'id and invoice_status are required' }) };
      }

      const { data: oldData, error: fetchError } = await supabase.from('invoices').select('*').eq('id', id).single();
      if (fetchError || !oldData) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Invoice not found' }) };

      const { data, error } = await supabase.from('invoices').update({ invoice_status }).eq('id', id).select().single();
      if (error) throw error;

      // Sync with order
      if (oldData.order_id) {
        const orderInvoiceStatus = invoice_status === 'PAID' ? 'PAID' : invoice_status === 'CANCELLED' ? 'CANCELLED' : 'SENT';
        await supabase.from('orders').update({ invoice_status: orderInvoiceStatus }).eq('id', oldData.order_id);
      }

      await logAudit(
        adminUser.id, 'UPDATE_INVOICE', 'INVOICE', id,
        { invoice_status: oldData.invoice_status },
        { invoice_status },
        `Admin changed invoice status from ${oldData.invoice_status} to ${invoice_status}`,
        event.headers
      );

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Endpoint not found' }) };

  } catch (error: any) {
    console.error('Admin API error:', error);
    const statusCode = error instanceof AdminInputError ? error.statusCode : 500;
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: statusCode === 400 ? error.message : 'Unable to complete the admin request. Check the server logs and installed migrations.' }) };
  }
};
