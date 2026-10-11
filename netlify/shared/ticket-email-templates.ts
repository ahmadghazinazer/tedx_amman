import { EVENT_2027 } from '../../src/content/event2027';
import { escapeHtml } from './public-request';

export function renderPurchasedTicketEmail(buyerName: string, tickets: any[], orderId: string, isBuyer: boolean, financials: any = null): string {
  // Tier-specific gradient colors for ticket cards
  const getTierGradient = (type: string) => {
    const t = type.toLowerCase();
    if (t.includes('networking') || t.includes('dinner')) return { bg: 'linear-gradient(135deg, #b8860b 0%, #e62b1e 100%)', label: '#ffd700', badge: '#b8860b' };
    if (t.includes('orchestra') || t.includes('vip')) return { bg: 'linear-gradient(135deg, #e62b1e 0%, #8b0000 100%)', label: '#ff6b6b', badge: '#e62b1e' };
    if (t.includes('prima') || t.includes('class a')) return { bg: 'linear-gradient(135deg, #c0392b 0%, #7b241c 100%)', label: '#f1948a', badge: '#c0392b' };
    if (t.includes('media') || t.includes('class b')) return { bg: 'linear-gradient(135deg, #922b21 0%, #641e16 100%)', label: '#e74c3c', badge: '#922b21' };
    return { bg: 'linear-gradient(135deg, #2c3e50 0%, #1a1a2e 100%)', label: '#bdc3c7', badge: '#2c3e50' };
  };

  const getGateAssignment = (type: string) => {
    const t = type.toLowerCase();
    if (t.includes('networking') || t.includes('dinner') || t.includes('orchestra') || t.includes('vip')) return 'VIP Entrance';
    return 'Main Gate';
  };

  const getTicketShortId = (id: string) => `TKT-${id.split('-')[0].toUpperCase().slice(0, 6)}`;

  const qrCodesHTML = tickets.map((t) => {
    const tier = getTierGradient(t.dbTicket.ticket_type);
    const gate = getGateAssignment(t.dbTicket.ticket_type);
    const ticketId = getTicketShortId(t.dbTicket.id);

    return `
    <div style="background-color:#1a1a1a;border-radius:16px;overflow:hidden;margin-bottom:30px;border:1px solid rgba(255,255,255,0.08);box-shadow:0 15px 40px rgba(0,0,0,0.6);">
      <!-- Tier Header -->
      <div style="background:${tier.bg};padding:22px 24px;position:relative;overflow:hidden;">
        <table width="100%" cellpadding="0" cellspacing="0"><tr>
          <td>
            <p style="margin:0 0 4px;font-size:10px;color:rgba(255,255,255,0.7);text-transform:uppercase;letter-spacing:3px;font-weight:600;">TEDxAmman 2027</p>
            <h3 style="margin:0;font-size:20px;color:#ffffff;text-transform:uppercase;letter-spacing:2px;font-weight:900;">${escapeHtml(t.dbTicket.ticket_type)}</h3>
          </td>
          <td style="text-align:right;">
            <p style="margin:0;font-size:11px;color:rgba(255,255,255,0.6);letter-spacing:1px;">${ticketId}</p>
            <p style="margin:4px 0 0;font-size:11px;color:rgba(255,255,255,0.8);font-weight:700;">🚪 ${gate}</p>
          </td>
        </tr></table>
      </div>

      <!-- Attendee Name -->
      <div style="padding:24px 24px 0;background-color:#1a1a1a;">
        <p style="margin:0 0 2px;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:2px;">Admit One</p>
        <h2 style="margin:0;color:#ffffff;font-size:26px;font-weight:900;letter-spacing:-0.5px;">${escapeHtml(t.dbTicket.full_name)}</h2>
      </div>

      <!-- QR Code -->
      <div style="padding:20px 24px 24px;text-align:center;background-color:#1a1a1a;">
        <div style="background:#ffffff;padding:16px;border-radius:14px;display:inline-block;box-shadow:0 8px 25px rgba(0,0,0,0.3);border:3px solid ${tier.badge};">
          <div style="width:240px;height:240px;margin:0 auto;">
            <img src="cid:${escapeHtml(t.cid)}" alt="QR Code" style="width:240px;height:240px;display:block;border-radius:4px;" />
          </div>
        </div>
        <p style="margin:14px 0 0;font-size:11px;color:#e62b1e;font-weight:800;text-transform:uppercase;letter-spacing:3px;">Scan for Entry</p>
        <p style="margin:6px 0 0;font-size:10px;color:#555;font-family:monospace;letter-spacing:1px;">${escapeHtml(t.dbTicket.id)}</p>
      </div>

      <!-- Event Details Mini Bar -->
      <div style="background-color:#111;padding:14px 24px;border-top:1px solid rgba(255,255,255,0.05);">
        <table width="100%" cellpadding="0" cellspacing="0"><tr>
          <td style="font-size:11px;color:#888;">📅 Sat, 10 Jul 2027</td>
          <td style="font-size:11px;color:#888;text-align:center;">📍 Roman Theater</td>
          <td style="font-size:11px;color:#888;text-align:right;">Arrival details to follow</td>
        </tr></table>
      </div>
    </div>`;
  }).join('');

  // Financial summary HTML
  let financialHTML = '';
  if (isBuyer && financials) {
    const hasExtras = financials.discountAmount > 0 || financials.serviceCharge > 0;
    financialHTML = `
    <div style="background:linear-gradient(145deg, rgba(230,43,30,0.08) 0%, rgba(230,43,30,0.01) 100%);border:1px solid rgba(230,43,30,0.25);border-radius:14px;padding:24px;border-left:4px solid #e62b1e;margin-bottom:30px;box-shadow:0 5px 15px rgba(0,0,0,0.2);">
      <p style="margin:0 0 14px;font-size:12px;color:#e62b1e;font-weight:800;text-transform:uppercase;letter-spacing:2px;">✅ Payment Confirmed</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
        <tr><td style="font-size:14px;color:#e0e0e0;padding:4px 0;"><strong>Order ID:</strong></td><td style="font-size:14px;color:#fff;text-align:right;font-family:monospace;">${escapeHtml(orderId)}</td></tr>
        <tr><td style="font-size:14px;color:#e0e0e0;padding:4px 0;"><strong>Tickets:</strong></td><td style="font-size:14px;color:#fff;text-align:right;">${tickets.length}</td></tr>
      </table>
      ${hasExtras ? `
      <div style="background:rgba(0,0,0,0.3);padding:14px;border-radius:10px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="font-size:13px;color:#aaa;padding:3px 0;">Subtotal</td><td style="font-size:13px;color:#aaa;text-align:right;">${financials.baseCost.toFixed(2)} JOD</td></tr>
          ${financials.discountAmount > 0 ? `<tr><td style="font-size:13px;color:#e62b1e;padding:3px 0;">Discount</td><td style="font-size:13px;color:#e62b1e;text-align:right;">- ${financials.discountAmount.toFixed(2)} JOD</td></tr>` : ''}
          ${financials.serviceCharge > 0 ? `<tr><td style="font-size:13px;color:#aaa;padding:3px 0;">Online Fees</td><td style="font-size:13px;color:#aaa;text-align:right;">+ ${financials.serviceCharge.toFixed(2)} JOD</td></tr>` : ''}
          <tr><td colspan="2" style="padding:6px 0 0;"><div style="border-top:1px solid #444;"></div></td></tr>
          <tr><td style="font-size:15px;color:#fff;font-weight:bold;padding:6px 0 0;">Total</td><td style="font-size:15px;color:#fff;font-weight:bold;text-align:right;padding:6px 0 0;">${financials.totalCost.toFixed(2)} JOD</td></tr>
        </table>
      </div>` : `
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="font-size:15px;color:#fff;font-weight:bold;padding:3px 0;">Total Paid</td><td style="font-size:15px;color:#fff;font-weight:bold;text-align:right;">${financials.totalCost.toFixed(2)} JOD</td></tr>
      </table>`}
      <p style="margin:14px 0 0;font-size:13px;color:#a0a0a0;">📄 Your PDF receipt & printable tickets are attached to this email.</p>
    </div>`;
  } else if (!isBuyer) {
    financialHTML = `
    <div style="background:linear-gradient(145deg, rgba(255,255,255,0.03) 0%, transparent 100%);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;margin-bottom:25px;">
      <p style="margin:0;font-size:14px;color:#a0a0a0;">📄 A printable PDF copy of your ticket and the event Terms & Conditions is attached to this email.</p>
    </div>`;
  }

  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Inter', Helvetica, Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:30px 0;background-color:#050505;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:#121212;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 15px 50px rgba(0,0,0,0.8);">
          <!-- Top Accent Bar -->
          <tr><td style="background:#e62b1e;height:5px;box-shadow:0 0 20px rgba(230,43,30,0.5);"></td></tr>

          <!-- Logo Header -->
          <tr>
            <td style="padding:24px 40px;background-color:#0a0a0a;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">
              <span style="font-size:32px;font-weight:900;color:#e62b1e;letter-spacing:-1.5px;line-height:1;">TEDx</span><span style="font-size:32px;font-weight:900;color:#ffffff;letter-spacing:-1.5px;line-height:1;">Amman</span>
              <p style="margin:8px 0 0;font-size:11px;color:#e62b1e;letter-spacing:5px;text-transform:uppercase;font-weight:800;">${EVENT_2027.theme}</p>
            </td>
          </tr>

          <!-- Hero Image -->
          <tr>
            <td style="padding:0;background-color:#000;position:relative;">
              <img src="cid:heroImg" alt="TEDxAmman Event" style="width:100%;display:block;border-bottom:1px solid rgba(230,43,30,0.2);" />
              <div style="background:linear-gradient(to top, rgba(18,18,18,1) 0%, rgba(18,18,18,0.6) 50%, rgba(18,18,18,0) 100%);padding:28px 28px;text-align:center;">
                <h1 style="margin:0;font-size:34px;color:#ffffff;font-weight:900;letter-spacing:-0.5px;">Your Tickets Are Ready</h1>
              </div>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:40px;background-color:#121212;">
              <p style="margin:0 0 20px;font-size:18px;color:#ffffff;font-weight:600;">Dear ${escapeHtml(buyerName)},</p>
              <p style="margin:0 0 25px;font-size:15px;color:#a0a0a0;line-height:1.7;">
                Thank you for joining the <strong style="color:#e0e0e0;">${EVENT_2027.name} — ${EVENT_2027.theme}</strong> event. We're thrilled to have you!
              </p>

              ${financialHTML}

              <div style="margin-bottom:30px;">
                <p style="margin:0 0 14px;font-size:15px;color:#ffffff;font-weight:600;">Before the event, make sure to:</p>
                <table cellpadding="0" cellspacing="0" width="100%">
                  <tr><td style="padding:8px 0;font-size:14px;color:#a0a0a0;line-height:1.6;">✅ &nbsp; Bring your ticket (QR code) - printed or on your phone</td></tr>
                  <tr><td style="padding:8px 0;font-size:14px;color:#a0a0a0;line-height:1.6;">🔒 &nbsp; Do <strong style="color:#e62b1e;">not</strong> share your QR code - it's your responsibility</td></tr>
                  <tr><td style="padding:8px 0;font-size:14px;color:#a0a0a0;line-height:1.6;">📄 &nbsp; Download the attached PDF for gate assignments</td></tr>
                </table>
              </div>

              <!-- QR Codes Section -->
              <h3 style="color:#ffffff;border-bottom:2px solid rgba(230,43,30,0.3);padding-bottom:14px;margin-bottom:30px;font-size:20px;letter-spacing:1px;display:flex;align-items:center;">
                <span style="color:#e62b1e;margin-right:8px;">▎</span>Your Entry Passes
              </h3>
              ${qrCodesHTML}

              <!-- Visual Gallery - 4-Image Premium Grid -->
              <div style="margin-top:40px;">
                <h3 style="color:#ffffff;margin-bottom:20px;font-size:20px;letter-spacing:1px;text-align:center;">A glimpse of TEDxAmman 2025</h3>
                <!-- Row 1: Speaker + Audience -->
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td width="48%" valign="top">
                      <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                        <img src="cid:speakerImg" alt="World-Class Speakers" style="width:100%;display:block;height:160px;object-fit:cover;" />
                        <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">🎤 World-Class Speakers</p>
                        </div>
                      </div>
                    </td>
                    <td width="4%"></td>
                    <td width="48%" valign="top">
                      <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                        <img src="cid:audienceImg" alt="4000+ Audience" style="width:100%;display:block;height:160px;object-fit:cover;" />
                        <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">4,000+ expected attendees</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                </table>
                <!-- Row 2: Concert + Crowd -->
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td width="48%" valign="top">
                      <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                        <img src="cid:confImg" alt="Live Entertainment" style="width:100%;display:block;height:160px;object-fit:cover;" />
                        <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">Musical & artistic performances (planned)</p>
                        </div>
                      </div>
                    </td>
                    <td width="4%"></td>
                    <td width="48%" valign="top">
                      <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                        <img src="cid:crowdImg" alt="Crowd Engagement" style="width:100%;display:block;height:160px;object-fit:cover;" />
                        <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">🎭 Immersive Experience</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                </table>
                <!-- Full-width venue shot -->
                <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 10px 30px rgba(0,0,0,0.5);">
                   <img src="cid:stageWideImg" alt="TEDxAmman Venue" style="width:100%;display:block;" />
                   <div style="background-color:#1a1a1a;padding:14px;text-align:center;">
                     <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:13px;">The Roman Theater - Where Ideas Meet History</p>
                   </div>
                </div>
              </div>

              <!-- Event Details -->
              <div style="margin:40px 0 0;background-color:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);padding:25px;border-radius:14px;">
                <h4 style="margin:0 0 16px;color:#ffffff;font-size:15px;text-transform:uppercase;letter-spacing:2px;">📍 Event Details</h4>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;width:100px;"><strong>Event</strong></td><td style="font-size:14px;color:#a0a0a0;">TEDxAmman 2027</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Date</strong></td><td style="font-size:14px;color:#a0a0a0;">Planned: ${EVENT_2027.plannedDate}</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Location</strong></td><td style="font-size:14px;color:#a0a0a0;">${EVENT_2027.venues.map(v => v.name).join(', ')} — ${EVENT_2027.location} (planned)</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Doors</strong></td><td style="font-size:14px;color:#a0a0a0;">Arrival details to follow</td></tr>
                </table>
              </div>

              <!-- Terms -->
              <div style="margin:20px 0 0;background-color:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);padding:25px;border-radius:14px;">
                <h4 style="margin:0 0 12px;color:#ffffff;font-size:15px;text-transform:uppercase;letter-spacing:2px;">⚠️ Terms of Use</h4>
                <p style="margin:0 0 8px;font-size:12px;color:#a0a0a0;line-height:1.6;">Generally, the ticket holder's name is not required at the entrance. We only scan the QR code to verify its validity and usage. To avoid unauthorized use, please keep your QR code confidential.</p>
                <p style="margin:0 0 5px;font-size:12px;color:#a0a0a0;line-height:1.6;"><strong>Returns:</strong> Tickets are non-cancellable, non-refundable, and cannot be exchanged.</p>
                <p style="margin:0 0 5px;font-size:12px;color:#a0a0a0;line-height:1.6;"><strong>Refunds:</strong> In case of event cancellation, please contact the organizer directly.</p>
                <p style="margin:0;font-size:12px;color:#a0a0a0;line-height:1.6;"><strong>Liability:</strong> TEDxAmman accepts no responsibility for injury, illness, or loss of property.</p>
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
              <!-- Social Media Links -->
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
          <tr><td style="background:#e62b1e;height:5px;"></td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

export function renderAdminTicketEmail(buyerName: string, tickets: any[], orderId: string, isBuyer: boolean, financials: any = null): string {
  const isComplimentary = Number(financials?.totalCost ?? 0) === 0;
  const escapeEmailHtml = (value: unknown) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
  const safeBuyerName = escapeEmailHtml(buyerName);
  const safeOrderId = escapeEmailHtml(orderId);
  const qrCodesHTML = tickets.map((t) => `
    <div style="background-color:#ffffff;border-radius:12px;overflow:hidden;margin-bottom:30px;border:1px solid rgba(255,255,255,0.1);box-shadow:0 10px 30px rgba(0,0,0,0.5);">
      <div style="background-color:#e62b1e;padding:20px;text-align:center;color:#ffffff;position:relative;">
        <h3 style="margin:0;font-size:18px;text-transform:uppercase;letter-spacing:2px;font-weight:900;">${escapeEmailHtml(t.dbTicket.ticket_type)}</h3>
      </div>
      <div style="padding:30px;text-align:center;background-color:#f9f9f9;background-image:radial-gradient(#e0e0e0 1px, transparent 1px);background-size:20px 20px;">
        <h2 style="margin:0 0 10px;color:#121212;font-size:26px;font-weight:900;letter-spacing:-0.5px;">${escapeEmailHtml(t.dbTicket.full_name)}</h2>
        <p style="margin:0 0 25px;color:#555;font-size:15px;font-weight:600;">Please present this QR code at the gates.</p>
        <div style="background:#fff;padding:15px;border-radius:12px;display:inline-block;box-shadow:0 10px 25px rgba(0,0,0,0.1);border:2px solid #eee;">
          <div style="width:220px; height:220px; margin:0 auto;">
            <img src="cid:${t.cid}" alt="QR Code" style="width:220px;height:220px;display:block;" />
          </div>
        </div>
        <p style="margin:20px 0 0;font-size:12px;color:#888;font-family:monospace;letter-spacing:1px;">ID: ${escapeEmailHtml(t.dbTicket.id)}</p>
      </div>
    </div>
  `).join('');

  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Inter', Helvetica, Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:30px 0;background-color:#050505;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:#121212;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 10px 40px rgba(0,0,0,0.8);">
          <tr>
            <td style="background:#e62b1e;height:6px;box-shadow:0 0 15px rgba(230,43,30,0.6);"></td>
          </tr>
          <tr>
            <td style="padding:0;background-color:#000;position:relative;">
              <img src="cid:heroImg" alt="TEDxAmman Event" style="width:100%;display:block;border-bottom:1px solid rgba(230,43,30,0.3);" />
              <div style="background:linear-gradient(to top, rgba(18,18,18,1) 0%, rgba(18,18,18,0.7) 40%, rgba(18,18,18,0) 100%);padding:28px 28px;text-align:center;">
                <p style="margin:0;font-size:12px;color:#e62b1e;letter-spacing:5px;text-transform:uppercase;font-weight:800;">${EVENT_2027.theme}</p>
                <h1 style="margin:10px 0 5px;font-size:36px;color:#ffffff;font-weight:900;letter-spacing:-1px;">Your Tickets</h1>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:40px;background-color:#121212;">
              <p style="margin:0 0 20px;font-size:18px;color:#ffffff;font-weight:600;">Dear ${safeBuyerName},</p>

              <p style="margin:0 0 20px;font-size:16px;color:#a0a0a0;line-height:1.7;">
                Thank you for joining the <strong>${EVENT_2027.name} — ${EVENT_2027.theme}</strong> journey.
              </p>

              ${isBuyer ? `
              <div style="background:linear-gradient(145deg, rgba(230,43,30,0.08) 0%, rgba(230,43,30,0.01) 100%);border:1px solid rgba(230,43,30,0.25);border-radius:12px;padding:24px;border-left:4px solid #e62b1e;margin-bottom:25px;box-shadow:0 5px 15px rgba(0,0,0,0.2);">
                <p style="margin:0 0 12px;font-size:13px;color:#e62b1e;font-weight:800;text-transform:uppercase;letter-spacing:1.5px;">✅ ${isComplimentary ? 'Complimentary Access Confirmed' : 'Payment Confirmed'}</p>
                <p style="margin:0 0 8px;font-size:15px;color:#e0e0e0;"><strong>Transaction Number:</strong> ${safeOrderId}</p>
                <p style="margin:0 0 12px;font-size:15px;color:#e0e0e0;"><strong>Total Tickets:</strong> ${tickets.length}</p>
                ${financials && (financials.discountAmount > 0 || financials.serviceCharge > 0) ? `
                <div style="background:rgba(0,0,0,0.2);padding:10px;border-radius:8px;margin-bottom:12px;">
                  <p style="margin:0 0 4px;font-size:13px;color:#aaa;display:flex;justify-content:space-between;"><span>Total Amount:</span> <span>${financials.baseCost.toFixed(2)} JOD</span></p>
                  ${financials.discountAmount > 0 ? `<p style="margin:0 0 4px;font-size:13px;color:#e62b1e;display:flex;justify-content:space-between;"><span>Discount:</span> <span>- ${financials.discountAmount.toFixed(2)} JOD</span></p>` : ''}
                  ${financials.serviceCharge > 0 ? `<p style="margin:0 0 4px;font-size:13px;color:#aaa;display:flex;justify-content:space-between;"><span>Online Fees:</span> <span>+ ${financials.serviceCharge.toFixed(2)} JOD</span></p>` : ''}
                  <p style="margin:4px 0 0;font-size:14px;color:#fff;font-weight:bold;border-top:1px solid #333;padding-top:4px;display:flex;justify-content:space-between;"><span>Order Total:</span> <span>${financials.totalCost.toFixed(2)} JOD</span></p>
                </div>
                ` : ''}
                <p style="margin:0 0 12px;font-size:15px;color:#e0e0e0;">${isComplimentary ? 'Your complimentary allocation has been approved and securely recorded by the TEDxAmman Management Team.' : 'Thank you for your recent purchase. Your payment has been successfully processed.'}</p>
                <p style="margin:0;font-size:14px;color:#a0a0a0;">📄 Your comprehensive PDF transaction receipt & printable tickets are attached to this email.</p>
              </div>
              ` : `
              <div style="background:linear-gradient(145deg, rgba(255,255,255,0.03) 0%, transparent 100%);border:1px solid rgba(255,255,255,0.05);border-radius:12px;padding:20px;margin-bottom:25px;">
                <p style="margin:0;font-size:14px;color:#a0a0a0;">📄 A printable PDF copy of your ticket and the event Terms & Conditions is attached to this email. Please download it for your records.</p>
              </div>
              `}

              <div style="margin-bottom:35px;">
                <p style="margin:0 0 15px;font-size:16px;color:#ffffff;font-weight:600;">Congratulations! Please find attached your ticket. Make sure to:</p>
                <ul style="color:#a0a0a0;font-size:15px;line-height:1.7;margin:0;padding-left:20px;">
                  <li style="margin-bottom:10px;">Bring the attached ticket (QR-Code) with you to the event.</li>
                  <li style="margin-bottom:10px;">Do not share your ticket or post it on social media. Your QR-Code is your responsibility from now on.</li>
                  <li>The allowed entrances for the owner of this ticket are listed on the PDF.</li>
                </ul>
              </div>

              <!-- Download CTA -->
              <div style="text-align:center;margin-bottom:35px;">
                <p style="color:#ffffff;font-size:16px;font-weight:bold;margin:0 0 10px;">Save Your Tickets Now</p>
                <p style="color:#a0a0a0;font-size:14px;margin:0;">Make sure to download the attached PDF. It contains your high-resolution QR entry passes and gate assignments.</p>
              </div>

              <h3 style="color:#ffffff;border-bottom:2px solid rgba(230,43,30,0.3);padding-bottom:12px;margin-bottom:30px;font-size:20px;letter-spacing:1px;">Your Entry QR Codes</h3>
              ${qrCodesHTML}

              <!-- Visual Collage -->
              <div style="margin-top:40px;">
                <h3 style="color:#ffffff;margin-bottom:20px;font-size:20px;letter-spacing:1px;text-align:center;">A glimpse of TEDxAmman 2025</h3>
                <!-- Row 1: Speaker + Audience -->
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td width="48%" valign="top">
                      <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                        <img src="cid:speakerImg" alt="World-Class Speakers" style="width:100%;display:block;height:160px;object-fit:cover;" />
                        <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">🎤 World-Class Speakers</p>
                        </div>
                      </div>
                    </td>
                    <td width="4%"></td>
                    <td width="48%" valign="top">
                      <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                        <img src="cid:audienceImg" alt="4000+ Audience" style="width:100%;display:block;height:160px;object-fit:cover;" />
                        <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">4,000+ expected attendees</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                </table>
                <!-- Row 2: Concert + Crowd -->
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td width="48%" valign="top">
                      <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                        <img src="cid:confImg" alt="Live Entertainment" style="width:100%;display:block;height:160px;object-fit:cover;" />
                        <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">Musical & artistic performances (planned)</p>
                        </div>
                      </div>
                    </td>
                    <td width="4%"></td>
                    <td width="48%" valign="top">
                      <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 5px 15px rgba(0,0,0,0.3);">
                        <img src="cid:crowdImg" alt="Crowd Engagement" style="width:100%;display:block;height:160px;object-fit:cover;" />
                        <div style="background-color:#1a1a1a;padding:10px;text-align:center;">
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">🎭 Immersive Experience</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                </table>
                <!-- Full-width venue shot -->
                <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 10px 30px rgba(0,0,0,0.5);">
                   <img src="cid:stageWideImg" alt="TEDxAmman Venue" style="width:100%;display:block;" />
                   <div style="background-color:#1a1a1a;padding:14px;text-align:center;">
                     <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:13px;">TEDxAmman Conference · Where Ideas Meet History</p>
                   </div>
                </div>
              </div>

              <div style="margin:40px 0 0;background-color:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.05);padding:25px;border-radius:12px;">
                <h4 style="margin:0 0 15px;color:#ffffff;font-size:16px;text-transform:uppercase;letter-spacing:1px;">Event Details</h4>
                <p style="margin:0 0 8px;font-size:15px;color:#a0a0a0;line-height:1.6;"><strong>Event:</strong> TEDxAmman 2027</p>
                <p style="margin:0 0 8px;font-size:15px;color:#a0a0a0;line-height:1.6;"><strong>Planned date:</strong> ${EVENT_2027.plannedDate}</p>
                <p style="margin:0 0 8px;font-size:15px;color:#a0a0a0;line-height:1.6;"><strong>Planned venues:</strong> ${EVENT_2027.venues.map(v => v.name).join(', ')} — ${EVENT_2027.location}</p>
                <p style="margin:0;font-size:15px;color:#a0a0a0;line-height:1.6;"><strong>Arrival details:</strong> Will be shared through official TEDxAmman communications</p>
              </div>

              <div style="margin:40px 0 0;background-color:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.05);padding:25px;border-radius:12px;">
                <h4 style="margin:0 0 15px;color:#ffffff;font-size:16px;text-transform:uppercase;letter-spacing:1px;">Terms of Use</h4>
                <p style="margin:0 0 10px;font-size:13px;color:#a0a0a0;line-height:1.6;">⚠️ Generally, the ticket holder's name is not required at the entrance. We only scan the QR code to verify its validity and usage. To avoid unauthorized use, please keep your QR code confidential and do not share it with others.</p>
                <p style="margin:0 0 5px;font-size:13px;color:#a0a0a0;line-height:1.6;"><strong>Returns:</strong> Tickets are non-cancellable, non-refundable, and cannot be exchanged.</p>
                <p style="margin:0 0 5px;font-size:13px;color:#a0a0a0;line-height:1.6;"><strong>Refunds:</strong> In case of event cancellation, postponement, or date change, please contact the event organizer directly for refund processing.</p>
                <p style="margin:0 0 5px;font-size:13px;color:#a0a0a0;line-height:1.6;"><strong>Liability:</strong> TEDxAmman accepts no responsibility for injury, illness, or loss of property during the event.</p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0a0a0a;padding:35px 40px;text-align:center;border-top:1px solid rgba(255,255,255,0.04);">
              <div style="margin-bottom:16px;font-family:Arial,Helvetica,sans-serif;font-size:27px;line-height:1;font-weight:900;letter-spacing:-1.5px;"><span style="color:#e62b1e;">TEDx</span><span style="color:#ffffff;">Amman</span></div>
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
                <p style="margin:0 0 4px;font-size:10px;color:#444;">Amman, Jordan &nbsp;|&nbsp; © ${new Date().getFullYear()} TEDxAmman. All rights reserved.</p>
                <p style="margin:0;font-size:10px;color:#333;">This conference is independently organized under license from TED.</p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#e62b1e;height:6px;"></td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}
