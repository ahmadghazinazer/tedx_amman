import { readServerAsset } from '../shared/server-assets';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { EMAIL_CONFIG, getRawTransporter } from '../shared/email-utils';
import { prepareEmailPresentation } from '../shared/email-presentation';
import { buildSponsorEmail, sponsorConferenceSnapshot, type SponsorEmailComposition } from '../shared/sponsor-outreach-email';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest, type AuthorizedAdmin } from '../shared/admin-security';


const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

type SponsorEmailRequest = {
  sponsorName?: string;
  industry?: string;
  recipientNames?: string;
  recipientEmails?: string[] | string;
  testMode?: boolean;
  testEmail?: string;
  preview?: boolean;
  includeDudin?: boolean;
  manualCcEmail?: string;
  subjectOverride?: string;
  emailTone?: 'formal' | 'warm' | 'concise';
  customOpening?: string;
  partnershipFocus?: string;
  nextStep?: string;
  ctaLabel?: string;
  ctaUrl?: string;
};

const jsonResponse = (
  statusCode: number,
  headers: Record<string, string>,
  payload: unknown
) => ({
  statusCode,
  headers: {
    ...headers,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(payload)
});

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const cleanText = (value: unknown, maxLength = 160): string => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

const cleanSubjectText = (value: string): string =>
  value.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);

const safeHttpsUrl = (value: unknown, fallback = ''): string => {
  const candidate = cleanText(value, 500);
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'https:' ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
};

const isValidEmail = (email: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const normalizeEmailList = (value: unknown): string[] => {
  if (!value) return [];

  const rawList = Array.isArray(value)
    ? value
    : String(value).split(',');

  return rawList
    .map((email) => cleanText(email, 254).toLowerCase())
    .filter(Boolean)
    .filter(isValidEmail)
    .slice(0, 10);
};

const uniqueEmails = (emails: string[]): string[] =>
  Array.from(new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean)));

const resolveEmailAssetPath = (filename: string): Buffer | null => readServerAsset(`netlify/functions/email-assets/${filename}`);

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: 'OK'
    };
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, headers, { error: 'Method not allowed' });
  }

  let adminUser: AuthorizedAdmin;

  try {
    adminUser = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Communications Lead'], { pages: ['/admin/sponsor-outreach'] });
  } catch (err: any) {
    const statusCode = err instanceof AdminAuthorizationError ? err.statusCode : 500;
    return jsonResponse(statusCode, headers, {
      error: statusCode === 500 ? 'Authentication is temporarily unavailable' : 'Unauthorized',
    });
  }

  let body: SponsorEmailRequest;

  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return jsonResponse(400, headers, { error: 'Invalid JSON body' });
  }

  try {
    const sponsorName = cleanText(body.sponsorName, 120);
    const industry = cleanText(body.industry, 80);
    const recipientNames = cleanText(body.recipientNames, 180);
    const requestedTone = cleanText(body.emailTone, 20);
    const emailTone: SponsorEmailComposition['emailTone'] = ['formal', 'warm', 'concise'].includes(requestedTone)
      ? requestedTone as SponsorEmailComposition['emailTone']
      : 'warm';
    const composition: SponsorEmailComposition = {
      emailTone,
      customOpening: cleanText(body.customOpening, 1000),
      partnershipFocus: cleanText(body.partnershipFocus, 1000),
      nextStep: cleanText(body.nextStep, 700),
      ctaLabel: cleanText(body.ctaLabel, 60),
      ctaUrl: safeHttpsUrl(body.ctaUrl),
    };

    const testMode = Boolean(body.testMode);
    const preview = Boolean(body.preview);

    if (!sponsorName) {
      return jsonResponse(400, headers, { error: 'Sponsor name is required' });
    }

    const conferenceYear = 2027;
    const htmlContent = buildSponsorEmail(sponsorName, industry, recipientNames, composition);

    const safeSponsorSubject = cleanSubjectText(sponsorName);

    const requestedSubject = cleanSubjectText(cleanText(body.subjectOverride, 140));
    const baseSubject = requestedSubject || `TEDxAmman ${conferenceYear} Partnership × ${safeSponsorSubject}`;
    const subject = testMode && !preview ? `[TEST] ${baseSubject}` : baseSubject;

    const internalCcList = [
      'sponsorship@tedxamman.org',
      'a.alnazer@tedxamman.org',
      't.sarayji@tedxamman.org',
      'management@tedxamman.org',
      'team-management@tedxamman.org'
    ];

    const internalBccList = [
      'ahmadghazinazer@gmail.com',
      'tareqsarayji@gmail.com',
      'tedxammanarchive@gmail.com'
    ];

    let toList: string[] = [];
    let ccList: string[] = [];
    let bccList: string[] = [];

    if (testMode) {
      toList = normalizeEmailList(body.testEmail);
      if (toList.length === 0 && !preview) {
        return jsonResponse(400, headers, { error: 'A valid test email is required in test mode' });
      }
    } else {
      toList = normalizeEmailList(body.recipientEmails);
      const rawManualCc = cleanText(body.manualCcEmail, 254).toLowerCase();
      if (rawManualCc && !isValidEmail(rawManualCc)) {
        return jsonResponse(400, headers, { error: 'The additional CC email address is invalid' });
      }

      ccList = uniqueEmails([
        ...internalCcList,
        ...(body.includeDudin ? ['dudin@unfpa.org'] : []),
        ...(rawManualCc ? [rawManualCc] : []),
      ]);
      bccList = uniqueEmails(internalBccList);

      if (toList.length === 0 && !preview) {
        return jsonResponse(400, headers, { error: 'At least one valid recipient email is required' });
      }
    }

    const toField = toList.join(', ');
    const ccField = ccList.join(', ');
    const bccField = bccList.join(', ');

    if (preview) {
      return jsonResponse(200, headers, {
        success: true,
        preview: true,
        subject,
        to: toField || '[Preview only: no recipient selected]',
        cc: ccField || undefined,
        bcc: bccField || undefined,
        html: prepareEmailPresentation(htmlContent,subject).html
      });
    }

    const attachments: Array<{
      filename: string;
      content: Buffer;
      cid: string;
    }> = [];

    for (let i = 1; i <= 16; i += 1) {
      const filename = `pic${i}.jpg`;
      const assetPath = resolveEmailAssetPath(filename);

      if (assetPath) {
        attachments.push({
          filename: `TEDxAmman_${i}.jpg`,
          content: assetPath,
          cid: `pic${i}`
        });
      } else {
        console.warn(`Image not found for ${filename}`);
      }
    }

    const transporter = await getRawTransporter();

    const mailOptions: any = {
      from: `"TEDxAmman Partnerships" <${EMAIL_CONFIG.SMTP_USER}>`,
      to: toField,
      subject,
      html: htmlContent,
      attachments
    };

    if (ccField) mailOptions.cc = ccField;
    if (bccField) mailOptions.bcc = bccField;

    const logMetadata = {
      sponsorName,
      industry,
      recipientNames,
      subject,
      testMode,
      includeDudin: !testMode && Boolean(body.includeDudin),
      manualCcEmail: !testMode ? cleanText(body.manualCcEmail, 254).toLowerCase() || null : null,
      cc: ccList,
      recipients: toList,
      composition: {
        emailTone: composition.emailTone,
        hasSubjectOverride: Boolean(requestedSubject),
        hasCustomOpening: Boolean(composition.customOpening),
        hasPartnershipFocus: Boolean(composition.partnershipFocus),
        hasCustomNextStep: Boolean(composition.nextStep),
        ctaLabel: composition.ctaLabel || null,
        ctaUrl: composition.ctaUrl || null,
      },
      conferenceSnapshot: sponsorConferenceSnapshot,
    };

    // Create the immutable trace before SMTP delivery. If logging is unavailable,
    // the email is intentionally not sent so an untracked admin action cannot occur.
    const { data: emailLog, error: emailLogError } = await supabase.from('email_logs').insert({
      sent_to: toList[0],
      email_type: 'SPONSOR_OUTREACH',
      sent_by_admin_id: adminUser.id || adminUser.sub || null,
      delivery_status: testMode ? 'TEST_SENDING' : 'SENDING',
      metadata: logMetadata,
    }).select('id').single();

    if (emailLogError || !emailLog) {
      console.error('Failed to create required sponsorship email log:', emailLogError);
      return jsonResponse(503, headers, { error: 'Email delivery is temporarily unavailable because the audit record could not be created' });
    }

    const requestIp = event.headers['x-nf-client-connection-ip'] || event.headers['x-forwarded-for'] || '';
    const userAgent = event.headers['user-agent'] || '';
    const { error: auditStartError } = await supabase.from('audit_logs').insert({
      admin_id: adminUser.id,
      action: testMode ? 'SPONSOR_OUTREACH_TEST_INITIATED' : 'SPONSOR_OUTREACH_INITIATED',
      entity_type: 'email_log',
      entity_id: emailLog.id,
      new_value_json: {
        sent_to: toList,
        cc: ccList,
        sponsor_name: sponsorName,
        subject,
        test_mode: testMode,
        composition: logMetadata.composition,
        conference_snapshot: sponsorConferenceSnapshot,
      },
      reason: testMode ? 'Administrator initiated a sponsorship test email' : 'Administrator initiated a sponsorship outreach email',
      ip_address: requestIp.slice(0, 45),
      user_agent: userAgent.slice(0, 1000),
    });

    if (auditStartError) {
      await supabase.from('email_logs').update({ delivery_status: 'AUDIT_FAILED' }).eq('id', emailLog.id);
      console.error('Failed to create required sponsorship audit entry:', auditStartError);
      return jsonResponse(503, headers, { error: 'Email delivery was stopped because the required audit entry could not be created' });
    }

    try {
      const delivery = await transporter.sendMail(mailOptions);
      if (delivery.rejected?.length) throw new Error('SMTP rejected one or more recipients. Check provider delivery records before resending.');
    } catch (sendError: any) {
      await Promise.all([
        supabase.from('email_logs').update({
          delivery_status: testMode ? 'TEST_FAILED' : 'FAILED',
          metadata: { ...logMetadata, failure: cleanText(sendError?.message, 300) },
        }).eq('id', emailLog.id),
        supabase.from('audit_logs').insert({
          admin_id: adminUser.id,
          action: testMode ? 'SPONSOR_OUTREACH_TEST_FAILED' : 'SPONSOR_OUTREACH_FAILED',
          entity_type: 'email_log',
          entity_id: emailLog.id,
          reason: cleanText(sendError?.message, 500) || 'SMTP delivery failed',
          ip_address: requestIp.slice(0, 45),
          user_agent: userAgent.slice(0, 1000),
        }),
      ]);
      throw sendError;
    }

    await Promise.all([
      supabase.from('email_logs').update({ delivery_status: testMode ? 'TEST_SENT' : 'SENT' }).eq('id', emailLog.id),
      supabase.from('audit_logs').insert({
        admin_id: adminUser.id,
        action: testMode ? 'SPONSOR_OUTREACH_TEST_SENT' : 'SPONSOR_OUTREACH_SENT',
        entity_type: 'email_log',
        entity_id: emailLog.id,
        new_value_json: { sent_to: toList, cc: ccList, sponsor_name: sponsorName, test_mode: testMode },
        reason: testMode ? 'Sponsorship test email delivered by SMTP' : 'Sponsorship outreach email delivered by SMTP',
        ip_address: requestIp.slice(0, 45),
        user_agent: userAgent.slice(0, 1000),
      }),
    ]);
    return jsonResponse(200, headers, {
      success: true,
      message: testMode
        ? `Test email sent to ${toField}`
        : `Email sent to ${toField}`,
      to: toField,
      cc: ccField || undefined
    });
  } catch (err: any) {
    console.error('Sponsor outreach error:', err);

    return jsonResponse(500, headers, {
      error: err?.message || 'Failed to send sponsor outreach email'
    });
  }
};
