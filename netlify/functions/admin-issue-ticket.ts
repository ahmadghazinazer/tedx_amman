import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { sendSecureEmail, EMAIL_CONFIG, getRawTransporter } from '../shared/email-utils';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { generateBrandedTicketQr } from '../shared/branded-ticket-qr';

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
export async function generateReceiptPDF(buyer: any, attendees: any[], ticketType: string, totalCost: number, orderId: string, ticketsWithQR: any[], includeReceipt: boolean = true, financials: any = null): Promise<Buffer> {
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
       PAGE 2..N: INDIVIDUAL TICKETS
       ========================================================= */
    ticketsWithQR.forEach((t) => {
      doc.addPage();

      // Full page dark background for the ticket
      doc.rect(0, 0, A4_WIDTH, doc.page.height).fill(DARK);

      // Hero Image
      if (romanTheaterImage) {
        doc.image(romanTheaterImage, 0, 0, { width: A4_WIDTH, height: 250 });
        // Fade out overlay
        const grad = doc.linearGradient(0, 150, 0, 250);
        grad.stop(0, DARK, 0);
        grad.stop(1, DARK, 1);
        doc.rect(0, 150, A4_WIDTH, 100).fill(grad);
      } else {
        doc.rect(0, 0, A4_WIDTH, 250).fill('#0a0a0a');
      }

      // Ticket Top Bar
      doc.rect(50, 220, A4_WIDTH - 100, 4).fill(RED);

      // Ticket Content Area
      doc.rect(50, 224, A4_WIDTH - 100, 500).fill('#ffffff');

      // TEDx Logo on Ticket
      doc.fontSize(32).fill(RED).font('Helvetica-Bold');
      doc.text('TEDx', 80, 260, { continued: true });
      doc.fill(DARK).text('Amman', { continued: false });
      doc.fontSize(10).fill(GRAY).font('Helvetica');
      doc.text('Theme To Be Announced', 80, 295);

      doc.fontSize(20).fill(DARK).font('Helvetica-Bold');
      doc.text('ENTRY PASS', A4_WIDTH - 250, 265, { width: 170, align: 'right' });
      doc.fontSize(12).fill(RED).font('Helvetica-Bold');
      doc.text(t.dbTicket.ticket_type.toUpperCase(), A4_WIDTH - 250, 290, { width: 170, align: 'right' });

      // Separator
      doc.rect(80, 330, doc.page.width - 160, 1).fill('#eeeeee');

      // Attendee Details
      doc.fontSize(12).fill(GRAY).font('Helvetica');
      doc.text('Admit One:', 80, 360);
      doc.fontSize(24).fill(DARK).font('Helvetica-Bold');
      doc.text(t.dbTicket.full_name, 80, 380);

      // Event Details
      doc.fontSize(10).fill(DARK).font('Helvetica-Bold');
      doc.text('Event:', 80, 430);
      doc.font('Helvetica').fill(GRAY).text('TEDxAmman 2027', 80, 445);

      doc.font('Helvetica-Bold').fill(DARK).text('Date:', 80, 470);
      doc.font('Helvetica').fill(GRAY).text('To be announced', 80, 485);

      doc.font('Helvetica-Bold').fill(DARK).text('Time:', 80, 510);
      doc.font('Helvetica').fill(GRAY).text('To be announced', 80, 525);

      doc.font('Helvetica-Bold').fill(DARK).text('Location:', 80, 550);
      doc.font('Helvetica').fill(GRAY).text('To be announced', 80, 565);

      // Gate Assignment based on ticket type
      const gate = t.dbTicket.ticket_type.toLowerCase().includes('networking') ? 'VIP Entrance' : 'Main Gate';
      doc.font('Helvetica-Bold').fill(RED).text('Gate Assignment:', 80, 590);
      doc.font('Helvetica').fill(DARK).text(gate, 80, 605);

      // Canonical branded QR. This exact PNG is also embedded in the email.
      try {
        const qrBuffer = Buffer.from(t.base64Data, 'base64');
        doc.roundedRect(A4_WIDTH - 252, 350, 194, 194, 10).fill('#f7f7f7');
        doc.image(qrBuffer, A4_WIDTH - 247, 355, { width: 184, height: 184 });

        doc.fontSize(9).fill(GRAY).font('Helvetica');
        doc.text(`TICKET ID: ${t.dbTicket.id.split('-')[0].toUpperCase()}`, A4_WIDTH - 252, 550, { width: 194, align: 'center' });
      } catch (e) {
        doc.text('QR Code rendering failed', A4_WIDTH - 230, 430);
      }

      // Security notice stays inside the pass and clear of the attendee details.
      doc.roundedRect(75, 635, A4_WIDTH - 150, 66, 8).fill('#f7f7f7');
      doc.fontSize(9).fill(RED).font('Helvetica-Bold');
      doc.text('IMPORTANT SECURITY NOTICE', 90, 650);
      doc.fontSize(9).fill('#555555').font('Helvetica');
      doc.text('Please bring a valid government-issued ID matching the name on this ticket. Security check is strictly required for entry.', 90, 667, { width: A4_WIDTH - 180 });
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
export function getPremiumTicketMediaAttachments(): any[] {
  const attachments: any[] = [];
  if (emailImgHero) attachments.push({ filename: 'hero.jpg', content: emailImgHero, cid: 'heroImg' });
  if (emailImgAudience) attachments.push({ filename: 'audience.jpg', content: emailImgAudience, cid: 'audienceImg' });
  if (emailImgConf) attachments.push({ filename: 'conf.jpg', content: emailImgConf, cid: 'confImg' });
  if (emailImgSpeaker) attachments.push({ filename: 'speaker.jpg', content: emailImgSpeaker, cid: 'speakerImg' });
  if (emailImgCrowd) attachments.push({ filename: 'crowd.jpg', content: emailImgCrowd, cid: 'crowdImg' });
  if (emailImgStageWide) attachments.push({ filename: 'stagewide.jpg', content: emailImgStageWide, cid: 'stageWideImg' });
  return attachments;
}

export function generatePremiumEmailHTML(buyerName: string, tickets: any[], orderId: string, isBuyer: boolean, financials: any = null): string {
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
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#121212;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 10px 40px rgba(0,0,0,0.8);">
          <tr>
            <td style="background:#e62b1e;height:6px;box-shadow:0 0 15px rgba(230,43,30,0.6);"></td>
          </tr>
          <tr>
            <td style="padding:0;background-color:#000;position:relative;">
              <img src="cid:heroImg" alt="TEDxAmman Event" style="width:100%;display:block;border-bottom:1px solid rgba(230,43,30,0.3);" />
              <div style="background:linear-gradient(to top, rgba(18,18,18,1) 0%, rgba(18,18,18,0.7) 40%, rgba(18,18,18,0) 100%);padding:60px 40px 30px;text-align:center;position:absolute;bottom:0;left:0;right:0;">
                <p style="margin:0;font-size:12px;color:#e62b1e;letter-spacing:5px;text-transform:uppercase;font-weight:800;">Theme To Be Announced</p>
                <h1 style="margin:10px 0 5px;font-size:36px;color:#ffffff;font-weight:900;letter-spacing:-1px;">Your Tickets</h1>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:40px;background-color:#121212;">
              <p style="margin:0 0 20px;font-size:18px;color:#ffffff;font-weight:600;">Dear ${safeBuyerName},</p>

              <p style="margin:0 0 20px;font-size:16px;color:#a0a0a0;line-height:1.7;">
                Thank you for joining the <strong>TEDxAmman Conference and TED Global Idea Search</strong> journey.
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
                     <p style="margin:0;color:#e0e0e0;font-weight:600;font-size:13px;">TEDxAmman Conference · Where Ideas Meet History</p>
                   </div>
                </div>
              </div>

              <div style="margin:40px 0 0;background-color:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.05);padding:25px;border-radius:12px;">
                <h4 style="margin:0 0 15px;color:#ffffff;font-size:16px;text-transform:uppercase;letter-spacing:1px;">Event Details</h4>
                <p style="margin:0 0 8px;font-size:15px;color:#a0a0a0;line-height:1.6;"><strong>Event:</strong> TEDxAmman 2027</p>
                <p style="margin:0 0 8px;font-size:15px;color:#a0a0a0;line-height:1.6;"><strong>Date:</strong> To be announced</p>
                <p style="margin:0 0 8px;font-size:15px;color:#a0a0a0;line-height:1.6;"><strong>Location:</strong> To be announced</p>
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

export const handler = async (event: any) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: 'OK' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: 'Method Not Allowed' };

  if (!supabase) return { statusCode: 500, headers, body: JSON.stringify({ error: 'Supabase credentials missing.' }) };

  let adminUser;
  try {
    adminUser = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Ticketing Manager'], { pages: ['/admin/issue-ticket'] });
    if (adminUser.role === 'Read-only Viewer' || adminUser.role === 'Check-in Scanner') {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'Forbidden. Insufficient permissions.' }) };
    }
  } catch (err) {
    const statusCode = err instanceof AdminAuthorizationError ? err.statusCode : 500;
    return { statusCode, headers, body: JSON.stringify({ error: statusCode === 500 ? 'Authentication is temporarily unavailable' : 'Unauthorized' }) };
  }

  try {
    const {
      ticketType, attendees, sendMethod,
      totalCost, baseCost,
      issueType, // e.g. 'gifted', 'custom_price', 'invoice_only'
      paymentStatus, // e.g. 'PAID', 'UNPAID', 'WAIVED'
      adminNote,
      overrideDuplicate = false,
      confirmedDuplicateTicketIds = [],
    } = JSON.parse(event.body || '{}');

    // If Invoice Only, logic is slightly different (skip tickets generation)
    const isInvoiceOnly = issueType === 'invoice_only';

    if (!isInvoiceOnly && (!ticketType || !attendees || !Array.isArray(attendees) || attendees.length === 0)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing required fields or attendees array' }) };
    }

    if (issueType !== 'invoice_only' && !adminNote) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Admin Note is required when issuing manual tickets.' }) };
    }

    // Duplicate detection must run before SMTP checks, orders, tickets, or emails.
    // An authenticated admin may proceed only after the UI sends an explicit
    // confirmation flag; the decision is preserved in the audit history.
    const duplicateTickets: any[] = [];
    if (!isInvoiceOnly) {
      for (const attendee of attendees) {
        const attendeeEmail = sendMethod === 'buyer' ? attendees[0]?.email : attendee.email;
        if (!attendee?.fullName || !attendeeEmail) continue;

        const { data: duplicate, error: duplicateError } = await supabase
          .from('tickets')
          .select('id, ticket_number, full_name, email, ticket_type, created_at')
          .eq('email', attendeeEmail)
          .eq('full_name', attendee.fullName)
          .eq('ticket_type', ticketType)
          .eq('status', 'VALID')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (duplicateError) throw duplicateError;
        if (duplicate) duplicateTickets.push(duplicate);
      }
    }

    const duplicateTicketIds = duplicateTickets.map((ticket) => ticket.id).sort();
    const confirmedIds = Array.isArray(confirmedDuplicateTicketIds)
      ? confirmedDuplicateTicketIds.map((id: unknown) => String(id)).sort()
      : [];
    const hasMatchingDuplicateConfirmation = overrideDuplicate === true
      && duplicateTicketIds.length === confirmedIds.length
      && duplicateTicketIds.every((id, index) => id === confirmedIds[index]);

    if (duplicateTickets.length > 0 && !hasMatchingDuplicateConfirmation) {
      const first = duplicateTickets[0];
      await supabase.from('audit_logs').insert({
        admin_id: adminUser.id,
        action: 'DUPLICATE_TICKET_CONFIRMATION_REQUIRED',
        entity_type: 'TICKET',
        entity_id: first.id,
        new_value_json: JSON.stringify({
          matchingTicketIds: duplicateTicketIds,
          requestedTicketType: ticketType,
          requestedAttendees: attendees.map((attendee: any) => ({ fullName: attendee.fullName, email: attendee.email })),
        }),
        reason: 'Manual ticket generation paused because an existing valid matching ticket requires explicit administrator confirmation.',
        admin_note: adminNote || null,
        ip_address: event.headers['client-ip'] || event.headers['x-forwarded-for'] || 'unknown',
        user_agent: event.headers['user-agent'] || 'unknown',
      });
      return {
        statusCode: 409,
        headers,
        body: JSON.stringify({
          success: false,
          code: 'DUPLICATE_TICKET',
          requiresConfirmation: true,
          error: `A valid ${first.ticket_type} ticket already exists for ${first.full_name} (${first.email}).`,
          duplicates: duplicateTickets,
        }),
      };
    }

    const transporter = await getRawTransporter();
    // Fail before creating an order or ticket if the selected SMTP profile is
    // not currently usable. This prevents a delivery error from leaving an
    // apparently successful ticket issuance in a partial state.
    try {
      await transporter.verify();
    } catch (smtpError: any) {
      await supabase.from('audit_logs').insert({
        admin_id: adminUser.id,
        action: 'ISSUE_TICKET_BLOCKED_SMTP',
        entity_type: 'SMTP_PROFILE',
        reason: smtpError?.code === 'EAUTH' || smtpError?.responseCode === 535
          ? 'Ticket issuance blocked before database changes because Google rejected the active SMTP credential.'
          : 'Ticket issuance blocked before database changes because SMTP verification failed.',
        ip_address: event.headers['client-ip'] || event.headers['x-forwarded-for'] || 'unknown',
        user_agent: event.headers['user-agent'] || 'unknown',
      });
      throw smtpError;
    }
    const dbInserts: any[] = [];
    const buyer = attendees[0];
    const orderId = 'ORD-' + crypto.randomUUID().split('-')[0].toUpperCase();
    const buyerEmail = buyer.email;

    const discountAmount = (baseCost || totalCost) - (totalCost || 0);
    const serviceCharge = 0;

    // Determine correct payment status based on issue type and amount
    let resolvedPaymentStatus = paymentStatus || 'PAID';
    const resolvedPaymentMethod = issueType || 'manual';

    const FREE_ISSUE_TYPES = ['gifted', 'complimentary', 'speaker_guest', 'staff_team', 'sponsor_allocation'];

    if (FREE_ISSUE_TYPES.includes(issueType)) {
      // Free issue types: WAIVED only if amount is truly 0
      if ((totalCost || 0) <= 0) {
        resolvedPaymentStatus = 'WAIVED';
      } else {
        // Sponsor/guest with an agreed amount → keep as PENDING unless explicitly PAID
        resolvedPaymentStatus = paymentStatus || 'PENDING';
      }
    } else if (issueType === 'custom_price') {
      // Custom price: use what was sent, default to PENDING (admin needs to confirm payment)
      resolvedPaymentStatus = paymentStatus || ((totalCost || 0) > 0 ? 'PENDING' : 'WAIVED');
    } else if (isInvoiceOnly) {
      // Invoice only → always PENDING
      resolvedPaymentStatus = 'PENDING';
    }
    // For 'manual' issue type, keep paymentStatus || 'PAID'

    // 2. Insert into Orders Table
    const { error: orderError } = await supabase.from('orders').insert({
      id: orderId,
      buyer_name: buyer.fullName,
      buyer_email: buyer.email,
      buyer_phone: buyer.phoneNumber,
      ticket_qty: attendees.length,
      base_cost: baseCost || totalCost,
      discount_amount: discountAmount,
      service_charge: serviceCharge,
      net_amount: totalCost,
      payment_method: resolvedPaymentMethod,
      payment_status: resolvedPaymentStatus,
      admin_note: adminNote,
      invoice_status: isInvoiceOnly ? 'SENT' : 'NONE'
    });

    if (orderError) {
      console.error("Order Insert Error. Did you run setup_db.sql?", orderError);
    }

    if (isInvoiceOnly) {
      // For Invoice Only, generate an invoice PDF and send it to the buyer, skip tickets.
      const financials = { baseCost, discountAmount, serviceCharge, totalCost };
      const pdfBuffer = await generateReceiptPDF(buyer, attendees, ticketType, totalCost || 0, orderId, [], true, financials);

      await sendSecureEmail({
        from: `"TEDxAmman Finance" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: buyerEmail,
        subject: `📄 Invoice ${orderId} - TEDxAmman 2027`,
        emailType: 'INVOICE',
        adminId: adminUser.id,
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
          <tr><td style="background:#e62b1e;height:6px;border-top-left-radius:16px;border-top-right-radius:16px;box-shadow:0 0 15px rgba(230,43,30,0.6);"></td></tr>

          <!-- Header -->
          <tr>
            <td style="padding:30px 40px 20px;background-color:#0a0a0a;border-bottom:1px solid #1a1a1a;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-size:22px;font-weight:900;color:#e62b1e;letter-spacing:-0.5px;">TEDx</span><span style="font-size:22px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">Amman</span>
                    <span style="display:inline-block;margin-left:8px;background:rgba(230,43,30,0.15);color:#e62b1e;font-size:9px;font-weight:800;padding:3px 8px;border-radius:4px;letter-spacing:1.5px;vertical-align:middle;">INVOICE</span>
                  </td>
                  <td align="right" style="font-size:11px;color:#555;font-family:monospace;">
                    ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Invoice Badge + Number -->
          <tr>
            <td style="padding:35px 40px 20px;text-align:center;">
              <div style="display:inline-block;background:rgba(230,43,30,0.08);border:1px solid rgba(230,43,30,0.2);border-radius:6px;padding:4px 14px;margin-bottom:12px;">
                <span style="font-size:10px;color:#e62b1e;font-weight:800;letter-spacing:3px;text-transform:uppercase;">Registration Invoice</span>
              </div>
              <h1 style="margin:8px 0 12px;font-size:26px;color:#ffffff;font-weight:900;letter-spacing:-0.5px;">${orderId}</h1>
              <div style="display:inline-block;background:#3b82f6;color:#ffffff;font-size:10px;font-weight:800;padding:4px 14px;border-radius:20px;letter-spacing:1.5px;text-transform:uppercase;">PENDING PAYMENT</div>
            </td>
          </tr>

          <!-- Perforation -->
          <tr><td style="padding:0 30px;"><div style="border-top:2px dashed #2a2a2a;"></div></td></tr>

          <!-- Invoice Details -->
          <tr>
            <td style="padding:25px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:16px 20px;border-bottom:1px solid #2a2a2a;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Bill To</td>
                        <td align="right" style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;">Tickets</td>
                      </tr>
                      <tr>
                        <td style="font-size:15px;color:#ffffff;font-weight:700;padding-top:4px;">${buyer.fullName}</td>
                        <td align="right" style="font-size:15px;color:#ffffff;font-weight:700;padding-top:4px;">${attendees.length}× ${ticketType}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;color:#6b7280;padding-top:2px;">${buyerEmail}</td>
                        <td align="right" style="font-size:12px;color:#6b7280;padding-top:2px;">TEDxAmman 2027</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Amount Due Card -->
          <tr>
            <td style="padding:0 40px 25px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:rgba(230,43,30,0.08);border:1px solid rgba(230,43,30,0.2);border-radius:12px;">
                <tr>
                  <td style="padding:20px;text-align:center;">
                    <div style="font-size:10px;color:#e62b1e;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:6px;">Total Due</div>
                    <div style="font-size:32px;color:#e62b1e;font-weight:900;letter-spacing:-1px;">${(totalCost || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} JOD</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Message -->
          <tr>
            <td style="padding:0 40px 25px;">
              <p style="color:#e0e0e0;font-size:15px;line-height:1.6;margin:0 0 12px;">Dear ${buyer.fullName},</p>
              <p style="color:#a0a0a0;font-size:14px;line-height:1.7;margin:0 0 15px;">
                Please find attached your invoice for <strong style="color:#ffffff;">${attendees.length} ${ticketType}</strong> ticket${attendees.length > 1 ? 's' : ''} for the TEDxAmman 2027 Conference.
              </p>
              <p style="color:#a0a0a0;font-size:14px;line-height:1.7;margin:0;">
                Your tickets will be issued <strong style="color:#ffffff;">immediately upon receipt of payment</strong>. Please review the attached PDF for full invoice details.
              </p>
            </td>
          </tr>

          <!-- Payment Notice -->
          <tr>
            <td style="padding:0 40px 25px;">
              <div style="background:rgba(251,191,36,0.06);border:1px solid rgba(251,191,36,0.2);border-left:4px solid #fbbf24;border-radius:0 10px 10px 0;padding:16px 20px;">
                <div style="font-size:10px;color:#fbbf24;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:6px;">Payment Instructions</div>
                <p style="margin:0;font-size:13px;color:#a0a0a0;line-height:1.6;">Bank Transfer to TEDxAmman. Please include the order reference <strong style="color:#ffffff;">${orderId}</strong> in your transfer description. For payment confirmation, email team-management@TEDxAmman.org.</p>
              </div>
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="padding:0 40px 30px;text-align:center;">
              <a href="mailto:team-management@TEDxAmman.org?subject=Payment Confirmation - ${orderId}" style="display:inline-block;background:#e62b1e;color:#ffffff;font-size:13px;font-weight:700;padding:12px 32px;border-radius:8px;text-decoration:none;letter-spacing:0.5px;box-shadow:0 4px 14px rgba(230,43,30,0.3);">Confirm Payment</a>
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
</html>
        `,
        attachments: [{
          filename: `TEDxAmman_Invoice_${orderId}.pdf`,
          content: pdfBuffer,
          encoding: 'base64',
          cid: 'invoicePdf'
        }]
      });

      // Insert Audit Log
      await supabase.from('audit_logs').insert({
        admin_id: adminUser.id,
        action: 'ISSUE_INVOICE',
        entity_type: 'ORDER',
        entity_id: orderId,
        new_value_json: JSON.stringify({ issueType, attendees: attendees.length, totalCost }),
        reason: `Admin generated invoice`,
        admin_note: adminNote || null,
        ip_address: event.headers['client-ip'] || event.headers['x-forwarded-for'] || 'unknown',
        user_agent: event.headers['user-agent'] || 'unknown'
      });

      return { statusCode: 200, headers, body: JSON.stringify({ success: true, count: attendees.length, orderId }) };
    }

    // Process Attendees (If NOT invoice only)
    for (let i = 0; i < attendees.length; i++) {
      const attendee = attendees[i];
      const attendeeEmail = sendMethod === 'buyer' ? buyerEmail : attendee.email;

      if (!attendee.fullName || !attendeeEmail) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing required attendee information' }) };
      }

      const ticketNumber = `TKT-${orderId.replace('ORD-', '')}-${i + 1}`;

      dbInserts.push({
        id: crypto.randomUUID(),
        ticket_number: ticketNumber,
        full_name: attendee.fullName,
        email: attendeeEmail,
        phone_number: attendee.phoneNumber,
        sex: attendee.sex,
        age: parseInt(attendee.age) || 0,
        ticket_type: ticketType,
        status: 'VALID',
        order_id: orderId,
        issue_type: issueType || 'manual',
        created_by_admin_id: adminUser.id,
        price_original: baseCost || 0,
        final_amount: totalCost || 0,
        payment_status: resolvedPaymentStatus,
        admin_note: adminNote || 'Issued from Admin Dashboard'
      });
    }

    // Insert to DB
    const { error: dbError } = await supabase.from('tickets').insert(dbInserts);
    if (dbError) throw dbError;

    // Generate the canonical branded QR once; email, PDF and attachments reuse it.
    const ticketsWithQR = await Promise.all(dbInserts.map(async (dbTicket, index) => {
      const brandedQr = await generateBrandedTicketQr(dbTicket.id);
      return { dbTicket, base64Data: brandedQr.base64, cid: `ticketQrCode${index}` };
    }));

    // Send Emails
    if (sendMethod === 'buyer') {
      const financials = { baseCost, discountAmount, serviceCharge, totalCost };

      // PDF for Buyer covers ALL tickets
      const pdfBuffer = await generateReceiptPDF(buyer, attendees, ticketType, totalCost || 0, orderId, ticketsWithQR, true, financials);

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

      attachments.push(...getPremiumTicketMediaAttachments());

      const buyerDelivery = await sendSecureEmail({
        from: `"TEDxAmman Ticketing" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: buyerEmail,
        cc: FREE_ISSUE_TYPES.includes(issueType) ? 'team-management@tedxamman.org' : undefined,
        bcc: FREE_ISSUE_TYPES.includes(issueType) ? EMAIL_CONFIG.ADMIN_ALERT_EMAILS : undefined,
        subject: `🎟️ Your ${attendees.length} TEDxAmman Tickets & Receipt`,
        html: generatePremiumEmailHTML(buyer.fullName, ticketsWithQR, orderId, true, financials),
        attachments,
        emailType: 'TICKET_QR',
        adminId: adminUser.id,
      });
      if (!buyerDelivery.success) throw new Error(buyerDelivery.error || 'Ticket email delivery failed');

    } else {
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

        attachments.push(...getPremiumTicketMediaAttachments());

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

        const attendeeDelivery = await sendSecureEmail({
          from: `"TEDxAmman Ticketing" <${EMAIL_CONFIG.SMTP_USER}>`,
          to: ticketObj.dbTicket.email,
          cc: FREE_ISSUE_TYPES.includes(issueType) ? 'team-management@tedxamman.org' : undefined,
          bcc: FREE_ISSUE_TYPES.includes(issueType) ? EMAIL_CONFIG.ADMIN_ALERT_EMAILS : undefined,
          subject: '🎟️ Your TEDxAmman Ticket is Here!',
          html: generatePremiumEmailHTML(ticketObj.dbTicket.full_name, [ticketObj], orderId, isBuyer, isBuyer ? { baseCost, discountAmount, serviceCharge, totalCost } : null),
          attachments,
          emailType: 'TICKET_QR',
          adminId: adminUser.id,
        });
        if (!attendeeDelivery.success) throw new Error(attendeeDelivery.error || 'Ticket email delivery failed');
      });

      await Promise.all(emailPromises);
    }

    const emailedAt = new Date().toISOString();
    await supabase.from('tickets').update({ emailed_at: emailedAt }).in('id', dbInserts.map((ticket) => ticket.id));

    // Insert Audit Log
    await supabase.from('audit_logs').insert({
      admin_id: adminUser.id,
      action: duplicateTickets.length > 0 ? 'ISSUE_DUPLICATE_TICKET_OVERRIDE' : 'ISSUE_TICKET',
      entity_type: 'ORDER',
      entity_id: orderId,
      new_value_json: JSON.stringify({
        issueType,
        attendees: attendees.length,
        totalCost,
        emailedAt,
        duplicateOverride: duplicateTickets.length > 0,
        existingTicketIds: duplicateTickets.map((ticket) => ticket.id),
        newlyIssuedTicketIds: dbInserts.map((ticket) => ticket.id),
      }),
      reason: duplicateTickets.length > 0
        ? `Admin explicitly confirmed issuing a new ${issueType} ticket despite ${duplicateTickets.length} existing valid matching ticket(s).`
        : `Admin issued ${issueType} ticket(s)`,
      admin_note: adminNote || null,
      ip_address: event.headers['client-ip'] || event.headers['x-forwarded-for'] || 'unknown',
      user_agent: event.headers['user-agent'] || 'unknown'
    });

    return { statusCode: 200, headers, body: JSON.stringify({ success: true, count: attendees.length, ticketCount: attendees.length, orderId, emailedAt }) };

  } catch (error: any) {
    console.error("Purchase Error:", error);
    const smtpRejected = error?.code === 'EAUTH' || error?.responseCode === 535 || /badcredentials|username and password not accepted|invalid login/i.test(String(error?.message || ''));
    return {
      statusCode: smtpRejected ? 422 : 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: smtpRejected
          ? 'Google rejected the active SMTP credential. Update and activate a fresh 16-character App Password in SMTP Profiles before issuing tickets.'
          : (error?.message || 'Unable to issue the ticket.'),
      }),
    };
  }
};
