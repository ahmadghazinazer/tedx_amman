import type { Handler } from '@netlify/functions';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import ExcelJS from 'exceljs';
import { AdminAuthorizationError, verifyAdminRequest, getCorsHeaders } from '../shared/admin-security';
import { verifyRuntimeSmtp } from '../shared/smtp-runtime';
import { classifySmtpError } from '../shared/email-utils';
import { encryptEmailPayload } from '../shared/email-jobs';
import {
  createInvitationCode,
  formatInvitationCode,
  hashInvitationCode,
} from '../shared/invitation-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);


const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

// ─── Phase 2 Interview Invitation Email ──────────────────────────────────────
function buildPhase2Email(params: {
  firstName: string;
  lastName: string;
  email: string;
  invitationCode: string;
  invitationUrl: string;
  availableSlots: Array<{ datetime: string; duration_minutes: number; label?: string | null }>;
  expiresAtLabel: string;
  hasHero: boolean;
}): string {
  const safeName = escapeHtml(params.firstName);
  const safeFullName = escapeHtml(`${params.firstName} ${params.lastName}`);
  const safeEmail = escapeHtml(params.email);
  const safeCode = escapeHtml(params.invitationCode);
  const safeUrl = escapeHtml(params.invitationUrl);
  const safeExpiry = escapeHtml(params.expiresAtLabel);

  const slotsHtml = params.availableSlots.length > 0
    ? params.availableSlots.map((slot, i) => {
        const dt = new Date(slot.datetime);
        const dateLabel = dt.toLocaleDateString('en-US', {
          weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Amman',
        });
        const timeLabel = dt.toLocaleTimeString('en-US', {
          hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman', timeZoneName: 'short',
        });
        return `<tr><td style="padding:13px 20px;border-bottom:1px solid #252525;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="width:28px;height:28px;border-radius:50%;background:#e62b1e;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:900;flex-shrink:0;">${i + 1}</div>
            <div>
              <div style="color:#fff;font-size:13px;font-weight:800;">${escapeHtml(dateLabel)}</div>
              <div style="color:#9a9a9a;font-size:11px;margin-top:2px;">${escapeHtml(timeLabel)} &nbsp;·&nbsp; ${slot.duration_minutes} min${slot.label ? ` &nbsp;·&nbsp; <span style="color:#e62b1e">${escapeHtml(slot.label)}</span>` : ''}</div>
            </div>
          </div>
        </td></tr>`;
      }).join('')
    : `<tr><td style="padding:16px 20px;color:#666;font-size:13px;text-align:center;font-style:italic;">
        Slots are being finalized — you will be able to select your preferred time on the scheduling page.
      </td></tr>`;

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;color:#d8d8d8;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Phase 2 · You have been selected for a TEDxAmman interview. Schedule your slot now.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#111111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
        <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>

        <!-- Header -->
        <tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">
              <span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#ffffff;">Amman</span>
              <div style="margin-top:6px;color:#606060;font-size:9px;letter-spacing:2px;text-transform:uppercase;">x = independently organized TED event</div>
            </td>
            <td valign="middle" align="right">
              <span style="display:inline-block;padding:8px 13px;background:linear-gradient(135deg,rgba(230,43,30,0.15),rgba(230,43,30,0.05));border:1px solid rgba(230,43,30,0.3);border-radius:999px;color:#e62b1e;font-size:9px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Phase 2 · Interview</span>
            </td>
          </tr></table>
        </td></tr>

        ${params.hasHero ? `<tr><td><img src="cid:invitationHero" alt="TEDxAmman conference" width="640" style="display:block;width:100%;height:auto;max-height:245px;object-fit:cover;border:0;"></td></tr>` : ''}

        <!-- Phase 2 Badge -->
        <tr><td style="padding:40px 38px 0;">
          <div style="display:inline-block;padding:8px 16px;background:linear-gradient(135deg,#1a0a00,#0d0000);border:1px solid rgba(230,43,30,0.4);border-radius:999px;margin-bottom:22px;">
            <span style="color:#ff6b4a;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">&#9733; Phase 2 ·  Selected</span>
          </div>

          <p style="margin:0 0 10px;color:#9a9a9a;font-size:15px;">Dear <strong style="color:#ffffff;">${safeName}</strong>,</p>

          <h1 style="margin:0 0 20px;color:#ffffff;font-size:32px;line-height:1.18;letter-spacing:-0.8px;font-weight:900;">
            You have been selected<br>
            <span style="color:#e62b1e;">to interview with us.</span>
          </h1>

          <p style="margin:0 0 16px;color:#c0c0c0;font-size:15px;line-height:1.9;">
            Congratulations, <strong style="color:#ffffff;">${safeFullName}</strong>. After a thorough review of your application, the TEDxAmman Management Team has selected you to advance to <strong style="color:#e62b1e;">Phase 2</strong> — a private interview before you can join our organizing team.
          </p>

          <p style="margin:0 0 32px;color:#8a8a8a;font-size:14px;line-height:1.85;">
            This is your opportunity to meet the team face-to-face, share your vision, and demonstrate how your experience and energy can contribute to building the <strong style="color:#ffffff;">Largest TEDx Event in the MENA Region</strong> — hosted at the iconic 2,000-year-old Roman Theatre in Amman, Jordan.
          </p>
        </td></tr>

        <!-- What is Phase 2 -->
        <tr><td style="padding:0 38px 32px;">
          <div style="background:#0a0a0a;border:1px solid #252525;border-left:4px solid #e62b1e;border-radius:12px;padding:22px 26px;">
            <p style="margin:0 0 14px;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">What is Phase 2?</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr><td width="32" valign="top"><span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:50%;background:#e62b1e;color:#fff;font-size:11px;font-weight:900;">1</span></td><td style="padding:2px 0 12px;color:#b0b0b0;font-size:13px;line-height:1.6;"> A private, 10-minute video interview via Google Meet with the TEDxAmman Management Team.</td></tr>
              <tr><td width="32" valign="top"><span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:50%;background:#e62b1e;color:#fff;font-size:11px;font-weight:900;">2</span></td><td style="padding:2px 0 12px;color:#b0b0b0;font-size:13px;line-height:1.6;"> You choose a time slot that works for you from a curated list of available times.</td></tr>
              <tr><td width="32" valign="top"><span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:50%;background:#e62b1e;color:#fff;font-size:11px;font-weight:900;">3</span></td><td style="padding:2px 0 0;color:#b0b0b0;font-size:13px;line-height:1.6;"> Upon booking, you will instantly receive a Google Meet link and a calendar invitation by email.</td></tr>
            </table>
          </div>
        </td></tr>

        <!-- Available Slots -->
        <tr><td style="padding:0 38px 32px;">
          <p style="margin:0 0 14px;color:#ffffff;font-size:15px;font-weight:800;">Available Interview Slots</p>
          <p style="margin:0 0 18px;color:#6a6a6a;font-size:12px;line-height:1.6;">These are the currently available time slots for your interview. Slots are limited and first-come, first-served. Book yours using the secure link below.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:12px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Interview schedule · Amman Time (UTC+3)</td></tr>
            ${slotsHtml}
          </table>
        </td></tr>

        <!-- Invitation Code -->
        <tr><td style="padding:0 38px 32px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Your personal access</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Invitation type</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">Phase 2 · Interview</td></tr>
            <tr><td style="padding:18px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Your access code</td><td align="right" style="padding:18px 20px;color:#e62b1e;font-family:Courier New,monospace;font-size:22px;font-weight:900;letter-spacing:2.5px;border-bottom:1px solid #252525;">${safeCode}</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;">Valid until</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:12px;font-weight:700;">${safeExpiry}</td></tr>
          </table>
        </td></tr>

        <!-- How to book -->
        <tr><td style="padding:0 38px 32px;">
          <div style="background:#0a0a0a;border:1px solid #262626;border-left:4px solid #e62b1e;border-radius:12px;padding:22px 26px;">
            <p style="margin:0 0 14px;color:#ffffff;font-size:14px;font-weight:800;">How to schedule your interview</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr><td width="32" valign="top"><span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:50%;background:#e62b1e;color:#fff;font-size:11px;font-weight:900;">1</span></td><td style="padding:2px 0 12px;color:#a8a8a8;font-size:13px;line-height:1.55;">Click the button below to open your secure interview scheduling page.</td></tr>
              <tr><td width="32" valign="top"><span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:50%;background:#e62b1e;color:#fff;font-size:11px;font-weight:900;">2</span></td><td style="padding:2px 0 12px;color:#a8a8a8;font-size:13px;line-height:1.55;">Enter your invitation code exactly as shown above.</td></tr>
              <tr><td width="32" valign="top"><span style="display:inline-block;width:24px;height:24px;line-height:24px;text-align:center;border-radius:50%;background:#e62b1e;color:#fff;font-size:11px;font-weight:900;">3</span></td><td style="padding:2px 0 0;color:#a8a8a8;font-size:13px;line-height:1.55;">Select your preferred interview slot. You will instantly receive your Google Meet link and calendar invite.</td></tr>
            </table>
          </div>
        </td></tr>

        <!-- CTA Button -->
        <tr><td style="padding:0 38px 36px;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:18px 42px;background:linear-gradient(135deg,#e62b1e,#c41f14);color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:900;letter-spacing:0.3px;box-shadow:0 8px 32px rgba(230,43,30,0.35);">
            Schedule My Interview &rarr;
          </a>
          <p style="margin:16px 0 0;color:#4a4a4a;font-size:11px;">Or visit: <a href="${safeUrl}" style="color:#e62b1e;text-decoration:none;">${safeUrl}</a></p>
          <p style="margin:10px 0 0;color:#4a4a4a;font-size:11px;">This invitation is personal and assigned to <strong style="color:#7a7a7a;">${safeEmail}</strong>. Do not forward the code.</p>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:24px 34px;background:#090909;border-top:1px solid #242424;text-align:center;">
          <span style="font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#ffffff;">Amman</span>
          <p style="margin:10px 0 4px;color:#b8b8b8;font-size:12px;font-weight:700;">TEDxAmman Management Team</p>
          <p style="margin:0;color:#505050;font-size:10px;line-height:1.7;">This is a private, confidential invitation. TEDxAmman is independently organized under license from TED.</p>
        </td></tr>
        <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Extract Cell String Safely ──────────────────────────────────────────────
function cleanExtractedString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();

  if (typeof val === 'object') {
    const obj = val as Record<string, any>;
    if (typeof obj.text === 'string' && obj.text.trim()) return obj.text.trim();
    if (typeof obj.hyperlink === 'string' && obj.hyperlink.trim()) {
      return String(obj.hyperlink).replace(/^mailto:/i, '').split('?')[0].trim();
    }
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((t: any) => t.text || '').join('').trim();
    }
    if (obj.result !== undefined) {
      return cleanExtractedString(obj.result);
    }
  }

  let s = String(val || '').trim();
  if (s.startsWith('{') && s.endsWith('}')) {
    try {
      const parsed = JSON.parse(s);
      if (parsed && typeof parsed.text === 'string') return parsed.text.trim();
      if (parsed && typeof parsed.hyperlink === 'string') {
        return String(parsed.hyperlink).replace(/^mailto:/i, '').split('?')[0].trim();
      }
    } catch { /* Treat non-JSON cell content as plain text. */ }
  }

  s = s.replace(/^mailto:/i, '').trim();
  // Strip non-breaking spaces and zero-width spaces
  s = s.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ').trim();
  return s;
}

function extractCellString(cell: ExcelJS.Cell | undefined): string {
  if (!cell) return '';
  return cleanExtractedString(cell.value) || (typeof cell.text === 'string' ? cleanExtractedString(cell.text) : '');
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

function extractEmail(cell: ExcelJS.Cell | undefined): string {
  const s = extractCellString(cell);
  const match = s.match(EMAIL_REGEX);
  return match ? match[0].toLowerCase() : '';
}

// ─── Parse Excel / CSV ───────────────────────────────────────────────────────
export async function parseExcelFile(base64Data: string): Promise<Array<{ name: string; email: string }>> {
  if (base64Data.length > 2_800_000) throw new Error('Upload must be smaller than 2 MB.');
  const buffer = Buffer.from(base64Data, 'base64');
  const workbook = new ExcelJS.Workbook();

  // Try loading as xlsx workbook, fallback to CSV if not a zip
  try {
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  } catch (xlsxErr) {
    try {
      const { Readable } = await import('stream');
      const stream = Readable.from(buffer);
      await workbook.csv.read(stream);
    } catch {
      throw xlsxErr;
    }
  }

  const sheet = workbook.worksheets[0];
  if (sheet && (sheet.rowCount > 2000 || sheet.columnCount > 100)) throw new Error('Spreadsheet is too large. Use at most 2000 rows and 100 columns.');
  if (!sheet || sheet.rowCount === 0) throw new Error('No worksheet or rows found in the file.');

  const results: Array<{ name: string; email: string }> = [];
  const seenEmails = new Set<string>();

  let headerRowNum = -1;
  let nameCol = -1;
  let firstNameCol = -1;
  let lastNameCol = -1;
  let emailCol = -1;

  // 1. Scan up to the first 15 rows to identify the header row flexibly
  for (let r = 1; r <= Math.min(15, sheet.rowCount); r++) {
    const row = sheet.getRow(r);
    let nCol = -1;
    let fnCol = -1;
    let lnCol = -1;
    let eCol = -1;

    row.eachCell((cell, colNum) => {
      const raw = extractCellString(cell);
      const val = raw.toLowerCase().replace(/[\s_-]+/g, ' ').trim();

      // Email column (English + Arabic + variations)
      if (
        /^(email|e mail|e-mail|mail|email address|e mail address|e-mail address|contact email|البريد|البريد الالكتروني|البريد الإلكتروني|ايميل)$/i.test(val) ||
        val.includes('email') || val.includes('e-mail') || val.includes('البريد')
      ) {
        if (eCol === -1) eCol = colNum;
      }
      // Separate First / Last Name
      else if (/^(first name|firstname|الاسم الاول|الاسم الأول)$/i.test(val)) {
        if (fnCol === -1) fnCol = colNum;
      } else if (/^(last name|lastname|surname|family name|اسم العائلة|العائلة)$/i.test(val)) {
        if (lnCol === -1) lnCol = colNum;
      }
      // Full Name column
      else if (
        /^(name|full name|fullname|candidate|candidate name|participant|participant name|student name|applicant|applicant name|الاسم|اسم)$/i.test(val) ||
        val.includes('name') || val.includes('الاسم')
      ) {
        if (nCol === -1) nCol = colNum;
      }
    });

    if (eCol !== -1 && (nCol !== -1 || (fnCol !== -1 && lnCol !== -1) || fnCol !== -1)) {
      headerRowNum = r;
      emailCol = eCol;
      nameCol = nCol;
      firstNameCol = fnCol;
      lastNameCol = lnCol;
      break;
    }
  }

  // 2. If no explicit header row matched, scan first 10 rows to detect which column contains email addresses
  if (emailCol === -1) {
    for (let r = 1; r <= Math.min(10, sheet.rowCount); r++) {
      const row = sheet.getRow(r);
      row.eachCell((cell, colNum) => {
        if (extractEmail(cell) && emailCol === -1) {
          emailCol = colNum;
        }
      });
      if (emailCol !== -1) break;
    }

    if (emailCol !== -1) {
      nameCol = emailCol === 1 ? 2 : 1;
      headerRowNum = 0; // Data starts from row 1
    }
  }

  // Default fallbacks if not resolved
  if (nameCol === -1 && firstNameCol === -1) nameCol = emailCol === 1 ? 2 : 1;
  if (emailCol === -1) emailCol = 2;

  const startRow = headerRowNum > 0 ? headerRowNum + 1 : 1;

  for (let r = startRow; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);

    let hasAnyData = false;
    row.eachCell(() => { hasAnyData = true; });
    if (!hasAnyData) continue;

    let emailVal = extractEmail(row.getCell(emailCol));
    let nameVal = '';

    if (firstNameCol !== -1 && lastNameCol !== -1) {
      const fn = extractCellString(row.getCell(firstNameCol));
      const ln = extractCellString(row.getCell(lastNameCol));
      nameVal = `${fn} ${ln}`.trim();
    } else if (firstNameCol !== -1) {
      nameVal = extractCellString(row.getCell(firstNameCol));
    } else if (nameCol !== -1) {
      nameVal = extractCellString(row.getCell(nameCol));
    }

    // Inverted column check: if nameCol had the email and emailCol had the name
    if (!emailVal && nameVal && extractEmail(row.getCell(nameCol))) {
      emailVal = extractEmail(row.getCell(nameCol));
      nameVal = extractCellString(row.getCell(emailCol));
    }

    // Fallback: if name is missing but email exists, infer friendly name from email prefix
    if (emailVal && !nameVal) {
      const prefix = emailVal.split('@')[0];
      nameVal = prefix.replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();
    }

    if (emailVal) {
      const normalizedEmail = emailVal.trim().toLowerCase();
      if (!seenEmails.has(normalizedEmail)) {
        seenEmails.add(normalizedEmail);
        results.push({ name: nameVal || normalizedEmail, email: normalizedEmail });
      }
    }
  }

  return results;
}

// ─── Handler ─────────────────────────────────────────────────────────────────
export const handler: Handler = async (event) => {
  const HEADERS = getCorsHeaders(event, 'POST, OPTIONS');
  const json = (statusCode: number, body: unknown) => ({ statusCode, headers: HEADERS, body: JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return json(200, { ok: true });
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });

  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Ticketing Manager'], { pages: ['/admin/interview-slots'] });
    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    const fileBase64 = String(body.fileBase64 || '');
    const roundId = String(body.roundId || '');
    const requestKey = String(body.requestKey || '');
    const expiresAt = body.expiresAt ? new Date(String(body.expiresAt)) : null;
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!fileBase64) return json(400, { error: 'No Excel or CSV file data was provided.' });
    if (!uuid.test(roundId)) return json(400, { error: 'Select an active interview round.' });
    if (!uuid.test(requestKey)) return json(400, { error: 'A valid request key is required for duplicate-safe delivery.' });
    if (expiresAt && isNaN(expiresAt.getTime())) return json(400, { error: 'Invalid expiration date.' });
    if (process.env.EMAIL_JOBS_ENABLED !== 'true') return json(503, { error: 'Queued interview email delivery is not enabled.' });

    let rows: Array<{ name: string; email: string }>;
    try { rows = await parseExcelFile(fileBase64); }
    catch (error) { return json(400, { error: `Could not read the file: ${error instanceof Error ? error.message : 'Invalid format'}` }); }
    if (!rows.length) return json(400, { error: 'No valid name/email rows were found. Use columns labeled Name and Email.' });
    if (rows.length > 500) return json(400, { error: `Process at most 500 candidates per upload. This file contains ${rows.length}.` });

    const { data: round, error: roundError } = await supabase.from('interview_rounds').select('id,name,status').eq('id', roundId).maybeSingle();
    if (roundError || !round || round.status !== 'active') return json(400, { error: 'The selected interview round is not active.' });
    try { await verifyRuntimeSmtp(); }
    catch (error) { return json(503, { error: classifySmtpError(error).humanMessage }); }

    const { data: slotsData, error: slotsError } = await supabase.from('interview_slots')
      .select('datetime,duration_minutes,label').eq('interview_round_id', roundId).eq('status','available')
      .gt('datetime',new Date().toISOString()).order('datetime',{ ascending:true });
    if (slotsError) throw new Error('Unable to load the interview schedule.');
    const availableSlots = slotsData || [];
    const batchId = crypto.randomUUID();
    const expiresAtIso = expiresAt ? expiresAt.toISOString() : '';
    const expiryLabel = expiresAt
      ? expiresAt.toLocaleString('en-US',{ dateStyle:'long',timeStyle:'short',timeZone:'Asia/Amman' })
      : 'No fixed expiry — book your slot as soon as possible';

    const jobs = rows.map(row => {
      const code = createInvitationCode(12);
      const formattedCode = formatInvitationCode(code);
      const nameParts = row.name.trim().split(/\s+/);
      const firstName = nameParts[0] || 'Candidate';
      const subject = `Phase 2 · Your TEDxAmman Interview Invitation — ${firstName}`;
      const html = buildPhase2Email({
        firstName,lastName:nameParts.slice(1).join(' '),email:row.email,invitationCode:formattedCode,
        invitationUrl:`https://tedxamman.org/interview?code=${formattedCode}`,availableSlots,expiresAtLabel:expiryLabel,hasHero:false,
      });
      const id = crypto.randomUUID();
      return {
        id,tokenId:crypto.randomUUID(),candidateId:crypto.randomUUID(),name:row.name,recipient:row.email,
        tokenHash:hashInvitationCode(code),tokenLast4:code.slice(-4),expiresAt:expiresAtIso,
        payload:encryptEmailPayload({ subject,html,audience:'INTERVIEW_INVITATION' },batchId),
      };
    });
    const fingerprint = crypto.createHash('sha256').update(JSON.stringify({ roundId,expiresAt:expiresAtIso,rows })).digest('hex');
    const { data:queued,error:queueError } = await supabase.rpc('enqueue_interview_invitation_batch',{
      p_id:batchId,p_request_key:requestKey,p_admin:admin.id,p_fingerprint:fingerprint,p_round:roundId,
      p_subject:`TEDxAmman interview invitations · ${round.name}`,p_jobs:jobs,
    });
    if (queueError) throw new Error('Unable to queue the invitation batch. Verify the phase 20 migration and retry with the same file.');
    const result = queued as { batchId:string; count:number; replayed:boolean };
    await supabase.from('audit_logs').insert({
      admin_id:admin.id,action:'INTERVIEW_BULK_INVITE_QUEUED',entity_type:'INVITATION_TOKEN',
      new_value_json:{ roundId,roundName:round.name,total:rows.length,batchId:result.batchId,replayed:result.replayed },
      reason:`Queued ${rows.length} Phase 2 invitations for ${round.name} by ${admin.username}`,
    });
    return json(202,{
      success:true,queued:true,total:rows.length,sent:0,failed:0,queuedCount:rows.length,batchId:result.batchId,replayed:result.replayed,
      results:rows.map(row => ({ ...row,status:'queued' })),
      message:`${rows.length} personalized invitation${rows.length === 1 ? '' : 's'} queued safely. Delivery continues in the background.`,
    });
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError ? error.statusCode : 500;
    const message = error instanceof AdminAuthorizationError ? error.message : (error instanceof Error ? error.message : 'Unable to process bulk invitations.');
    console.error('Bulk invite failed:', error instanceof Error ? error.message : 'unknown error');
    return json(statusCode,{ error:message });
  }
};
