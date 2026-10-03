import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { sendSecureEmail, EMAIL_CONFIG } from '../shared/email-utils';
import { assertTicketAvailability } from '../shared/ticket-availability';
import { calculateCheckout, CheckoutValidationError } from '../shared/ticket-checkout';
import { generateBrandedTicketQr } from '../shared/branded-ticket-qr';
import { enforcePublicRateLimit, parsePublicBody, publicEmail, publicText, PublicRequestError, trustedClientIp } from '../shared/public-request';
import { getCorsHeaders } from '../shared/admin-security';

// @ts-ignore
import PDFDocument from 'pdfkit';

// SMTP_CONFIG is now centralized in email-utils.ts

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: any;
if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

// Helper to format date
const formatDate = () => {
  return new Date().toLocaleString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman'
  }) + ' (Amman Time)';
};

// Try to load the Roman Theater image locally (works in dev, or if bundled)
let romanTheaterImage: Buffer | null = null;
try {
  // Use the iconic main stage photo as the PDF hero
  const imgPath = path.join(process.cwd(), 'src', 'assets', 'tedxamman_54968990630_o.jpg');
  if (fs.existsSync(imgPath)) {
    romanTheaterImage = fs.readFileSync(imgPath);
  } else {
    // Fallback to old image
    const fallback = path.join(process.cwd(), 'src', 'assets', 'romanethaeteratnight.jpg');
    if (fs.existsSync(fallback)) romanTheaterImage = fs.readFileSync(fallback);
  }
} catch (e) {
  console.log("Could not load roman theater image locally.");
}

// Load Email Images - 7 branded images for premium emails
let emailImgHero: Buffer | null = null;       // Main stage with speaker + TEDxAmman branding
let emailImgAudience: Buffer | null = null;    // 4000+ audience panorama
let emailImgConf: Buffer | null = null;        // Band performing with purple lights
let emailImgSpeaker: Buffer | null = null;     // Speaker on stage
let emailImgCrowd: Buffer | null = null;       // Close crowd engagement
let emailImgStageWide: Buffer | null = null;   // Wide venue/stage shot
try {
  const assetsDir = path.join(process.cwd(), 'src', 'assets');
  if (fs.existsSync(assetsDir)) {
    emailImgHero = fs.readFileSync(path.join(assetsDir, 'tedxamman_54968990630_o.jpg'));
    emailImgAudience = fs.readFileSync(path.join(assetsDir, 'audience.jpg'));
    emailImgConf = fs.readFileSync(path.join(assetsDir, 'tedxamman-conference_54984123942_o.jpg'));
    emailImgSpeaker = fs.readFileSync(path.join(assetsDir, 'stage_speaker.jpg'));
    emailImgCrowd = fs.readFileSync(path.join(assetsDir, 'tedxamman_54968944189_o.jpg'));
    emailImgStageWide = fs.readFileSync(path.join(assetsDir, 'hero_venue.jpg'));
  }
} catch (e) {
  console.log("Could not load email images.");
}

/* ─────────────────────────────────────────────────────────────
   Generate Branded PDF Receipt & Tickets
   ───────────────────────────────────────────────────────────── */
async function generateReceiptPDF(buyer: any, attendees: any[], ticketType: string, totalCost: number, orderId: string, ticketsWithQR: any[], includeReceipt: boolean = true, financials: any = null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, bottom: 10, left: 50, right: 50 },
      bufferPages: true,
      autoFirstPage: false,
      info: {
        Title: `TEDxAmman 2027 Tickets - Order #${orderId}`,
        Author: 'TEDxAmman',
        Subject: 'Tickets and Receipt',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const RED = '#e62b1e';
    const DARK = '#121212';
    const GRAY = '#666666';
    const LIGHT_GRAY = '#f9f9f9';
    // A4 width is 595.28 points
    const A4_WIDTH = 595.28;
    const pageWidth = A4_WIDTH - 100;

    /* =========================================================
       PAGE 1: THE FINANCIAL RECEIPT (If Applicable)
       ========================================================= */
    if (includeReceipt) {
      doc.addPage();

      // Header Bar
      doc.rect(0, 0, A4_WIDTH, 90).fill(DARK);
      doc.rect(0, 85, A4_WIDTH, 5).fill(RED);

      // TEDx Logo text
      doc.fontSize(28).fill(RED);
      doc.font('Helvetica-Bold').text('TEDx', 50, 28, { continued: true });
      doc.fill('#ffffff').text('Amman', { continued: false });
      doc.fontSize(10).fill('#999999').font('Helvetica');
      doc.text('x = independently organized TED event', 50, 60);

      doc.fontSize(14).fill('#ffffff').font('Helvetica-Bold');
      doc.text('Theme To Be Announced', A4_WIDTH - 180, 35, { width: 130, align: 'right' });
      doc.fontSize(9).fill('#999999').font('Helvetica');
      doc.text('Transaction Receipt', A4_WIDTH - 180, 55, { width: 130, align: 'right' });

      let yPos = 120;

      doc.fontSize(22).fill(DARK).font('Helvetica-Bold');
      doc.text('Transaction Receipt', 50, yPos);

      // Status Badge
      doc.rect(A4_WIDTH - 130, yPos - 5, 80, 24).fill('#e8f5e9');
      doc.fontSize(10).fill('#2e7d32').font('Helvetica-Bold');
      doc.text('PAID / CONFIRMED', A4_WIDTH - 130, yPos + 2, { width: 80, align: 'center' });

      // Draw a rotated PAID stamp
      doc.save();
      doc.translate(A4_WIDTH - 150, yPos + 60);
      doc.rotate(-30);
      doc.fontSize(36).fillOpacity(0.2).fill('#2e7d32').font('Helvetica-Bold');
      doc.text('PAID', 0, 0);
      doc.restore();

      yPos += 35;

      doc.fontSize(10).fill(GRAY).font('Helvetica');
      doc.text(`Transaction Date: ${formatDate()}`, 50, yPos);
      yPos += 15;
      doc.text(`Transaction / Ticket Number: ${orderId}`, 50, yPos);
      yPos += 30;

      doc.rect(50, yPos, pageWidth, 2).fill(RED);
      yPos += 20;

      // Buyer Information
      doc.fontSize(12).fill(DARK).font('Helvetica-Bold');
      doc.text('Buyer Information', 50, yPos);
      yPos += 20;

      doc.fontSize(10).fill(GRAY).font('Helvetica-Bold');
      doc.text('Name:', 50, yPos, { width: 80 });
      doc.font('Helvetica').fill(DARK).text(buyer.fullName, 130, yPos);
      yPos += 15;

      doc.font('Helvetica-Bold').fill(GRAY).text('Email:', 50, yPos, { width: 80 });
      doc.font('Helvetica').fill(DARK).text(buyer.email, 130, yPos);
      yPos += 15;

      doc.font('Helvetica-Bold').fill(GRAY).text('Phone:', 50, yPos, { width: 80 });
      doc.font('Helvetica').fill(DARK).text(buyer.phoneNumber, 130, yPos);
      yPos += 30;

      // Order Summary
      doc.fontSize(12).fill(DARK).font('Helvetica-Bold');
      doc.text('Order Summary', 50, yPos);
      yPos += 20;

      doc.rect(50, yPos, pageWidth, 30).fill(LIGHT_GRAY);
      doc.fontSize(10).fill(GRAY).font('Helvetica-Bold');
      doc.text('Description', 60, yPos + 10);
      doc.text('Qty', 350, yPos + 10);
      doc.text('Total (JOD)', 450, yPos + 10, { width: 60, align: 'right' });
      yPos += 40;

      doc.fontSize(10).fill(DARK).font('Helvetica');
      doc.text(`TEDxAmman 2027 - ${ticketType}`, 60, yPos);
      doc.text(`${attendees.length}`, 350, yPos);
      const baseCost = financials ? financials.baseCost : totalCost;
      doc.text(`${baseCost.toFixed(2)} JOD`, 450, yPos, { width: 60, align: 'right' });
      yPos += 20;

      if (financials && financials.discountAmount > 0) {
        doc.fontSize(10).fill(RED).font('Helvetica');
        doc.text('Discount Applied', 60, yPos);
        doc.text(`- ${financials.discountAmount.toFixed(2)} JOD`, 450, yPos, { width: 60, align: 'right' });
        yPos += 20;
      }

      if (financials && financials.serviceCharge > 0) {
        doc.fontSize(10).fill(GRAY).font('Helvetica');
        doc.text('Online Fees', 60, yPos);
        doc.text(`+ ${financials.serviceCharge.toFixed(2)} JOD`, 450, yPos, { width: 60, align: 'right' });
        yPos += 20;
      }

      doc.rect(50, yPos, pageWidth, 1).fill('#dddddd');
      yPos += 15;

      doc.fontSize(12).fill(DARK).font('Helvetica-Bold');
      doc.text('Total Paid:', 350, yPos);
      doc.fill(RED).text(`${totalCost.toFixed(2)} JOD`, 450, yPos, { width: 60, align: 'right' });
      yPos += 50;

      // Attendees Roster
      doc.fontSize(12).fill(DARK).font('Helvetica-Bold');
      doc.text('Attendee Roster', 50, yPos);
      yPos += 20;

      doc.rect(50, yPos, pageWidth, 24).fill(LIGHT_GRAY);
      doc.fontSize(9).fill(GRAY).font('Helvetica-Bold');
      doc.text('#', 60, yPos + 7);
      doc.text('Name', 90, yPos + 7);
      doc.text('Email', 250, yPos + 7);
      doc.text('Age', 430, yPos + 7);
      doc.text('Gender', 470, yPos + 7);
      yPos += 30;

      attendees.forEach((attendee, i) => {
        if (yPos > 700) { doc.addPage(); yPos = 50; }
        doc.fontSize(9).fill(DARK).font('Helvetica');
        doc.text(`${i + 1}`, 60, yPos);
        doc.text(attendee.fullName, 90, yPos);
        doc.text(attendee.email, 250, yPos);
        doc.text(attendee.age, 430, yPos);
        doc.text(attendee.sex, 470, yPos);
        yPos += 20;
      });
    }

    /* =========================================================
       PAGE 2..N: INDIVIDUAL TICKETS - Enhanced Design
       ========================================================= */
    ticketsWithQR.forEach((t) => {
      doc.addPage();

      // Full page dark background
      doc.rect(0, 0, A4_WIDTH, doc.page.height).fill(DARK);

      // Tier color based on ticket type
      const tierType = t.dbTicket.ticket_type.toLowerCase();
      let TIER_COLOR = RED;
      if (tierType.includes('networking') || tierType.includes('dinner')) TIER_COLOR = '#b8860b';
      else if (tierType.includes('orchestra') || tierType.includes('vip')) TIER_COLOR = '#e62b1e';
      else if (tierType.includes('prima') || tierType.includes('class a')) TIER_COLOR = '#c0392b';
      else if (tierType.includes('media') || tierType.includes('class b')) TIER_COLOR = '#922b21';

      // Security Watermark (diagonal TEDxAmman text across the page)
      doc.save();
      doc.fontSize(60).fillOpacity(0.03).fill('#ffffff').font('Helvetica-Bold');
      for (let wy = -100; wy < 900; wy += 200) {
        doc.save();
        doc.translate(A4_WIDTH / 2, wy);
        doc.rotate(-35);
        doc.text('TEDxAmman', -200, 0);
        doc.restore();
      }
      doc.restore();
      doc.fillOpacity(1); // Reset opacity

      // Hero Image
      if (romanTheaterImage) {
        doc.image(romanTheaterImage, 0, 0, { width: A4_WIDTH, height: 250 });
        const grad = doc.linearGradient(0, 150, 0, 250);
        grad.stop(0, DARK, 0);
        grad.stop(1, DARK, 1);
        doc.rect(0, 150, A4_WIDTH, 100).fill(grad);
      } else {
        doc.rect(0, 0, A4_WIDTH, 250).fill('#0a0a0a');
      }

      // Ticket Top Bar - Tier colored
      doc.rect(50, 220, A4_WIDTH - 100, 5).fill(TIER_COLOR);

      // Ticket Content Area
      doc.rect(50, 225, A4_WIDTH - 100, 410).fill('#ffffff');

      // Ticket Number Badge (top right of ticket)
      const ticketShortId = `TKT-${t.dbTicket.id.split('-')[0].toUpperCase().slice(0, 6)}`;
      doc.rect(A4_WIDTH - 195, 232, 135, 26).fill(TIER_COLOR);
      doc.fontSize(11).fill('#ffffff').font('Helvetica-Bold');
      doc.text(ticketShortId, A4_WIDTH - 190, 238, { width: 125, align: 'center' });

      // TEDx Logo on Ticket
      doc.fontSize(32).fill(RED).font('Helvetica-Bold');
      doc.text('TEDx', 80, 260, { continued: true });
      doc.fill(DARK).text('Amman', { continued: false });
      doc.fontSize(10).fill(GRAY).font('Helvetica');
      doc.text('Theme To Be Announced', 80, 295);

      doc.fontSize(18).fill(DARK).font('Helvetica-Bold');
      doc.text('ENTRY PASS', A4_WIDTH - 250, 270, { width: 170, align: 'right' });
      doc.fontSize(12).fill(TIER_COLOR).font('Helvetica-Bold');
      doc.text(t.dbTicket.ticket_type.toUpperCase(), A4_WIDTH - 250, 292, { width: 170, align: 'right' });

      // Separator
      doc.rect(80, 330, doc.page.width - 160, 1).fill('#eeeeee');

      // Attendee Details
      doc.fontSize(10).fill(GRAY).font('Helvetica');
      doc.text('Admit One:', 80, 350);
      doc.fontSize(24).fill(DARK).font('Helvetica-Bold');
      doc.text(t.dbTicket.full_name, 80, 368);

      // Event Details - Two column layout
      const leftCol = 80;
      const rightCol = 300;
      let detY = 410;

      doc.fontSize(9).fill(TIER_COLOR).font('Helvetica-Bold');
      doc.text('EVENT', leftCol, detY);
      doc.fontSize(10).fill(GRAY).font('Helvetica');
      doc.text('TEDxAmman 2027', leftCol, detY + 12);

      doc.fontSize(9).fill(TIER_COLOR).font('Helvetica-Bold');
      doc.text('DATE', rightCol, detY);
      doc.fontSize(10).fill(GRAY).font('Helvetica');
      doc.text('Saturday, 10 July 2027', rightCol, detY + 12);

      detY += 40;
      doc.fontSize(9).fill(TIER_COLOR).font('Helvetica-Bold');
      doc.text('LOCATION', leftCol, detY);
      doc.fontSize(10).fill(GRAY).font('Helvetica');
      doc.text('Roman Theater, Downtown Amman', leftCol, detY + 12);

      doc.fontSize(9).fill(TIER_COLOR).font('Helvetica-Bold');
      doc.text('DOORS OPEN', rightCol, detY);
      doc.fontSize(10).fill(GRAY).font('Helvetica');
      doc.text('12:00 PM', rightCol, detY + 12);

      // Gate Assignment - Prominent display
      detY += 40;
      const gate = tierType.includes('networking') || tierType.includes('dinner') || tierType.includes('orchestra') || tierType.includes('vip') ? 'VIP Entrance' : 'Main Gate';
      doc.rect(leftCol, detY, 180, 28).fill(TIER_COLOR);
      doc.fontSize(10).fill('#ffffff').font('Helvetica-Bold');
      doc.text(`🚪 GATE: ${gate.toUpperCase()}`, leftCol + 10, detY + 8, { width: 160 });

      // ── Tear-off dashed line ──
      const tearY = 540;
      for (let dx = 60; dx < A4_WIDTH - 60; dx += 12) {
        doc.rect(dx, tearY, 6, 1.5).fill('#cccccc');
      }
      doc.fontSize(7).fill('#aaaaaa').font('Helvetica');
      doc.text('✂ TEAR HERE', A4_WIDTH / 2 - 25, tearY - 10);

      // ── QR Code Section (below tear line) ──
      doc.rect(50, tearY + 10, A4_WIDTH - 100, 210).fill('#ffffff');

      // "SCAN FOR ENTRY" label
      doc.fontSize(14).fill(DARK).font('Helvetica-Bold');
      doc.text('SCAN FOR ENTRY', 80, tearY + 30);
      doc.fontSize(9).fill(GRAY).font('Helvetica');
      doc.text('Present this QR code at the gates', 80, tearY + 48);

      // Canonical branded QR. This exact PNG is also embedded in the email.
      try {
        const qrBuffer = Buffer.from(t.base64Data, 'base64');
        doc.roundedRect(A4_WIDTH - 252, tearY + 12, 194, 194, 10).fill('#f7f7f7');
        doc.image(qrBuffer, A4_WIDTH - 247, tearY + 17, { width: 184, height: 184 });

        doc.fontSize(8).fill(GRAY).font('Helvetica');
        doc.text(ticketShortId, A4_WIDTH - 252, tearY + 210, { width: 194, align: 'center' });
      } catch (e) {
        doc.text('QR Code rendering failed', A4_WIDTH - 230, tearY + 80);
      }

      // Ticket ID at bottom
      doc.fontSize(8).fill(GRAY).font('Helvetica');
      doc.text(`Ticket ID: ${t.dbTicket.id}`, 80, tearY + 190);

      // Footer on ticket - Security Notice
      doc.rect(50, tearY + 220, A4_WIDTH - 100, 1).fill('#eeeeee');
      doc.fontSize(8).fill(RED).font('Helvetica-Bold');
      doc.text('SECURITY:', 80, tearY + 230);
      doc.fontSize(8).fill('#555555').font('Helvetica');
      doc.text('Please bring a valid government-issued ID. Security check is strictly required for entry.', 130, tearY + 230, { width: A4_WIDTH - 220 });
    });

    /* =========================================================
       PAGE N+1: TERMS AND CONDITIONS
       ========================================================= */
    doc.addPage();
    doc.rect(0, 0, A4_WIDTH, 90).fill(DARK);
    doc.rect(0, 85, A4_WIDTH, 5).fill(RED);

    doc.fontSize(24).fill('#ffffff').font('Helvetica-Bold');
    doc.text('Terms & Conditions', 50, 35);

    let ty = 120;
    const addRule = (title: string, desc: string) => {
      if (ty > 700) { doc.addPage(); ty = 50; }
      doc.fontSize(12).fill(RED).font('Helvetica-Bold');
      doc.text(title, 50, ty);
      ty += 15;
      doc.fontSize(10).fill(DARK).font('Helvetica');
      doc.text(desc, 50, ty, { width: pageWidth, lineGap: 3 });
      ty += doc.heightOfString(desc, { width: pageWidth }) + 20;
    };

    addRule('1. General Conditions', 'Age limit is 12+. Ticket resale is strictly prohibited. Tickets are non-cancellable, non-refundable, and cannot be switched. The organizer accepts no liability for any injury, illness, death, or loss/damage to personal effects.');
    addRule('2. Entry Policy', 'Organizers reserve the right to refuse entry or eject any person whose behavior negatively affects others. There is no re-entry for security reasons. Each barcode admits exactly one entry per scan. Wristbands provided at entry must be worn at all times.');
    addRule('3. Security', 'Body and bag searches are a strict condition of entry. Prohibited items include: illegal substances, weapons, sharp tools, flammables, laser pens, large bags, glass, outside food and drinks, professional cameras, and drones.');
    addRule('4. Media & Recording', 'By attending, you consent to photo, audio, and video recording for media and promotional use. The event will be filmed and recorded; purchasing a ticket confirms your consent to be featured as part of the audience.');
    addRule('5. Attendance', 'Ticket holders are exclusively responsible for confirming the event date, time, location, and age restrictions. Early arrival is highly recommended. Late entry may be refused without any right to compensation.');

    // Footer with social links
    const pageCount = doc.bufferedPageRange();
    for (let i = 0; i < pageCount.count; i++) {
      doc.switchToPage(i);
      const footerY = doc.page.height - 50;
      doc.rect(0, footerY, A4_WIDTH, 50).fill(DARK);
      doc.rect(0, footerY, A4_WIDTH, 2).fill(RED);
      doc.fontSize(9).fill('#ffffff').font('Helvetica-Bold');
      doc.text('TEDxAmman', 50, footerY + 10, { continued: true, lineBreak: false });
      doc.fill('#999999').font('Helvetica');
      doc.text(' | Where Ideas Meet History', { continued: false, lineBreak: false });
      doc.fontSize(8).fill('#888888').font('Helvetica');
      doc.text('TEDxAmman.org  •  instagram.com/tedx_amman  •  facebook.com/TEDxAmman  •  linkedin.com/company/TEDxAmman', 50, footerY + 25, { lineBreak: false });
      doc.fontSize(7).fill('#666666').font('Helvetica');
      doc.text(`© ${new Date().getFullYear()} TEDxAmman - Independently organized under license from TED`, 50, footerY + 38, { lineBreak: false });
    }

    doc.end();
  });
}

/* ─────────────────────────────────────────────────────────────
   Premium Email Generation
   ───────────────────────────────────────────────────────────── */
function generatePremiumEmailHTML(buyerName: string, tickets: any[], orderId: string, isBuyer: boolean, financials: any = null): string {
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
            <h3 style="margin:0;font-size:20px;color:#ffffff;text-transform:uppercase;letter-spacing:2px;font-weight:900;">${t.dbTicket.ticket_type}</h3>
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
        <h2 style="margin:0;color:#ffffff;font-size:26px;font-weight:900;letter-spacing:-0.5px;">${t.dbTicket.full_name}</h2>
      </div>

      <!-- QR Code -->
      <div style="padding:20px 24px 24px;text-align:center;background-color:#1a1a1a;">
        <div style="background:#ffffff;padding:16px;border-radius:14px;display:inline-block;box-shadow:0 8px 25px rgba(0,0,0,0.3);border:3px solid ${tier.badge};">
          <div style="width:240px;height:240px;margin:0 auto;">
            <img src="cid:${t.cid}" alt="QR Code" style="width:240px;height:240px;display:block;border-radius:4px;" />
          </div>
        </div>
        <p style="margin:14px 0 0;font-size:11px;color:#e62b1e;font-weight:800;text-transform:uppercase;letter-spacing:3px;">Scan for Entry</p>
        <p style="margin:6px 0 0;font-size:10px;color:#555;font-family:monospace;letter-spacing:1px;">${t.dbTicket.id}</p>
      </div>

      <!-- Event Details Mini Bar -->
      <div style="background-color:#111;padding:14px 24px;border-top:1px solid rgba(255,255,255,0.05);">
        <table width="100%" cellpadding="0" cellspacing="0"><tr>
          <td style="font-size:11px;color:#888;">📅 Sat, 10 Jul 2027</td>
          <td style="font-size:11px;color:#888;text-align:center;">📍 Roman Theater</td>
          <td style="font-size:11px;color:#888;text-align:right;">🕐 12:00 PM</td>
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
        <tr><td style="font-size:14px;color:#e0e0e0;padding:4px 0;"><strong>Order ID:</strong></td><td style="font-size:14px;color:#fff;text-align:right;font-family:monospace;">${orderId}</td></tr>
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
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#121212;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 15px 50px rgba(0,0,0,0.8);">
          <!-- Top Accent Bar -->
          <tr><td style="background:#e62b1e;height:5px;box-shadow:0 0 20px rgba(230,43,30,0.5);"></td></tr>

          <!-- Logo Header -->
          <tr>
            <td style="padding:24px 40px;background-color:#0a0a0a;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">
              <span style="font-size:32px;font-weight:900;color:#e62b1e;letter-spacing:-1.5px;line-height:1;">TEDx</span><span style="font-size:32px;font-weight:900;color:#ffffff;letter-spacing:-1.5px;line-height:1;">Amman</span>
              <p style="margin:8px 0 0;font-size:11px;color:#e62b1e;letter-spacing:5px;text-transform:uppercase;font-weight:800;">Theme To Be Announced</p>
            </td>
          </tr>

          <!-- Hero Image -->
          <tr>
            <td style="padding:0;background-color:#000;position:relative;">
              <img src="cid:heroImg" alt="TEDxAmman Event" style="width:100%;display:block;border-bottom:1px solid rgba(230,43,30,0.2);" />
              <div style="background:linear-gradient(to top, rgba(18,18,18,1) 0%, rgba(18,18,18,0.6) 50%, rgba(18,18,18,0) 100%);padding:60px 40px 25px;text-align:center;position:absolute;bottom:0;left:0;right:0;">
                <h1 style="margin:0;font-size:34px;color:#ffffff;font-weight:900;letter-spacing:-0.5px;">Your Tickets Are Ready</h1>
              </div>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:40px;background-color:#121212;">
              <p style="margin:0 0 20px;font-size:18px;color:#ffffff;font-weight:600;">Dear ${buyerName},</p>
              <p style="margin:0 0 25px;font-size:15px;color:#a0a0a0;line-height:1.7;">
                Thank you for joining the <strong style="color:#e0e0e0;">"TEDxAmman Conference and TEDx Global Idea Search"</strong> event. We're thrilled to have you!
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
                <h3 style="color:#ffffff;margin-bottom:20px;font-size:20px;letter-spacing:1px;text-align:center;">What to Expect</h3>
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
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">👥 4,000+ Attendees</p>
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
                          <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">🎸 AutoStrad Band & DJ</p>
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
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Date</strong></td><td style="font-size:14px;color:#a0a0a0;">Saturday, 10 July 2027</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Location</strong></td><td style="font-size:14px;color:#a0a0a0;">Roman Theater, Downtown Amman</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Doors</strong></td><td style="font-size:14px;color:#a0a0a0;">Open at 12:00 PM</td></tr>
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


export const handler = async (event: any) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: 'Method Not Allowed' };

  if (!supabase) return { statusCode: 500, headers, body: JSON.stringify({ error: 'Supabase credentials missing.' }) };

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
    const paymentToken = payload.paymentToken == null || payload.paymentToken === '' ? null : publicText(payload.paymentToken, 'Payment token', 10000);
    const paymentSessionId = payload.paymentSessionId == null || payload.paymentSessionId === '' ? null : publicText(payload.paymentSessionId, 'Payment session', 100);
    const deliveryAddress = payload.deliveryAddress == null || payload.deliveryAddress === '' ? '' : publicText(payload.deliveryAddress, 'Delivery address', 500);

    if (attendees.length === 0 || attendees.length > 10) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing required fields or attendees array' }) };
    }

    const buyer = attendees[0];
    const buyerEmail = buyer.email;
    await enforcePublicRateLimit(supabase, event, 'purchase-ticket', buyerEmail);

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
    const isGatewayPayment = paymentMethod === 'credit_card' || paymentMethod === 'apple_pay';

    if (isGatewayPayment && (!paymentSessionId || typeof paymentToken !== 'string' || paymentToken.length < 8 || paymentToken.length > 10000)) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'A completed secure payment session is required.' }) };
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

      // 1. Fetch the payment session
      const { data: session, error: sessionError } = await supabase
        .from('payment_sessions')
        .select('*')
        .eq('session_id', paymentSessionId)
        .single();

      if (sessionError || !session) {
        console.error('FRAUD ALERT: Invalid payment session ID:', paymentSessionId, 'IP:', clientIp);
        await supabase.from('audit_logs').insert({
          action: 'FRAUD_ATTEMPT',
          entity_type: 'PAYMENT',
          entity_id: paymentSessionId || 'unknown',
          reason: `Invalid payment session ID: ${paymentSessionId}`,
          ip_address: clientIp,
          user_agent: event.headers['user-agent'] || 'unknown'
        });
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Invalid payment session. Please start a new payment.' }) };
      }

      // 2. Check session is PENDING (not already used)
      if (session.status !== 'PENDING') {
        console.error('FRAUD ALERT: Payment session already consumed:', paymentSessionId, 'Status:', session.status);
        await supabase.from('audit_logs').insert({
          action: 'FRAUD_ATTEMPT',
          entity_type: 'PAYMENT',
          entity_id: paymentSessionId,
          reason: `Attempted reuse of payment session (status: ${session.status})`,
          ip_address: clientIp,
          user_agent: event.headers['user-agent'] || 'unknown'
        });
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'This payment session has already been used.' }) };
      }

      // 3. Check session hasn't expired (30 minute window)
      if (new Date(session.expires_at) < new Date()) {
        await supabase.from('payment_sessions').update({ status: 'EXPIRED' }).eq('session_id', paymentSessionId);
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Payment session expired. Please start a new payment.' }) };
      }

      // 4. Verify the server-created session is bound to this exact checkout.
      const expectedAmount = parseFloat(session.expected_amount);
      const checkoutMismatch = Math.abs(expectedAmount - totalCost) > 0.001
        || session.ticket_type !== checkout.ticketType
        || Number(session.quantity) !== checkout.quantity
        || (session.payment_method && session.payment_method !== checkout.paymentMethod)
        || (session.promo_code_id || null) !== checkout.promoCodeId;
      const ipMismatch = session.client_ip && session.client_ip !== 'unknown' && clientIp !== 'unknown' && session.client_ip !== clientIp;
      if (checkoutMismatch || ipMismatch) {
        console.error('FRAUD ALERT: Payment session binding mismatch', paymentSessionId, clientIp);
        await supabase.from('audit_logs').insert({
          action: 'FRAUD_ATTEMPT',
          entity_type: 'PAYMENT',
          entity_id: paymentSessionId,
          reason: checkoutMismatch ? 'Payment session checkout details did not match.' : 'Payment session IP binding did not match.',
          ip_address: clientIp,
          user_agent: event.headers['user-agent'] || 'unknown'
        });
        return { statusCode: 403, headers, body: JSON.stringify({ error: 'Payment session verification failed.' }) };
      }

      // Session consumption happens with order creation in the database transaction.

    }

    const dbInserts: any[] = [];
    const orderId = 'ORD-' + crypto.randomUUID().split('-')[0].toUpperCase();

    // The browser SDK completion signal is not bank-side settlement proof.
    // Keep every public checkout pending until the bank callback/reconciliation
    // is verified or an authorized ticketing admin records the payment.
    const initialPaymentStatus = 'PENDING' as string;

    // Process Attendees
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
        price_original: baseCost ? Math.round((baseCost / attendees.length) * 100) / 100 : 0,
        final_amount: totalCost ? Math.round((totalCost / attendees.length) * 100) / 100 : 0,
      });
    }

    const { error: orderError } = await supabase.rpc('create_public_ticket_order', {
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
      const expected = orderError.code === 'P0001';
      return { statusCode: expected ? 409 : 503, headers, body: JSON.stringify({
        error: expected ? orderError.message : 'Unable to create your order. No tickets were issued. Please retry or contact support.',
      }) };
    }

    // Generate the canonical branded QR once; email, PDF and attachments reuse it.
    // Never issue a usable QR code for a manual payment until an admin confirms payment.
    const isPendingPayment = initialPaymentStatus !== 'PAID';
    const ticketsWithQR = isPendingPayment ? [] : await Promise.all(dbInserts.map(async (dbTicket, index) => {
      const brandedQr = await generateBrandedTicketQr(dbTicket.id);
      return { dbTicket, base64Data: brandedQr.base64, cid: `ticketQrCode${index}` };
    }));

    // Send Emails (skip for COD - they get a separate pending email)
    if (!isPendingPayment && sendMethod === 'buyer') {
      const financials = { baseCost, discountAmount, serviceCharge, totalCost };

      // PDF for Buyer covers ALL tickets
      const pdfBuffer = await generateReceiptPDF(buyer, attendees, ticketType, totalCost || 0, orderId, ticketsWithQR, true, financials);

      // Helper to add the email image attachments (7 branded images)
      const addImageAttachments = (arr: any[]) => {
        if (emailImgHero) arr.push({ filename: 'hero.jpg', content: emailImgHero, cid: 'heroImg' });
        if (emailImgAudience) arr.push({ filename: 'audience.jpg', content: emailImgAudience, cid: 'audienceImg' });
        if (emailImgConf) arr.push({ filename: 'conf.jpg', content: emailImgConf, cid: 'confImg' });
        if (emailImgSpeaker) arr.push({ filename: 'speaker.jpg', content: emailImgSpeaker, cid: 'speakerImg' });
        if (emailImgCrowd) arr.push({ filename: 'crowd.jpg', content: emailImgCrowd, cid: 'crowdImg' });
        if (emailImgStageWide) arr.push({ filename: 'stagewide.jpg', content: emailImgStageWide, cid: 'stageWideImg' });
      };

      const attachments = ticketsWithQR.map(t => ({
        filename: `${t.dbTicket.full_name}_QR.png`,
        content: t.base64Data,
        encoding: 'base64',
        cid: t.cid
      }));

      attachments.push({
        filename: `TEDxAmman_Tickets_Receipt_${orderId}.pdf`,
        content: pdfBuffer,
        encoding: 'base64',
        cid: 'receiptPdf'
      } as any);

      addImageAttachments(attachments);

      await sendSecureEmail({
        from: `"TEDxAmman Ticketing" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: buyerEmail,
        subject: `🎫 Your ${attendees.length} TEDxAmman Tickets & Receipt`,
        html: generatePremiumEmailHTML(buyer.fullName, ticketsWithQR, orderId, true, financials),
        attachments,
        emailType: 'TICKET_QR',
      });

    } else if (!isPendingPayment) {
      // Send INDIVIDUAL emails
      const emailPromises = ticketsWithQR.map(async (ticketObj, index) => {
        const isBuyer = index === 0;
        const financials = { baseCost, discountAmount, serviceCharge, totalCost };
        const attachments: any[] = [{
          filename: `QR_Code.png`,
          content: ticketObj.base64Data,
          encoding: 'base64',
          cid: ticketObj.cid
        }];

        // Add email images (7 branded images)
        if (emailImgHero) attachments.push({ filename: 'hero.jpg', content: emailImgHero, cid: 'heroImg' });
        if (emailImgAudience) attachments.push({ filename: 'audience.jpg', content: emailImgAudience, cid: 'audienceImg' });
        if (emailImgConf) attachments.push({ filename: 'conf.jpg', content: emailImgConf, cid: 'confImg' });
        if (emailImgSpeaker) attachments.push({ filename: 'speaker.jpg', content: emailImgSpeaker, cid: 'speakerImg' });
        if (emailImgCrowd) attachments.push({ filename: 'crowd.jpg', content: emailImgCrowd, cid: 'crowdImg' });
        if (emailImgStageWide) attachments.push({ filename: 'stagewide.jpg', content: emailImgStageWide, cid: 'stageWideImg' });

        let pdfBuffer;
        if (isBuyer) {
          const financials = { baseCost, discountAmount, serviceCharge, totalCost };
          // Buyer gets the full receipt with ALL tickets in their PDF
          pdfBuffer = await generateReceiptPDF(buyer, attendees, ticketType, totalCost || 0, orderId, ticketsWithQR, true, financials);
          attachments.push({
            filename: `TEDxAmman_Tickets_Receipt_${orderId}.pdf`,
            content: pdfBuffer,
            encoding: 'base64',
            cid: 'receiptPdf'
          });
        } else {
          // Individual attendee gets a PDF with ONLY their ticket and T&C (No financial receipt page)
          // We can generate a specific PDF for them
          pdfBuffer = await generateReceiptPDF(
            buyer,
            [attendees[index]], // only their info in roster
            ticketType,
            0, // hide cost
            orderId,
            [ticketObj], // only their ticket
            false, // DO NOT INCLUDE RECEIPT PAGE
            null
          );
          attachments.push({
            filename: `TEDxAmman_Ticket_${ticketObj.dbTicket.full_name}.pdf`,
            content: pdfBuffer,
            encoding: 'base64',
            cid: 'receiptPdf'
          });
        }

        return sendSecureEmail({
          from: `"TEDxAmman Ticketing" <${EMAIL_CONFIG.SMTP_USER}>`,
          to: ticketObj.dbTicket.email,
          subject: '🎟️ Your TEDxAmman Ticket is Here!',
          html: generatePremiumEmailHTML(ticketObj.dbTicket.full_name, [ticketObj], orderId, isBuyer, isBuyer ? { baseCost, discountAmount, serviceCharge, totalCost } : null),
          attachments,
          emailType: 'TICKET_QR',
        });
      });

      await Promise.all(emailPromises);
    }

    // ─── CASH ON DELIVERY: Send premium pending-only email, NO tickets ───
    if (isPendingPayment) {
      const pendingMethodLabel = paymentMethod === 'cash_on_delivery'
        ? 'Cash on Delivery'
        : paymentMethod === 'cliq'
          ? 'CliQ Transfer'
          : paymentMethod === 'etihad'
            ? 'Bank al Etihad Transfer'
            : 'Card / Digital Wallet';
      const pendingInstructions = paymentMethod === 'cash_on_delivery'
        ? 'Tickets will be generated and emailed after cash is collected and confirmed. Please have the exact amount ready upon delivery.'
        : 'Tickets will be generated and emailed only after the TEDxAmman ticketing team verifies the transfer. Keep your payment reference for follow-up.';
      const pendingExtraRows = paymentMethod === 'cash_on_delivery'
        ? `<tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Delivery Fee (included)</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#f59e0b;text-align:right;">3.500 JOD</td></tr>
           <tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Delivery Address</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;max-width:250px;">${deliveryAddress || 'N/A'}</td></tr>`
        : `<tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Payment Method</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;">${pendingMethodLabel}</td></tr>
           ${paymentMethod === 'cliq' ? `<tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">CliQ Alias</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;">${cliqAlias}</td></tr>` : ''}`;
      const codEmailHTML = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Inter', Helvetica, Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:30px 0;background-color:#050505;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#121212;border-radius:20px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 15px 50px rgba(0,0,0,0.8);">
          <!-- Top Accent Bar -->
          <tr><td style="background:#f59e0b;height:5px;box-shadow:0 0 20px rgba(245,158,11,0.5);"></td></tr>

          <!-- Logo Header -->
          <tr>
            <td style="padding:24px 40px;background-color:#0a0a0a;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">
              <span style="font-size:32px;font-weight:900;color:#e62b1e;letter-spacing:-1.5px;line-height:1;">TEDx</span><span style="font-size:32px;font-weight:900;color:#ffffff;letter-spacing:-1.5px;line-height:1;">Amman</span>
              <p style="margin:8px 0 0;font-size:11px;color:#e62b1e;letter-spacing:5px;text-transform:uppercase;font-weight:800;">Theme To Be Announced</p>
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
              <p style="margin:0 0 20px;font-size:18px;color:#ffffff;font-weight:600;">Dear ${buyer.fullName},</p>
              <p style="margin:0 0 25px;font-size:15px;color:#a0a0a0;line-height:1.7;">
                Thank you for your interest in the <strong style="color:#e0e0e0;">"TEDxAmman Conference and TEDx Global Idea Search"</strong> event. Your order has been received.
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
                  <tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Ticket Type</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#e62b1e;text-align:right;font-weight:600;">${ticketType}</td></tr>
                  <tr><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#888;">Quantity</td><td style="padding:14px 20px;border-bottom:1px solid #222;font-size:13px;color:#fff;text-align:right;">${attendees.length}</td></tr>
                  ${pendingExtraRows}
                  <tr style="background:rgba(245,158,11,0.05);"><td style="padding:16px 20px;font-size:15px;color:#fff;font-weight:700;">Total Amount</td><td style="padding:16px 20px;font-size:18px;color:#f59e0b;text-align:right;font-weight:900;">${totalCost?.toFixed(2) || '0.00'} JOD</td></tr>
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
                        <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">👥 4,000+ Attendees</p>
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
                        <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:11px;">🎸 AutoStrad Band & DJ</p>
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
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Date</strong></td><td style="font-size:14px;color:#a0a0a0;">Saturday, 10 July 2027</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Location</strong></td><td style="font-size:14px;color:#a0a0a0;">Roman Theater, Downtown Amman</td></tr>
                  <tr><td style="font-size:14px;color:#e0e0e0;padding:6px 0;"><strong>Doors</strong></td><td style="font-size:14px;color:#a0a0a0;">Open at 12:00 PM</td></tr>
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

      // Attach branded images to COD email
      const codAttachments: any[] = [];
      if (emailImgHero) codAttachments.push({ filename: 'hero.jpg', content: emailImgHero, cid: 'heroImg' });
      if (emailImgAudience) codAttachments.push({ filename: 'audience.jpg', content: emailImgAudience, cid: 'audienceImg' });
      if (emailImgConf) codAttachments.push({ filename: 'conf.jpg', content: emailImgConf, cid: 'confImg' });
      if (emailImgSpeaker) codAttachments.push({ filename: 'speaker.jpg', content: emailImgSpeaker, cid: 'speakerImg' });
      if (emailImgCrowd) codAttachments.push({ filename: 'crowd.jpg', content: emailImgCrowd, cid: 'crowdImg' });

      await sendSecureEmail({
        from: `"TEDxAmman Ticketing" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: buyerEmail,
        subject: `⏳ TEDxAmman - Order Placed (${pendingMethodLabel})`,
        html: codEmailHTML,
        attachments: codAttachments,
        emailType: 'PAYMENT_PENDING',
      });
    }

    return { statusCode: 200, headers, body: JSON.stringify({ success: true, count: attendees.length, orderId, paymentStatus: initialPaymentStatus }) };

  } catch (error: any) {
    console.error("Purchase Error:", error);
    if (error instanceof CheckoutValidationError || error instanceof PublicRequestError) {
      return { statusCode: error.statusCode, headers, body: JSON.stringify({ success: false, error: error.message }) };
    }
    return { statusCode: 500, headers, body: JSON.stringify({ success: false, error: 'Unable to process the ticket order.' }) };
  }
};
