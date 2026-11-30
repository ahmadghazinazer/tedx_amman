import { load } from 'cheerio';
import { verifyRuntimeSmtp } from '../shared/smtp-runtime';
import { classifySmtpError } from '../shared/email-utils';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { sendSecureEmail } from '../shared/email-utils';
import { enqueueBroadcast } from '../shared/email-jobs';
import { renderAnnouncementEmail, TEAM_MEMBER_CC } from '../shared/email-presentation';
import { AdminAuthorizationError, verifyAdminRequest, getCorsHeaders } from '../shared/admin-security';
import { publicEmail, PublicRequestError } from '../shared/public-request';

const supabase = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',process.env.SUPABASE_SERVICE_ROLE_KEY || '');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORGANIZER_GROUP_TO = 'management@tedxamman.org';

type OrganizerRecipient = { name: string; email: string };

async function verifiedOrganizerRecipients(): Promise<OrganizerRecipient[]> {
  const { data, error } = await supabase.from('organizer_registrations')
    .select('first_name,last_name,email').eq('review_status','verified').order('first_name');
  if (error) throw new Error('Unable to read verified organizers');
  const unique = new Map<string, OrganizerRecipient>();
  for (const row of data || []) {
    try {
      const email = publicEmail(row.email);
      if (!unique.has(email)) unique.set(email, { name: `${row.first_name || ''} ${row.last_name || ''}`.trim() || email, email });
    } catch { /* Ignore malformed historical rows. */ }
  }
  return [...unique.values()];
}

/** Pagination avoids Supabase's default 1,000-row response truncation. */
export async function broadcastRecipients(audience: string): Promise<string[]> {
  const recipients = new Set<string>();
  for (let offset = 0; offset <= 10_000; offset += 1000) {
    let query = audience === 'ORGANIZERS_VERIFIED'
      ? supabase.from('organizer_registrations').select('id,email').eq('review_status','verified')
      : audience === 'NEWSLETTER'
      ? supabase.from('newsletter_subscribers').select('id,email').or('status.eq.subscribed,status.eq.active')
      : supabase.from('tickets').select('id,email').eq('status','VALID');
    if (!['NEWSLETTER','ALL','ORGANIZERS_VERIFIED'].includes(audience)) {
      const [kind,value] = audience.split(':');
      if (!value || !/^[a-zA-Z0-9_ -]{1,60}$/.test(value)) throw new PublicRequestError('Invalid audience.');
      if (kind === 'tier') query = query.eq('ticket_type',value);
      else if (kind === 'payment') {
        if (value === 'WAIVED') query = query.or('payment_status.eq.WAIVED,issue_type.in.(gifted,complimentary,speaker_guest,staff_team,sponsor_allocation)');
        else if (value === 'UNPAID') query = query.not('payment_status','in','(PAID,WAIVED)');
        else query = query.eq('payment_status',value);
      } else if (kind === 'scan') query = value === 'NOT_SCANNED' ? query.neq('scan_status','SCANNED') : query.eq('scan_status',value);
      else if (kind === 'issue') query = query.eq('issue_type',value);
      else throw new PublicRequestError('Invalid audience.');
    }
    const { data,error } = await query.order('id').range(offset,offset+999);
    if (error) throw new Error('Unable to read broadcast recipients');
    for (const row of data || []) {
      try { recipients.add(publicEmail(row.email)); } catch { /* Skip malformed historical addresses. */ }
    }
    if (recipients.size > 5000) throw new PublicRequestError('Split this audience into batches of at most 5,000 recipients.');
    if (!data || data.length < 1000) return [...recipients];
  }
  throw new PublicRequestError('This audience is too large. Select a smaller audience.');
}

export const handler: Handler = async event => {
  const headers = { ...getCorsHeaders(event,'GET, POST, OPTIONS'), 'Cache-Control':'no-store' };
  const json = (statusCode: number, body: unknown) => ({ statusCode,headers,body: JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return json(200,{ ok: true });
  if (!['GET','POST'].includes(event.httpMethod)) return json(405,{ error: 'Method not allowed' });
  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization,supabase,['Super Admin','Communications Lead'], { pages: ['/admin/broadcast'] });
    if (event.httpMethod === 'GET') {
      const audience = event.queryStringParameters?.audience || 'ALL';
      if (audience === 'ORGANIZERS_VERIFIED' && event.queryStringParameters?.list === 'true') {
        const organizers = await verifiedOrganizerRecipients();
        return json(200,{ count:organizers.length,organizers });
      }
      return json(200,{ count: (await broadcastRecipients(audience)).length });
    }
    const raw = event.isBase64Encoded ? Buffer.from(event.body || '','base64').toString('utf8') : event.body || '{}';
    if (Buffer.byteLength(raw) > 100_000) throw new PublicRequestError('Message is too large.',413);
    let body: Record<string,unknown>;
    try { body = JSON.parse(raw); } catch { throw new PublicRequestError('Invalid request.'); }
    if (!body || typeof body !== 'object' || typeof body.subject !== 'string' || (typeof body.message !== 'string' && typeof body.messageHtml !== 'string')) throw new PublicRequestError('Subject and message are required.');
    const subject = body.subject.trim();
    if (!subject || subject.length > 180 || /[\r\n\0]/.test(subject)) throw new PublicRequestError('Use a subject between 1 and 180 characters without line breaks.');
    const message = typeof body.message === 'string' ? body.message.trim()
      : load(String(body.messageHtml).replace(/<br\s*\/?>/gi, '\n')).text().trim();
    if (!message || message.length > 20_000) throw new PublicRequestError('Use a message between 1 and 20,000 characters.');
    const organizerAudience = body.audience === 'ORGANIZERS_VERIFIED';
    const deliveryMode = organizerAudience && body.deliveryMode === 'individual' ? 'individual' : 'group';
    let organizerRecipients: OrganizerRecipient[] = [];
    let selectedOrganizer: OrganizerRecipient | undefined;
    if (organizerAudience) {
      organizerRecipients = await verifiedOrganizerRecipients();
      if (deliveryMode === 'individual') {
        const selectedEmail = publicEmail(body.recipientEmail);
        selectedOrganizer = organizerRecipients.find(person => person.email === selectedEmail);
        if (!selectedOrganizer) throw new PublicRequestError('Select a currently verified organizer.');
      }
    }
    const greeting = organizerAudience
      ? deliveryMode === 'individual' ? `Dear ${selectedOrganizer!.name},` : 'Dear TEDxAmman 2027 Organizing Team,'
      : undefined;
    const html = renderAnnouncementEmail(subject, message, { organizerAudience, greeting });
    if (body.preview === true) return json(200,{ html });
    if (body.testMode === true) {
      const to = publicEmail(body.testEmail);
      const result = await sendSecureEmail({ to,subject,html,emailType:organizerAudience ? 'ORGANIZER_BROADCAST_TEST' : 'BROADCAST_TEST',adminId:admin.id,retries:1 });
      if (!result.success) return json(502,{ error: result.error || 'The test email was not accepted.' });
      return json(200,{ success:true,count:1,testMode:true });
    }
    if (process.env.EMAIL_JOBS_ENABLED !== 'true') return json(503,{ error: 'Broadcast delivery is not enabled. Configure the email queue before sending.' });
    if (typeof body.requestKey !== 'string' || !uuid.test(body.requestKey)) throw new PublicRequestError('A valid broadcast request key is required.');
    if (typeof body.audience !== 'string') throw new PublicRequestError('Select a broadcast audience.');
    const recipients = organizerAudience
      ? deliveryMode === 'individual' ? [selectedOrganizer!.email] : [ORGANIZER_GROUP_TO]
      : await broadcastRecipients(body.audience);
    if (!recipients.length) return json(404,{ error: 'No recipients match this audience.' });
    if (organizerAudience && !organizerRecipients.length) return json(404,{ error: 'No verified organizers are available.' });
    const matchingCount = organizerAudience && deliveryMode === 'group' ? organizerRecipients.length : recipients.length;
    if (body.expectedRecipientCount !== undefined && body.expectedRecipientCount !== matchingCount) {
      return json(409, {code:'AUDIENCE_CHANGED', error:'The recipient count changed. Review the updated audience before sending.'});
    }
    // Reject an unusable SMTP configuration before queuing an entire audience.
    try { await verifyRuntimeSmtp(); }
    catch (error) { return json(503, { error: classifySmtpError(error).humanMessage }); }
    const organizerCc = organizerAudience
      ? TEAM_MEMBER_CC.filter(address => deliveryMode === 'individual' || address !== ORGANIZER_GROUP_TO)
      : undefined;
    const batch = await enqueueBroadcast(supabase,{
      requestKey:body.requestKey,
      adminId:admin.id,
      recipients,
      emailType:organizerAudience ? 'ORGANIZER_BROADCAST' : 'BROADCAST',
      payload:{
        subject,html,audience:body.audience,
        cc:organizerCc ? [...organizerCc] : undefined,
        bcc:organizerAudience && deliveryMode === 'group' ? organizerRecipients.map(person => person.email) : undefined,
        deliveryMode,
      },
    });
    return json(202,{ success:true,queued:true,...batch,count:organizerAudience && deliveryMode === 'group' ? organizerRecipients.length : batch.count,deliveryMode });
  } catch (error) {
    if (error instanceof AdminAuthorizationError || error instanceof PublicRequestError) return json(error.statusCode,{ error:error.message });
    console.error('Broadcast request failed:', error instanceof Error ? error.message : 'Unknown error');
    return json(503,{ error:'The broadcast could not be prepared. Retry the same draft or check the delivery queue.' });
  }
};
