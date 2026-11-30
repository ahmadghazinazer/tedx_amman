import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { sendSecureEmail, type SendEmailResult, type SendEmailOptions } from './email-utils';
import { newsletterUnsubscribeUrl } from './newsletter-preferences';
import { escapeHtml, publicEmail } from './public-request';

export interface EmailJobPayload { subject: string; html: string; audience: string; cc?: string[]; bcc?: string[]; deliveryMode?: 'group' | 'individual' }
export interface EncryptedEmailPayload { version: 1; ciphertext: string; iv: string; tag: string }
export interface EmailDeliveryJob { id: string; batch_id: string; recipient: string; lease_token: string; attempts: number; payload?: EncryptedEmailPayload | null; context?: Record<string, unknown> }
export interface PersonalizedEmailItem {
  recipient: string;
  payload: EmailJobPayload;
  context?: Record<string, unknown>;
}

function encryptionKey() {
  const raw = process.env.EMAIL_JOB_ENCRYPTION_KEY || '';
  const key = Buffer.from(raw, /^[a-f0-9]{64}$/i.test(raw) ? 'hex' : 'base64');
  if (key.length !== 32) throw new Error('EMAIL_JOB_ENCRYPTION_KEY must contain 32 random bytes in hex or base64.');
  return key;
}
export function encryptEmailPayload(payload: EmailJobPayload, batchId: string): EncryptedEmailPayload {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  cipher.setAAD(Buffer.from(`tedx-email-v1:${batchId}`));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(payload),'utf8'),cipher.final()]);
  return { version: 1, ciphertext: ciphertext.toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64') };
}
export function decryptEmailPayload(payload: EncryptedEmailPayload, batchId: string): EmailJobPayload {
  if (payload.version !== 1) throw new Error('Unsupported email payload version');
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(payload.iv,'base64'));
  decipher.setAAD(Buffer.from(`tedx-email-v1:${batchId}`));
  decipher.setAuthTag(Buffer.from(payload.tag,'base64'));
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(payload.ciphertext,'base64')),decipher.final()]).toString('utf8'));
}
export async function enqueueBroadcast(db: SupabaseClient, input: { requestKey: string; adminId: string; recipients: string[]; payload: EmailJobPayload; emailType?: string }) {
  const id = crypto.randomUUID();
  // Recipient snapshot changes must not cause a retried request to send again.
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify(input.payload)).digest('hex');
  const { data, error } = await db.rpc('enqueue_email_batch', {
    p_id: id, p_request_key: input.requestKey, p_admin: input.adminId, p_fingerprint: fingerprint,
    p_subject: input.payload.subject, p_type: input.emailType || 'BROADCAST', p_payload: encryptEmailPayload(input.payload,id), p_recipients: input.recipients,
  });
  if (error) throw new Error('Unable to queue this broadcast. Verify the email-jobs migration and request key.');
  return data as { batchId: string; count: number; replayed: boolean };
}

/** Queues recipient-specific content in one atomic batch. Used for invitations and decisions. */
export async function enqueuePersonalizedEmails(db: SupabaseClient, input: {
  requestKey: string;
  adminId: string;
  emailType: string;
  subject: string;
  items: PersonalizedEmailItem[];
}) {
  const batchId = crypto.randomUUID();
  const jobs = input.items.map(item => {
    const id = crypto.randomUUID();
    return {
      id,
      recipient: item.recipient.trim().toLowerCase(),
      payload: encryptEmailPayload(item.payload, batchId),
      context: item.context || {},
    };
  });
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify(jobs.map(job => ({
    recipient: job.recipient,
    payload: input.items.find(item => item.recipient.trim().toLowerCase() === job.recipient)?.payload,
    context: job.context,
  })))).digest('hex');
  const { data, error } = await db.rpc('enqueue_personalized_email_batch', {
    p_id: batchId,
    p_request_key: input.requestKey,
    p_admin: input.adminId,
    p_fingerprint: fingerprint,
    p_subject: input.subject,
    p_type: input.emailType,
    p_jobs: jobs,
  });
  if (error) throw new Error('Unable to queue personalized email delivery. Verify the phase 20 migration.');
  return data as { batchId: string; count: number; replayed: boolean };
}

export function deliveryOutcome(result: SendEmailResult): 'SENT' | 'QUEUED' | 'FAILED' | 'REVIEW' {
  if (result.success) return 'SENT';
  if (result.uncertain) return 'REVIEW';
  return result.retryable ? 'QUEUED' : 'FAILED';
}

export async function processEmailJob(db: SupabaseClient, job: EmailDeliveryJob, send = sendSecureEmail) {
  let state: 'SENT' | 'QUEUED' | 'FAILED' | 'REVIEW' | 'SKIPPED' = 'FAILED';
  let errorMessage: string | undefined;
  let startedSmtp = false;
  try {
    const { data: batch, error } = await db.from('email_delivery_batches').select('payload,requested_by,email_type').eq('id',job.batch_id).single();
    if (error || !batch) throw new Error('Queued email batch is unavailable.');
    let payload: EmailJobPayload;
    let attachments: SendEmailOptions['attachments'];
    if (batch.email_type === 'BAE_PAID_TICKET') {
      const { paidTicketEmail } = await import('./paid-ticket-email');
      const message = await paidTicketEmail(db, job);
      if (message) {
        ({ payload, attachments } = message);
      } else {
        state = 'SKIPPED';
        payload = { subject: 'Your TEDxAmman ticket', audience: 'ATTENDEE', html: '' };
      }
    } else {
      if (!batch.payload && !job.payload) throw new Error('Queued email content is unavailable.');
      payload = decryptEmailPayload((job.payload || batch.payload) as EncryptedEmailPayload, job.batch_id);
    }
    const context = job.context && typeof job.context === 'object' ? job.context : {};
    if(batch.email_type==='CURATION_OUTREACH'){
      if(context.kind!=='CURATION_OUTREACH'||!context.requestId)throw new Error('Curation outreach context missing.');
      const eligible=await db.rpc('curation_outreach_eligible',{p_job:job.id});if(eligible.error)throw new Error('Unable to verify reviewed Curation outreach.');if(eligible.data!==true)state='SKIPPED';
    }
    if(['CURATION_ACCOUNT_INVITE','CURATION_NOTIFICATION'].includes(batch.email_type)){
      if(context.kind!==batch.email_type)throw new Error('Curation email context missing.');
      const eligible=await db.rpc('curation_email_eligible',{p_job:job.id});if(eligible.error)throw new Error('Unable to verify current Curation email eligibility.');if(eligible.data!==true)state='SKIPPED';
    }
    if(batch.email_type==='PARTNERSHIP_EMAIL'){
      if(context.kind!=='PARTNERSHIP_EMAIL'||!context.requestId)throw new Error('Partnership email context missing.');
      const eligible=await db.rpc('partner_email_eligible',{p_job:job.id});if(eligible.error)throw new Error('Unable to verify partner email eligibility.');if(eligible.data!==true)state='SKIPPED';
    }
    if(batch.email_type==='SPONSORSHIP_ACCOUNT_INVITE'){
      if(context.kind!=='SPONSORSHIP_ACCOUNT_INVITE'||!context.invitationId)throw new Error('Account invitation context missing.');
      const eligible=await db.rpc('sponsor_invite_eligible',{p_id:context.invitationId});if(eligible.error)throw new Error('Unable to verify invitation eligibility.');if(eligible.data!==true)state='SKIPPED';
    }
    if(batch.email_type==='SPONSORSHIP_MEETING_INVITATION'){
      if(context.kind!=='SPONSORSHIP_MEETING_INVITATION'||!context.operationId)throw new Error('Meeting invitation context missing.');
      const eligible=await db.rpc('sponsor_calendar_invitation_eligible',{p_id:context.operationId,p_recipient:job.recipient});if(eligible.error)throw new Error('Unable to verify meeting invitation.');if(eligible.data!==true)state='SKIPPED';
    }
    if(batch.email_type==='SPONSORSHIP_NOTIFICATION'){
      if(context.kind!=='SPONSORSHIP_NOTIFICATION'||!context.notificationId)throw new Error('Sponsorship notification context missing.');
      const eligible=await db.rpc('sponsor_notification_eligible',{p_id:context.notificationId});if(eligible.error)throw new Error('Unable to verify sponsorship notification.');if(eligible.data!==true)state='SKIPPED';
    }
    if (batch.email_type === 'SPONSOR_CALL_CONFIRMATION') {
      if (context.kind !== 'SPONSOR_CALL' || !context.requestId) throw new Error('Call-request eligibility context is missing.');
      const { data: request, error: requestError } = await db.from('sponsor_call_requests').select('email,confirmation_job_id').eq('id',String(context.requestId)).maybeSingle();
      if (requestError) throw new Error('Unable to verify the call request.');
      if (!request || request.confirmation_job_id !== job.id || request.email !== job.recipient) state = 'SKIPPED';
    }

    if (batch.email_type === 'INTERVIEW_SCHEDULING_REMINDER' && context.kind !== 'INTERVIEW_REMINDER') {
      throw new Error('Reminder eligibility context is missing.');
    }
    if (['TEAM_ONBOARDING','ORGANIZER_ONBOARDING_REMINDER'].includes(batch.email_type)
      && !['ORGANIZER_ONBOARDING','ORGANIZER_REMINDER','INTERVIEW_DECISION'].includes(String(context.kind))) {
      throw new Error('Onboarding eligibility context is missing.');
    }
    if (['TEAM_ANNOUNCEMENT','TEAM_REQUIREMENT_REMINDER'].includes(batch.email_type)) {
      if(context.kind!=='TEAM_COMMUNICATION')throw new Error('Team eligibility context is missing.');
      const {data:eligible,error:eligibilityError}=await db.rpc('team_communication_eligible',{p_job:job.id});
      if(eligibilityError)throw new Error('Unable to verify current team requirements.');
      if(eligible!==true)state='SKIPPED';
    }
    if (context.kind === 'ORGANIZER_ONBOARDING' || context.kind === 'ORGANIZER_REMINDER') {
      if(context.ruleId) {
        const {data:rule,error:ruleError}=await db.from('team_reminder_rules').select('enabled').eq('id',String(context.ruleId)).maybeSingle();
        if(ruleError)throw new Error('Unable to verify reminder automation.');
        if(!rule?.enabled)state='SKIPPED';
      }
      const [candidateResult,tokenResult,flowResult,registrationResult] = await Promise.all([
        db.from('interview_candidates').select('email,decision_status').eq('id',String(context.candidateId || '')).maybeSingle(),
        db.from('invitation_tokens').select('id,token_type,status,use_count,max_uses,expires_at,invitee_email').eq('id',String(context.tokenId || '')).maybeSingle(),
        db.from('team_onboarding').select('token_id,invitation_job_id,reminder_job_id').eq('candidate_id',String(context.candidateId || '')).maybeSingle(),
        db.from('organizer_registrations').select('id').eq('email',job.recipient.trim().toLowerCase()).limit(1),
      ]);
      if ([candidateResult,tokenResult,flowResult,registrationResult].some(r=>r.error)) throw new Error('Unable to verify organizer onboarding eligibility.');
      const candidate=candidateResult.data,token=tokenResult.data,flow=flowResult.data;
      const linkedJob=context.kind === 'ORGANIZER_REMINDER' ? flow?.reminder_job_id : flow?.invitation_job_id;
      if (!candidate || !token || !flow || candidate.decision_status!=='approved'
        || candidate.email?.trim().toLowerCase()!==job.recipient.trim().toLowerCase()
        || token.invitee_email?.trim().toLowerCase()!==job.recipient.trim().toLowerCase()
        || flow.token_id!==token.id || linkedJob!==job.id || token.token_type!=='organizer' || token.status!=='active'
        || token.use_count>=token.max_uses || (token.expires_at && !(Date.parse(token.expires_at)>Date.now()))
        || registrationResult.data?.length) state='SKIPPED';
    } else if (context.kind === 'INTERVIEW_REMINDER') {
      // Recheck eligibility on every attempt, including an admin retry. Never
      // generate a new code: delivery uses the original encrypted message.
      const emailPattern = job.recipient.trim().replace(/[\\%_]/g, '\\$&');
      const [candidateResult,tokenResult,bookingResult,useResult] = await Promise.all([
        db.from('interview_candidates').select('email,decision_status,invitation_job_id,invitation_token_id').eq('id',String(context.candidateId || '')).maybeSingle(),
        db.from('invitation_tokens').select('id,token_type,status,use_count,last_used_at,expires_at').eq('id',String(context.tokenId || '')).maybeSingle(),
        db.from('interview_slots').select('id').ilike('booked_by_email',emailPattern).limit(1),
        db.from('invitation_token_uses').select('id').eq('token_id',String(context.tokenId || '')).eq('completion_status','COMPLETED').limit(1),
      ]);
      if ([candidateResult,tokenResult,bookingResult,useResult].some(result => result.error)) throw new Error('Unable to verify reminder eligibility.');
      const candidate = candidateResult.data;
      const token = tokenResult.data;
      if (!candidate || !token || candidate.email?.trim().toLowerCase() !== job.recipient.trim().toLowerCase()
        || candidate.decision_status !== 'pending' || candidate.invitation_job_id !== context.originalJobId
        || candidate.invitation_token_id !== token.id || token.token_type !== 'interview' || token.status !== 'active'
        || token.use_count !== 0 || token.last_used_at || (token.expires_at && !(Date.parse(token.expires_at) > Date.now()))
        || bookingResult.data?.length || useResult.data?.length) state = 'SKIPPED';
    } else if (context.kind === 'INTERVIEW_DECISION') {
      const { data: candidate, error: candidateError } = await db.from('interview_candidates')
        .select('decision_status,notification_job_id').eq('id',String(context.candidateId || '')).maybeSingle();
      if (candidateError) throw new Error('Unable to verify the current interview decision.');
      if (!candidate || candidate.notification_job_id !== job.id || candidate.decision_status !== context.decisionStatus) state = 'SKIPPED';
    } else if (context.kind === 'INTERVIEW_INVITATION') {
      const { data: candidate, error: candidateError } = await db.from('interview_candidates')
        .select('invitation_job_id').eq('id',String(context.candidateId || '')).maybeSingle();
      if (candidateError) throw new Error('Unable to verify the current interview invitation.');
      if (!candidate || candidate.invitation_job_id !== job.id) state = 'SKIPPED';
    } else if (context.kind === 'ORGANIZER_CORRECTION') {
      const { data: registration, error: registrationError } = await db.from('organizer_registrations')
        .select('review_status,correction_token_id,correction_notification_job_id')
        .eq('id',String(context.registrationId || '')).maybeSingle();
      if (registrationError) throw new Error('Unable to verify the organizer correction request.');
      if (!registration
        || registration.review_status !== 'needs_update'
        || registration.correction_token_id !== context.tokenId
        || registration.correction_notification_job_id !== job.id) state = 'SKIPPED';
    }
    let headers: Record<string,string> | undefined;
    if (payload.audience === 'NEWSLETTER') {
      const { data: active, error: lookupError } = await db.from('newsletter_subscribers').select('id').eq('email',job.recipient).or('status.eq.active,status.eq.subscribed').limit(1);
      if (lookupError) throw new Error('Unable to verify current subscription.');
      if (!active?.length) state = 'SKIPPED';
      else {
        const url = newsletterUnsubscribeUrl(active[0].id);
        headers = {'List-Unsubscribe':`<${url}>`,'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'};
        const preferences = `<p style="text-align:center;background:#f2f2f2;color:#555;font:12px/20px Arial;padding:16px;margin:0;">You are receiving this newsletter because you subscribed to TEDxAmman updates. <a href="${escapeHtml(url)}" style="color:#b92016;">Unsubscribe</a></p>`;
        payload.html = payload.html.replace('</body>',preferences+'</body>');
      }
    } else if (payload.audience === 'ORGANIZERS_VERIFIED') {
      const { data: verified, error: lookupError } = await db.from('organizer_registrations')
        .select('id,email').eq('review_status','verified');
      if (lookupError) throw new Error('Unable to verify current organizer status.');
      if (payload.deliveryMode === 'group') {
        const visibleRecipients = new Set([job.recipient, ...(payload.cc || [])].map(address => address.trim().toLowerCase()));
        const privateRecipients = new Set<string>();
        for (const row of verified || []) {
          try {
            const email = publicEmail(row.email);
            if (!visibleRecipients.has(email)) privateRecipients.add(email);
          } catch { /* Ignore malformed historical rows instead of passing them to SMTP. */ }
        }
        payload.bcc = [...privateRecipients];
        if (!payload.bcc.length) state = 'SKIPPED';
      } else if (!(verified || []).some(row => {
        try { return publicEmail(row.email) === job.recipient; } catch { return false; }
      })) state = 'SKIPPED';
    }
    if(state!=='SKIPPED'&&batch.email_type==='PARTNERSHIP_EMAIL'){
      const {partnerDeliveryAttachment}=await import('./partnership-email');
      const attachment=await partnerDeliveryAttachment(db,job);
      if(attachment)attachments=[attachment];else state='SKIPPED';
    }
    if(state!=='SKIPPED'&&batch.email_type==='CURATION_OUTREACH'){
      const{curationOutreachAttachments}=await import('./curation-outreach');
      attachments=await curationOutreachAttachments(db,job);
    }
    if (state !== 'SKIPPED') {
      startedSmtp = true;
      const result = await send({ to: job.recipient, cc: payload.cc, bcc: payload.bcc, subject: payload.subject, html: payload.html, emailType: batch.email_type,
        adminId: batch.requested_by, headers, attachments, ...(batch.email_type==='CURATION_OUTREACH'?{from:'"TEDxAmman Curation" <communication@tedxamman.org>',replyTo:'communication@tedxamman.org'}:batch.email_type==='PARTNERSHIP_EMAIL'?{from:'"TEDxAmman Partnerships" <communication@tedxamman.org>',replyTo:'communication@tedxamman.org'}:{}), skipBcc:['BAE_PAID_TICKET','SPONSORSHIP_ACCOUNT_INVITE','SPONSORSHIP_MEETING_INVITATION','CURATION_ACCOUNT_INVITE','CURATION_NOTIFICATION','CURATION_OUTREACH'].includes(batch.email_type), retries: 1, smtpTimeoutMs: batch.email_type==='PARTNERSHIP_EMAIL'?30000:batch.email_type==='CURATION_OUTREACH'?15000:4000, messageId: `<${job.id}@tedxamman.org>` });
      state = deliveryOutcome(result);
      errorMessage = result.error;
    }
  } catch {
    state = startedSmtp ? 'REVIEW' : 'FAILED';
    errorMessage = startedSmtp ? 'Delivery outcome could not be recorded safely. Check SMTP before resending.' : 'Email preparation failed. Check configuration and job payload.';
  }
  const { data: completed, error } = await db.rpc('finish_email_job', { p_id: job.id,p_lease: job.lease_token,p_status: state,p_error: errorMessage || null });
  if (error || !completed) throw new Error('Email delivery lease could not be finalized; reconciliation is required.');
  const context = job.context && typeof job.context === 'object' ? job.context : {};
  if (['INTERVIEW_DECISION','ORGANIZER_ONBOARDING'].includes(String(context.kind)) && context.candidateId) {
    await db.from('interview_candidates').update({
      notification_status: state.toLowerCase(),
      notification_sent_at: state === 'SENT' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq('id',String(context.candidateId)).eq('notification_job_id',job.id);
  } else if (context.kind === 'INTERVIEW_INVITATION' && context.candidateId) {
    await db.from('interview_candidates').update({
      invitation_delivery_status: state.toLowerCase(),
      updated_at: new Date().toISOString(),
    }).eq('id',String(context.candidateId)).eq('invitation_job_id',job.id);
    if (context.tokenId) {
      const { data: token } = await db.from('invitation_tokens').select('metadata').eq('id',String(context.tokenId)).maybeSingle();
      const metadata = token?.metadata && typeof token.metadata === 'object' ? token.metadata : {};
      await db.from('invitation_tokens').update({
        metadata:{ ...metadata,recipient_delivery_status:state,recipient_delivery_at:state === 'SENT' ? new Date().toISOString() : null },
        updated_at:new Date().toISOString(),
      }).eq('id',String(context.tokenId));
    }
  } else if (context.kind === 'ORGANIZER_CORRECTION' && context.registrationId) {
    await db.from('organizer_registrations').update({
      correction_notification_status: state.toLowerCase(),
      correction_notification_sent_at: state === 'SENT' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq('id',String(context.registrationId)).eq('correction_notification_job_id',job.id);
  }
  return state;
}
