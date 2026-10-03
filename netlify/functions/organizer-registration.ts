import { Handler } from '@netlify/functions';
import * as nodemailer from 'nodemailer';
import { createHash, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { sendSecureEmail, EMAIL_CONFIG, invalidateSmtpRuntime } from '../shared/email-utils';
import { verifyInvitationAccess } from '../shared/invitation-security';
import { getCorsHeaders } from '../shared/admin-security';
import { organizerCommunityPanel, prepareEmailPresentation, TEAM_MEMBER_CC } from '../shared/email-presentation';

import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';

/* ─────────────────────────────────────────────────────────────
   SMTP Configuration - Now centralized in email-utils.ts
   NEVER hardcode credentials in source files!
   ───────────────────────────────────────────────────────────── */
const FROM_EMAIL = `"TEDxAmman Team" <${EMAIL_CONFIG.SMTP_USER}>`;
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

/* ─────────────────────────────────────────────────────────────
   Types
   ───────────────────────────────────────────────────────────── */
interface RegistrationData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  gender: string;
  dateOfBirth: string;
  tshirtSize: string;
  hoodieSize: string;
  pantsSize: string;
  shoeSize: string;
  attendedTedx: string;
  attendedDetails?: string;
  organizedTedx: string;
  organizedEventName?: string;
  preferredPosition: string;
  motivation: string;
  linkedin?: string;
  tedProfileName: string;
  tedProfileUrl: string;
  notes?: string;
  invitationAccessToken: string;
  invitationReference?: string;
  // Base64 encoded files
  formalPhoto?: { data: string; name: string; type: string };
  cvResume?: { data: string; name: string; type: string };
  signedNdaEnglish?: { data: string; name: string; type: string };
  signedNdaArabic?: { data: string; name: string; type: string };
  ndaAccepted?: boolean;
}

type UploadedFile = NonNullable<RegistrationData['formalPhoto']>;
type DocumentKind = 'summaryPdf' | 'summaryXlsx' | 'formalPhoto' | 'cvResume' | 'signedNdaEnglish' | 'signedNdaArabic';
type DocumentMetadata = { path: string; name: string; type: string; size: number; sha256: string };

/* ─────────────────────────────────────────────────────────────
   Position Label Mapping
   ───────────────────────────────────────────────────────────── */
const POSITION_LABELS: Record<string, string> = {
  'speaker-curation': '🎤 Speaker Curation Lead',
  'creative-design': '🎨 Creative & Design Lead',
  'digital-social': '📱 Digital & Social Media Lead',
  'production-stage': '🎬 Production & Stage Lead',
  'partnerships': '🤝 Partnerships & Sponsorship Lead',
  'operations': '📋 Operations & Logistics Lead',
  'experience': '🎭 Experience & Entertainment Lead',
  'media-content': '📸 Media & Content Lead',
  'innovation-tech': '💡 Innovation & Technology Lead',
  'volunteer-mgmt': '👥 Volunteer Management Lead',
  'international': '🌍 International Relations Lead',
  'strategy': '📊 Strategy & Planning Lead',
};

const clean = (value: unknown, max = 4000) => String(value || '').trim().slice(0, max);
const escapeHtml = (value: unknown) => clean(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
const safeFilename = (value: unknown, fallback: string) => {
  const result = clean(value, 160).replace(/[^A-Za-z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
  return result || fallback;
};
const MAX_TOTAL_UPLOAD_BYTES = 4 * 1024 * 1024;
const ORGANIZER_BUCKET = 'organizer-documents';

function decodeUpload(file: UploadedFile, label: string, allowedTypes: Set<string>, maxBytes: number): Buffer {
  if (!file || typeof file.data !== 'string' || !file.data || !allowedTypes.has(clean(file.type, 120).toLowerCase())) {
    throw new Error(`${label} has an unsupported file type.`);
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(file.data) || file.data.length % 4 !== 0) {
    throw new Error(`${label} is not a valid encoded file.`);
  }
  const buffer = Buffer.from(file.data, 'base64');
  if (!buffer.length || buffer.length > maxBytes) throw new Error(`${label} is too large.`);
  return buffer;
}

function assertPdf(buffer: Buffer, label: string) {
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-' || !buffer.subarray(Math.max(0, buffer.length - 2048)).includes(Buffer.from('%%EOF'))) {
    throw new Error(`${label} must be a complete PDF file.`);
  }
}

function assertFileSignature(buffer: Buffer, type: string, label: string) {
  if (type === 'application/pdf') return assertPdf(buffer, label);
  const hex = buffer.subarray(0, 12).toString('hex');
  const valid = type === 'image/jpeg' ? hex.startsWith('ffd8ff')
    : type === 'image/png' ? hex.startsWith('89504e470d0a1a0a')
      : type === 'image/webp' ? buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
        : type === 'application/msword' ? hex.startsWith('d0cf11e0a1b11ae1')
          : type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ? hex.startsWith('504b0304')
            : true;
  if (!valid) throw new Error(`${label} content does not match its file type.`);
}

function extensionFor(type: string, fallback: string) {
  const extensions: Record<string, string> = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  };
  return extensions[type] || fallback;
}

/* ─────────────────────────────────────────────────────────────
   Generate Branded PDF
   ───────────────────────────────────────────────────────────── */
async function generatePDF(data: RegistrationData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, bottom: 40, left: 50, right: 50 },
      bufferPages: true,
      info: {
        Title: `TEDxAmman 2027: ${data.firstName} ${data.lastName} Registration`,
        Author: 'TEDxAmman',
        Subject: 'Organizer Registration',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const RED = '#e62b1e';
    const DARK = '#1a1a1a';
    const GRAY = '#666666';
    const LIGHT_GRAY = '#f5f5f5';
    const pageWidth = doc.page.width - 100; // margins

    // ── HEADER BAR ──
    doc.rect(0, 0, doc.page.width, 90).fill(DARK);
    doc.rect(0, 85, doc.page.width, 5).fill(RED);

    // TEDx Logo text
    doc.fontSize(28).fill(RED);
    doc.font('Helvetica-Bold').text('TEDx', 50, 28, { continued: true });
    doc.fill('#ffffff').text('Amman', { continued: false });

    // Subtitle
    doc.fontSize(10).fill('#999999').font('Helvetica');
    doc.text('x = independently organized TED event', 50, 60);

    // Right side - Theme To Be Announced
    doc.fontSize(14).fill('#ffffff').font('Helvetica-Bold');
    doc.text('Theme To Be Announced', doc.page.width - 180, 35, { width: 130, align: 'right' });
    doc.fontSize(9).fill('#999999').font('Helvetica');
    doc.text('Organizer Registration', doc.page.width - 180, 55, { width: 130, align: 'right' });

    let yPos = 110;

    // ── TITLE ──
    doc.fontSize(20).fill(DARK).font('Helvetica-Bold');
    doc.text('Organizer Registration Form', 50, yPos);
    yPos += 30;

    doc.fontSize(10).fill(GRAY).font('Helvetica');
    doc.text(`Submitted on ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`, 50, yPos);
    yPos += 25;

    // Red divider
    doc.rect(50, yPos, pageWidth, 2).fill(RED);
    yPos += 15;

    // ── HELPER: Section Header ──
    function sectionHeader(title: string) {
      if (yPos > 700) {
        doc.addPage();
        yPos = 50;
      }
      doc.rect(50, yPos, pageWidth, 28).fill(LIGHT_GRAY);
      doc.rect(50, yPos, 4, 28).fill(RED);
      doc.fontSize(12).fill(DARK).font('Helvetica-Bold');
      doc.text(title, 62, yPos + 7);
      yPos += 38;
    }

    // ── HELPER: Field Row ──
    function fieldRow(label: string, value: string) {
      if (yPos > 740) {
        doc.addPage();
        yPos = 50;
      }
      doc.fontSize(9).fill(GRAY).font('Helvetica-Bold');
      doc.text(label, 55, yPos, { width: 150 });
      doc.fontSize(10).fill(DARK).font('Helvetica');
      doc.text(value || '-', 210, yPos, { width: pageWidth - 160 });
      const textHeight = Math.max(
        doc.heightOfString(label, { width: 150 }),
        doc.heightOfString(value || '-', { width: pageWidth - 160 })
      );
      yPos += Math.max(textHeight, 14) + 6;
    }

    // ── SECTION 1: Personal Information ──
    sectionHeader('1. Personal Information');
    fieldRow('Full Name', `${data.firstName} ${data.lastName}`);
    fieldRow('Email Address', data.email);
    fieldRow('Phone Number', data.phone);
    fieldRow('Address', data.address);
    fieldRow('Gender', data.gender);
    fieldRow('Date of Birth', data.dateOfBirth);

    // ── SECTION 2: Sizing & Merchandise ──
    sectionHeader('2. Sizing & Merchandise');
    fieldRow('T-Shirt Size', data.tshirtSize);
    fieldRow('Hoodie Size', data.hoodieSize);
    fieldRow('Pants Size', data.pantsSize);
    fieldRow('Shoe Size (EU)', data.shoeSize);

    // ── SECTION 3: TEDx Experience ──
    sectionHeader('3. TEDx Experience');
    fieldRow('Attended TED/TEDx?', data.attendedTedx);
    if (data.attendedTedx === 'Yes' && data.attendedDetails) {
      fieldRow('Events Attended', data.attendedDetails);
    }
    fieldRow('Organized TEDx?', data.organizedTedx);
    if (data.organizedTedx === 'Yes' && data.organizedEventName) {
      fieldRow('Event & Role', data.organizedEventName);
    }

    // ── SECTION 4: Preferred Position ──
    sectionHeader('4. Preferred Position');
    fieldRow('Position', POSITION_LABELS[data.preferredPosition] || data.preferredPosition);

    // ── SECTION 5: Motivation ──
    sectionHeader('5. Motivation');
    if (yPos > 650) { doc.addPage(); yPos = 50; }
    doc.fontSize(10).fill(DARK).font('Helvetica');
    doc.text(data.motivation || '-', 55, yPos, { width: pageWidth - 10 });
    yPos += doc.heightOfString(data.motivation || '-', { width: pageWidth - 10 }) + 10;

    // ── SECTION 6: Additional Info ──
    sectionHeader('6. Additional Information');
    if (data.linkedin) fieldRow('LinkedIn', data.linkedin);
    fieldRow('TED.com Profile Name', data.tedProfileName);
    fieldRow('TED.com Profile URL', data.tedProfileUrl);
    if (data.notes) {
      doc.fontSize(9).fill(GRAY).font('Helvetica-Bold');
      doc.text('Notes', 55, yPos);
      yPos += 14;
      doc.fontSize(10).fill(DARK).font('Helvetica');
      doc.text(data.notes, 55, yPos, { width: pageWidth - 10 });
      yPos += doc.heightOfString(data.notes, { width: pageWidth - 10 }) + 10;
    }

    // ── SECTION 7: Uploaded Photo ──
    if (data.formalPhoto?.data) {
      sectionHeader('7. Formal Photo');
      try {
        const photoBuffer = Buffer.from(data.formalPhoto.data, 'base64');
        if (yPos > 500) { doc.addPage(); yPos = 50; }
        doc.image(photoBuffer, 55, yPos, { width: 150, height: 180, fit: [150, 180] });
        yPos += 190;
      } catch (e) {
        doc.fontSize(9).fill(GRAY).font('Helvetica');
        doc.text('[Photo attached separately]', 55, yPos);
        yPos += 20;
      }
    }

    // ── SECTION 8: CV/Resume Note ──
    if (data.cvResume?.data) {
      if (yPos > 720) { doc.addPage(); yPos = 50; }
      doc.fontSize(9).fill(GRAY).font('Helvetica');
      doc.text(`📎 CV/Resume attached: ${data.cvResume.name}`, 55, yPos);
      yPos += 20;
    }

    // ── FOOTER ──
    const addFooter = () => {
      const footerY = doc.page.height - 45;
      doc.rect(0, footerY - 5, doc.page.width, 50).fill(DARK);
      doc.rect(0, footerY - 5, doc.page.width, 3).fill(RED);
      doc.fontSize(8).fill('#ffffff').font('Helvetica-Bold');
      doc.text('TEDxAmman', 50, footerY + 8, { continued: true });
      doc.fill('#999999').font('Helvetica');
      doc.text(' | Where Ideas Meet History | TEDxAmman.org', { continued: false });
      doc.fontSize(7).fill('#666666');
      doc.text('This document is auto-generated and confidential.', 50, footerY + 22);
    };

    // Add footer to all pages
    const pageCount = doc.bufferedPageRange();
    for (let i = 0; i < (pageCount.count || 1); i++) {
      doc.switchToPage(i);
      addFooter();
    }

    doc.end();
  });
}

/* ─────────────────────────────────────────────────────────────
   Generate Excel File
   ───────────────────────────────────────────────────────────── */
async function generateExcel(data: RegistrationData): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TEDxAmman';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Registration', {
    properties: { tabColor: { argb: 'FFE62B1E' } },
  });

  // Define columns
  const columns = [
    { header: 'First Name', key: 'firstName', width: 18 },
    { header: 'Last Name', key: 'lastName', width: 18 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Phone', key: 'phone', width: 20 },
    { header: 'Address', key: 'address', width: 30 },
    { header: 'Gender', key: 'gender', width: 15 },
    { header: 'Date of Birth', key: 'dateOfBirth', width: 15 },
    { header: 'T-Shirt Size', key: 'tshirtSize', width: 14 },
    { header: 'Hoodie Size', key: 'hoodieSize', width: 14 },
    { header: 'Pants Size', key: 'pantsSize', width: 14 },
    { header: 'Shoe Size (EU)', key: 'shoeSize', width: 16 },
    { header: 'Attended TED/TEDx', key: 'attendedTedx', width: 20 },
    { header: 'Events Attended', key: 'attendedDetails', width: 30 },
    { header: 'Organized TEDx', key: 'organizedTedx', width: 18 },
    { header: 'Organized Event', key: 'organizedEventName', width: 30 },
    { header: 'Preferred Position', key: 'preferredPosition', width: 30 },
    { header: 'Motivation', key: 'motivation', width: 50 },
    { header: 'LinkedIn', key: 'linkedin', width: 35 },
    { header: 'TED.com Profile Name', key: 'tedProfileName', width: 28 },
    { header: 'TED.com Profile URL', key: 'tedProfileUrl', width: 42 },
    { header: 'Notes', key: 'notes', width: 40 },
    { header: 'Invitation Reference', key: 'invitationReference', width: 22 },
    { header: 'Submission Date', key: 'submissionDate', width: 22 },
  ];

  sheet.columns = columns;

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE62B1E' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  headerRow.height = 28;

  // Add data row
  sheet.addRow({
    ...data,
    preferredPosition: POSITION_LABELS[data.preferredPosition] || data.preferredPosition,
    attendedDetails: data.attendedDetails || '',
    organizedEventName: data.organizedEventName || '',
    linkedin: data.linkedin || '',
    notes: data.notes || '',
    submissionDate: new Date().toLocaleString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    }),
  });

  // Style data row
  const dataRow = sheet.getRow(2);
  dataRow.alignment = { vertical: 'top', wrapText: true };

  // Add borders to all cells
  sheet.eachRow((row) => {
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
        bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
        left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
        right: { style: 'thin', color: { argb: 'FFE0E0E0' } },
      };
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/* ─────────────────────────────────────────────────────────────
   Generate Branded Email HTML
   ───────────────────────────────────────────────────────────── */
function generateEmailHTML(data: RegistrationData): string {
  const positionLabel = escapeHtml(POSITION_LABELS[data.preferredPosition] || data.preferredPosition);

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif;-webkit-font-smoothing:antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#050505;padding:30px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#121212;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.05);box-shadow:0 10px 40px rgba(0,0,0,0.8);">

          <!-- GLOWING TOP RED BAR -->
          <tr>
            <td style="background:#e62b1e;height:6px;box-shadow:0 0 15px rgba(230,43,30,0.6);"></td>
          </tr>

          <!-- HERO BANNER WITH EVENT PICTURE -->
          <tr>
            <td style="padding:0;background-color:#000000;position:relative;">
              <img src="https://tedxamman.org/email/announcement-hero.jpg" width="600" alt="TEDxAmman at the Roman Theater" style="width:100%;height:auto;display:block;opacity:0.9;border-bottom:1px solid rgba(230,43,30,0.3);" />
              <div style="background:linear-gradient(to top, rgba(18,18,18,1) 0%, rgba(18,18,18,0.7) 40%, rgba(18,18,18,0) 100%);padding:60px 40px 30px;text-align:center;position:absolute;bottom:0;left:0;right:0;">
                <p style="margin:0;font-size:11px;color:#e62b1e;letter-spacing:4px;text-transform:uppercase;font-weight:700;">Welcome to</p>
                <h1 style="margin:8px 0 5px;font-size:36px;color:#ffffff;font-weight:900;letter-spacing:-1px;">Theme To Be Announced</h1>
                <p style="margin:0;font-size:14px;color:rgba(255,255,255,0.7);font-weight:300;letter-spacing:0.5px;">Organizer & Team Application</p>
              </div>
            </td>
          </tr>

          <!-- MAIN CONTENT -->
          <tr>
            <td style="padding:40px;background-color:#121212;">

              <!-- Greeting -->
              <p style="margin:0 0 20px;font-size:18px;color:#ffffff;font-weight:600;">
                Dear ${escapeHtml(data.firstName)},
              </p>

              <p style="margin:0 0 20px;font-size:15px;color:#a0a0a0;line-height:1.7;">
                Thank you for registering to join the organizing team for <strong style="color:#ffffff;">TEDxAmman 2027</strong>.
                We are building the largest independently organized TEDx conference in the MENA region, and we are incredibly glad to have you with us.
              </p>

              <p style="margin:0 0 30px;font-size:15px;color:#a0a0a0;line-height:1.7;">
                We have received your application for the role of <strong style="color:#e62b1e;">${positionLabel}</strong>.
                The core team will review your details soon.
              </p>

              <!-- INFO CARDS ROW -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 30px;">
                <tr>
                  <!-- Next Steps Card -->
                  <td width="100%" valign="top">
                    <div style="background:linear-gradient(145deg, rgba(230,43,30,0.05) 0%, rgba(230,43,30,0.01) 100%);border:1px solid rgba(230,43,30,0.15);border-radius:12px;padding:24px;border-left:4px solid #e62b1e;">
                      <p style="margin:0 0 12px;font-size:12px;color:#e62b1e;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;">📋 Next Steps</p>
                      <ul style="margin:0;padding-left:18px;color:#a0a0a0;font-size:14px;line-height:1.8;">
                        <li style="margin-bottom:6px;">The team will review your registration details.</li>
                        <li style="margin-bottom:6px;">You will receive your <strong style="color:#ffffff;">team assignment and onboarding info</strong> via email.</li>
                        <li style="margin-bottom:6px;">We will invite you to the organizer orientation session.</li>
                        <li>Your merchandise and team credentials will be prepared.</li>
                      </ul>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Attachments Note -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 30px;">
                <tr>
                  <td style="background-color:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.05);border-radius:12px;padding:20px;">
                    <p style="margin:0 0 10px;font-size:12px;color:#ffffff;font-weight:600;letter-spacing:1px;text-transform:uppercase;">📎 Attachments Included</p>
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td width="20" valign="top" style="padding-top:2px;"><span style="color:#e62b1e;">📄</span></td>
                        <td style="font-size:14px;color:#888;line-height:1.6;padding-bottom:8px;">
                          <strong style="color:#d0d0d0;">Registration PDF</strong><br/>A complete copy of your submitted details.
                        </td>
                      </tr>
                      <tr>
                        <td width="20" valign="top" style="padding-top:2px;"><span style="color:#e62b1e;">🖼️</span></td>
                        <td style="font-size:14px;color:#888;line-height:1.6;">
                          <strong style="color:#d0d0d0;">Signed NDA copies</strong><br/>Your completed English and Arabic NDA files are attached for your records.
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              ${organizerCommunityPanel}

              <p style="margin:0 0 20px;font-size:15px;color:#a0a0a0;line-height:1.7;">
                This event will bring together <strong style="color:#ffffff;">over 4,000 attendees</strong> at the iconic 2,000-year-old Roman Theatre in Amman, Jordan.
                Thank you for stepping up to be part of the organizing team.
              </p>

              <p style="margin:0;font-size:15px;color:#a0a0a0;line-height:1.7;">
                If you have any questions, reach out to us at<br/>
                <a href="mailto:team-management@TEDxAmman.org" style="color:#e62b1e;text-decoration:none;font-weight:600;border-bottom:1px solid rgba(230,43,30,0.3);padding-bottom:2px;">team-management@TEDxAmman.org</a>
              </p>

            </td>
          </tr>

          <!-- SIGNATURE -->
          <tr>
            <td style="padding:0 40px 40px;background-color:#121212;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="border-top:1px solid rgba(255,255,255,0.05);padding-top:30px;">
                    <p style="margin:0 0 4px;font-size:15px;color:#ffffff;font-weight:600;">Best regards,</p>
                    <p style="margin:0 0 4px;font-size:14px;color:#e62b1e;font-weight:700;letter-spacing:0.5px;">The TEDxAmman Organizing Team</p>
                    <p style="margin:0;font-size:12px;color:#666;font-style:italic;">Where Ideas Meet History</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td style="background-color:#0a0a0a;padding:30px 40px;text-align:center;">
              <table cellpadding="0" cellspacing="0" style="margin:0 auto;">
                <tr>
                  <td>
                    <span style="font-size:24px;font-weight:900;letter-spacing:-0.5px;">
                      <span style="color:#e62b1e;">TEDx</span><span style="color:#ffffff;">Amman</span>
                    </span>
                  </td>
                </tr>
              </table>
              <p style="margin:16px 0 0;font-size:11px;color:#666;line-height:1.5;">
                <a href="https://TEDxAmman.org" style="color:#999;text-decoration:none;">TEDxAmman.org</a>
                &nbsp;&nbsp;•&nbsp;&nbsp;
                <a href="https://www.instagram.com/tedx_amman/" style="color:#999;text-decoration:none;">Instagram</a>
                &nbsp;&nbsp;•&nbsp;&nbsp;
                <a href="https://linkedin.com/company/TEDxAmman" style="color:#999;text-decoration:none;">LinkedIn</a>
                &nbsp;&nbsp;•&nbsp;&nbsp;
                <a href="https://www.facebook.com/TEDxAmman/" style="color:#999;text-decoration:none;">Facebook</a>
              </p>
              <p style="margin:16px 0 0;font-size:10px;color:#444;">
                The Roman Theatre, Amman, Jordan &nbsp;|&nbsp; © ${new Date().getFullYear()} TEDxAmman. All rights reserved.
              </p>
              <p style="margin:8px 0 0;font-size:9px;color:#333;">
                This event is independently organized under license from TED.
              </p>
            </td>
          </tr>

          <!-- BOTTOM RED BAR -->
          <tr>
            <td style="background:#e62b1e;height:4px;box-shadow:0 0 10px rgba(230,43,30,0.4);"></td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  return prepareEmailPresentation(html, 'Welcome to TEDxAmman 2027: Your Registration is Confirmed!').html;
}

/* ─────────────────────────────────────────────────────────────
   Main Handler
   ───────────────────────────────────────────────────────────── */
export const handler: Handler = async (event) => {
  const headers = { ...getCorsHeaders(event, 'POST, OPTIONS'), 'Cache-Control': 'no-store' };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ success: false, message: 'Method not allowed' }),
    };
  }

  try {
    const rawBody = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '';
    if (Buffer.byteLength(rawBody) > 5_900_000) {
      return { statusCode: 413, headers, body: JSON.stringify({ success: false, message: 'The registration upload is too large.' }) };
    }
    let parsed: unknown;
    try { parsed = JSON.parse(rawBody); }
    catch { return { statusCode: 400, headers, body: JSON.stringify({ success: false, message: 'A valid registration request is required.' }) }; }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { statusCode: 400, headers, body: JSON.stringify({ success: false, message: 'A valid registration request is required.' }) };
    }
    const data = parsed as RegistrationData;
    let claims: ReturnType<typeof verifyInvitationAccess>;
    try {
      claims = verifyInvitationAccess(data.invitationAccessToken, 'organizer');
    } catch {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ success: false, reason: 'invitation_access_expired', message: 'Your secure invitation session has expired. Enter your invitation code again.' }),
      };
    }
    const rejectRegistration = (statusCode: number, reason: string, message: string) => {
      // Keep logs diagnostic without recording submitted personal data or invitation secrets.
      console.warn(`Organizer registration rejected [${String(claims.sub).slice(0, 8)}]: ${reason}`);
      return {
        statusCode,
        headers,
        body: JSON.stringify({ success: false, reason, message }),
      };
    };

    const textFields: (keyof RegistrationData)[] = [
      'firstName', 'lastName', 'email', 'phone', 'address', 'gender', 'dateOfBirth',
      'tshirtSize', 'hoodieSize', 'pantsSize', 'shoeSize', 'attendedTedx',
      'attendedDetails', 'organizedTedx', 'organizedEventName', 'preferredPosition',
      'motivation', 'linkedin', 'notes',
      'tedProfileName', 'tedProfileUrl',
    ];
    const fieldLimits: Partial<Record<keyof RegistrationData, number>> = {
      firstName: 120, lastName: 120, email: 320, phone: 80, address: 500, gender: 40,
      dateOfBirth: 10, tshirtSize: 20, hoodieSize: 20, pantsSize: 20, shoeSize: 20,
      attendedTedx: 20, attendedDetails: 4000, organizedTedx: 20, organizedEventName: 300,
      preferredPosition: 120, motivation: 4000, linkedin: 600, notes: 4000,
      tedProfileName: 160, tedProfileUrl: 600,
    };
    for (const field of textFields) {
      if (typeof data[field] === 'string') (data as unknown as Record<string, unknown>)[field] = clean(data[field], fieldLimits[field] || 4000);
    }
    data.email = String(data.email || '').toLowerCase();
    data.invitationReference = String(claims.sub).slice(0, 8).toUpperCase();

    // Validate required fields
    const required = [
      data.email, data.firstName, data.lastName, data.phone, data.address, data.gender, data.dateOfBirth,
      data.tshirtSize, data.hoodieSize, data.pantsSize, data.shoeSize, data.attendedTedx,
      data.organizedTedx, data.preferredPosition, data.motivation, data.tedProfileName, data.tedProfileUrl,
    ];
    if (required.some(value => !value) || !/^\S+@\S+\.\S+$/.test(data.email)) {
      return rejectRegistration(400, 'missing_required_fields', 'Complete every required field and enter a valid email address.');
    }
    const allowedSizes = new Set(['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL']);
    if (!POSITION_LABELS[data.preferredPosition] || !['Yes', 'No'].includes(data.attendedTedx) || !['Yes', 'No'].includes(data.organizedTedx)
      || !allowedSizes.has(data.tshirtSize) || !allowedSizes.has(data.hoodieSize) || !allowedSizes.has(data.pantsSize)
      || !Number.isInteger(Number(data.shoeSize)) || Number(data.shoeSize) < 36 || Number(data.shoeSize) > 51
      || !['Male', 'Female', 'Prefer not to say'].includes(data.gender)
      || !/^\d{4}-\d{2}-\d{2}$/.test(data.dateOfBirth) || Number.isNaN(Date.parse(`${data.dateOfBirth}T00:00:00Z`))
      || Date.parse(`${data.dateOfBirth}T00:00:00Z`) > Date.now()) {
      return rejectRegistration(400, 'invalid_registration_fields', 'One or more registration selections are invalid. Review the form and try again.');
    }

    if (claims.inviteeEmail && claims.inviteeEmail.toLowerCase() !== data.email) {
      return rejectRegistration(403, 'invitee_email_mismatch', 'Use the email address assigned to this invitation.');
    }
    try {
      const tedUrl = new URL(data.tedProfileUrl);
      if (!['ted.com', 'www.ted.com'].includes(tedUrl.hostname.toLowerCase()) || !/^\/profiles\/[^/]+\/?$/i.test(tedUrl.pathname)) throw new Error();
      tedUrl.protocol = 'https:';
      tedUrl.hostname = 'www.ted.com';
      tedUrl.search = '';
      tedUrl.hash = '';
      data.tedProfileUrl = tedUrl.toString();
    } catch {
      return rejectRegistration(400, 'invalid_ted_profile', 'Enter the public TED.com profile URL from View Profile, for example https://www.ted.com/profiles/12345678.');
    }
    if (claims.inviteeName) {
      const expectedName = claims.inviteeName.trim().toLowerCase().replace(/\s+/g, ' ');
      const submittedName = `${data.firstName} ${data.lastName}`.trim().toLowerCase().replace(/\s+/g, ' ');
      if (expectedName !== submittedName) {
        return rejectRegistration(403, 'invitee_name_mismatch', 'Use the name assigned to this invitation.');
      }
    }

    const photoTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const cvTypes = new Set([
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]);
    const pdfTypes = new Set(['application/pdf']);
    if (!data.formalPhoto?.data) return rejectRegistration(400, 'formal_photo_required', 'Upload your formal profile photo.');
    if (!data.signedNdaEnglish?.data || !data.signedNdaArabic?.data || data.ndaAccepted !== true) {
      return rejectRegistration(400, 'signed_ndas_required', 'Download, complete, sign, and upload both the English and Arabic NDA files.');
    }

    let photoBuffer: Buffer;
    let cvBuffer: Buffer | undefined;
    let ndaEnglishBuffer: Buffer;
    let ndaArabicBuffer: Buffer;
    try {
      photoBuffer = decodeUpload(data.formalPhoto, 'Formal photo', photoTypes, 2 * 1024 * 1024);
      cvBuffer = data.cvResume?.data ? decodeUpload(data.cvResume, 'CV', cvTypes, 2 * 1024 * 1024) : undefined;
      ndaEnglishBuffer = decodeUpload(data.signedNdaEnglish, 'Signed English NDA', pdfTypes, 2 * 1024 * 1024);
      ndaArabicBuffer = decodeUpload(data.signedNdaArabic, 'Signed Arabic NDA', pdfTypes, 2 * 1024 * 1024);
      assertFileSignature(photoBuffer, data.formalPhoto.type, 'Formal photo');
      if (cvBuffer && data.cvResume) assertFileSignature(cvBuffer, data.cvResume.type, 'CV');
      assertPdf(ndaEnglishBuffer, 'Signed English NDA');
      assertPdf(ndaArabicBuffer, 'Signed Arabic NDA');
    } catch (error) {
      return rejectRegistration(400, 'invalid_document', error instanceof Error ? error.message : 'One of the uploaded documents is invalid.');
    }
    const totalUploadBytes = photoBuffer.length + (cvBuffer?.length || 0) + ndaEnglishBuffer.length + ndaArabicBuffer.length;
    if (totalUploadBytes > MAX_TOTAL_UPLOAD_BYTES) {
      return rejectRegistration(413, 'combined_upload_too_large', 'Your uploads exceed 4 MB combined. Compress the photo or documents and try again.');
    }

    const pdfBuffer = await generatePDF(data);
    const excelBuffer = await generateExcel(data);
    const registrationId = randomUUID();
    const uploadedPaths: string[] = [];
    const documents: Partial<Record<DocumentKind, DocumentMetadata>> = {};
    const uploadDocument = async (kind: DocumentKind, buffer: Buffer, type: string, originalName: string) => {
      const extension = extensionFor(type, 'bin');
      const path = `${registrationId}/${kind}-${randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from(ORGANIZER_BUCKET).upload(path, buffer, {
        contentType: type, cacheControl: '3600', upsert: false,
      });
      if (error) throw error;
      uploadedPaths.push(path);
      documents[kind] = {
        path,
        name: safeFilename(originalName, `${kind}.${extension}`),
        type,
        size: buffer.length,
        sha256: createHash('sha256').update(buffer).digest('hex'),
      };
    };

    try {
      await uploadDocument('summaryPdf', pdfBuffer, 'application/pdf', `TEDxAmman_Registration_${data.firstName}_${data.lastName}.pdf`);
      await uploadDocument('summaryXlsx', excelBuffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `TEDxAmman_Registration_${data.firstName}_${data.lastName}.xlsx`);
      await uploadDocument('formalPhoto', photoBuffer, data.formalPhoto.type, data.formalPhoto.name);
      if (cvBuffer && data.cvResume) await uploadDocument('cvResume', cvBuffer, data.cvResume.type, data.cvResume.name);
      await uploadDocument('signedNdaEnglish', ndaEnglishBuffer, 'application/pdf', data.signedNdaEnglish.name);
      await uploadDocument('signedNdaArabic', ndaArabicBuffer, 'application/pdf', data.signedNdaArabic.name);

      const registration = Object.fromEntries(
        textFields.map(field => [field, typeof data[field] === 'string' ? data[field].trim() : (data[field] || '')])
      );
      const { data: completedRegistrationId, error: completionError } = await supabase.rpc('complete_organizer_registration', {
        p_registration_id: registrationId,
        p_access_jti: claims.accessJti,
        p_registration: registration,
        p_documents: documents,
      });
      if (completionError) {
        await supabase.storage.from(ORGANIZER_BUCKET).remove(uploadedPaths);
        const msg = completionError.message || '';
        if (msg.includes('email_mismatch')) {
          return rejectRegistration(400, 'email_mismatch', 'The email provided does not match the invitation email. Please check for typos or spaces.');
        }
        if (msg.includes('already_completed')) {
          return rejectRegistration(409, 'registration_already_completed', 'This organizer invitation registration has already been completed.');
        }
        if (msg.includes('token_expired') || msg.includes('token_inactive') || msg.includes('max_uses_reached')) {
          return rejectRegistration(403, 'token_invalid', 'This invitation token is no longer valid or has expired.');
        }
        throw completionError;
      }
      if (!completedRegistrationId) {
        await supabase.storage.from(ORGANIZER_BUCKET).remove(uploadedPaths);
        return rejectRegistration(500, 'internal_error', 'Failed to complete registration due to an unknown database issue.');
      }
    } catch (error) {
      if (uploadedPaths.length) await supabase.storage.from(ORGANIZER_BUCKET).remove(uploadedPaths);
      throw error;
    }

    const participantAttachments: nodemailer.SendMailOptions['attachments'] = [
      {
        filename: safeFilename(`TEDxAmman_Registration_${data.firstName}_${data.lastName}.pdf`, 'TEDxAmman_Registration.pdf'),
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
      {
        filename: safeFilename(data.signedNdaEnglish.name, 'TEDxAmman_Signed_NDA_English.pdf'),
        content: ndaEnglishBuffer,
        contentType: 'application/pdf',
      },
      {
        filename: safeFilename(data.signedNdaArabic.name, 'TEDxAmman_Signed_NDA_Arabic.pdf'),
        content: ndaArabicBuffer,
        contentType: 'application/pdf',
      },
    ];

    const adminAttachments: nodemailer.SendMailOptions['attachments'] = [
      ...participantAttachments,
      {
        filename: safeFilename(`TEDxAmman_Registration_${data.firstName}_${data.lastName}.xlsx`, 'TEDxAmman_Registration.xlsx'),
        content: excelBuffer,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    ];

    if (data.formalPhoto?.data) {
      adminAttachments.push({
        filename: safeFilename(data.formalPhoto.name, 'Profile_Picture.jpg'),
        content: photoBuffer,
        contentType: data.formalPhoto.type,
      });
    }
    if (data.cvResume?.data) {
      adminAttachments.push({
        filename: safeFilename(data.cvResume.name, 'CV_Resume.pdf'),
        content: cvBuffer!,
        contentType: data.cvResume.type,
      });
    }

    // Send email via centralized email utility (with BCC archive, retry, logging)
    invalidateSmtpRuntime();
    const participantDelivery = await sendSecureEmail({
      from: FROM_EMAIL,
      to: data.email,
      cc: [...TEAM_MEMBER_CC],
      subject: `Welcome to TEDxAmman 2027: Your Registration is Confirmed! 🎉`,
      html: generateEmailHTML(data),
      attachments: participantAttachments,
      emailType: 'ORGANIZER_REGISTRATION',
    });

    const adminDelivery = await sendSecureEmail({
      from: FROM_EMAIL,
      to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
      cc: 'team-management@tedxamman.org',
      subject: `Organizer Invitation Completed - ${data.firstName} ${data.lastName}`.replace(/[\r\n]/g, ' '),
      html: `<!doctype html><html><body style="margin:0;background:#050505;color:#ddd;font-family:Arial,sans-serif"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center"><table width="600" style="max-width:600px;width:100%;background:#111;border:1px solid #292929;border-radius:16px;overflow:hidden"><tr><td style="height:5px;background:#e62b1e"></td></tr><tr><td style="padding:34px"><b style="font-size:25px;color:#e62b1e">TEDx</b><b style="font-size:25px;color:#fff">Amman</b><h1 style="margin:26px 0 18px;color:#fff;font-size:22px">Organizer registration completed</h1><p style="line-height:1.8;color:#aaa"><b style="color:#fff">Name:</b> ${escapeHtml(`${data.firstName} ${data.lastName}`)}<br><b style="color:#fff">Email:</b> ${escapeHtml(data.email)}<br><b style="color:#fff">Preferred position:</b> ${escapeHtml(POSITION_LABELS[data.preferredPosition] || data.preferredPosition)}<br><b style="color:#fff">TED profile name:</b> ${escapeHtml(data.tedProfileName)}<br><b style="color:#fff">TED profile:</b> <a href="${escapeHtml(data.tedProfileUrl)}" style="color:#e62b1e">${escapeHtml(data.tedProfileUrl)}</a><br><b style="color:#fff">Reference:</b> ${escapeHtml(data.invitationReference)}</p><p style="color:#aaa;font-size:13px;line-height:1.7">The registration PDF, spreadsheet, formal photo, CV (when provided), and both signed NDA files are attached. The complete record is also available in the secure <a href="https://tedxamman.org/admin/organizer-registrations" style="color:#e62b1e">Organizer Registrations dashboard</a>.</p></td></tr></table></td></tr></table></body></html>`,
      attachments: adminAttachments,
      emailType: 'ORGANIZER_REGISTRATION_ADMIN',
    });

    await supabase.from('organizer_registrations').update({
      participant_email_status: participantDelivery.success ? 'sent' : 'failed',
      admin_email_status: adminDelivery.success ? 'sent' : 'failed',
      updated_at: new Date().toISOString(),
    }).eq('id', registrationId);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        message: 'Registration processed successfully',
        reference: data.invitationReference,
        emailSent: participantDelivery.success,
        emailWarning: participantDelivery.error || null,
        adminNotificationSent: adminDelivery.success,
      }),
    };
  } catch (error: unknown) {
    console.error('Error processing registration:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, message: 'Unable to process the organizer registration right now.' }),
    };
  }
};
