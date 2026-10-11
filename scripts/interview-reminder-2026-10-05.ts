/** One authorized reminder campaign. No invitation creation or token mutation. */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createClient } from '@supabase/supabase-js';

process.loadEnvFile(process.env.TEDX_REMINDER_ENV || '.env');
const { encryptEmailPayload, processEmailJob } = await import('../netlify/shared/email-jobs');
const { createSecureTransporter } = await import('../netlify/shared/smtp-runtime');
const { sendSecureEmail } = await import('../netlify/shared/email-utils');
const runFile = promisify(execFile);
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const originalBatch = 'cfc37a58-c437-4d8f-b1f0-f3d4af7ff921';
// Fixed campaign IDs make a repeat invocation resume rather than duplicate mail.
const campaign = '51b23791-40e0-4ba5-858a-4f22ea8d7f47';
const requestKey = '4904843e-913c-443e-ab31-1a4393ae4bdb';
const subject = 'TEDxAmman interview reminder — scheduling is now working';
const quote = (v: string) => "'" + v.replaceAll("'", "''") + "'";
const esc = (v: string) => v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const outDir = path.resolve('docs/operations');
await fs.mkdir(outDir, { recursive: true });

async function sql(query: string): Promise<any[]> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tedx-reminder-'));
  const file = path.join(dir, 'call.json');
  try {
    await fs.writeFile(file, JSON.stringify({tool:'execute_sql', arguments:{query}}), {mode:0o600});
    const result = await runFile('python3', ['/tmp/tedx-mcp-call.py', file], {timeout:65000,maxBuffer:4_000_000});
    const envelope = JSON.parse(result.stdout);
    if (envelope.error || envelope.result?.isError) throw new Error('Database operation did not complete.');
    const body = JSON.parse(envelope.result.content.find((c: any) => c.type === 'text').text);
    const text = body.result;
    const start = text.indexOf('>\n') + 2;
    const end = text.indexOf('\n</untrusted-data-', start);
    if (start < 2 || end < start) throw new Error('Unexpected database response.');
    return JSON.parse(text.slice(start,end));
  } finally { await fs.rm(dir, {recursive:true,force:true}); }
}

async function rows(table: string, select: string) {
  const {data,error} = await db.from(table).select(select);
  if (error) throw new Error('Unable to read ' + table);
  return data as any[];
}

const eligibility = (c: any, t: any, bookings: any[], uses: any[]) => {
  if (!c || !t || c.invitation_token_id !== t.id || c.decision_status !== 'pending') return false;
  if (t.token_type !== 'interview' || t.status !== 'active' || t.use_count !== 0 || t.last_used_at || (t.expires_at && Date.parse(t.expires_at) <= Date.now())) return false;
  if (bookings.some(s => String(s.booked_by_email || '').trim().toLowerCase() === c.email.trim().toLowerCase())) return false;
  return !uses.some(u => u.token_id === t.id && u.completion_status === 'COMPLETED');
};

function message(name: string, code: string) {
  const first = esc(name.trim().split(/\s+/)[0] || 'Candidate');
  const url = 'https://tedxamman.org/interview?code=' + encodeURIComponent(code);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#080808;font-family:Arial,Helvetica,sans-serif;color:#dedede"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#141414;border:1px solid #303030"><tr><td style="border-top:5px solid #e62b1e;padding:32px"><div style="font-size:30px;font-weight:bold;letter-spacing:-1px"><span style="color:#e62b1e">TEDx</span><span style="color:#fff">Amman</span></div><p style="color:#aaa;font-size:12px;letter-spacing:1px">2027 TEAM INTERVIEWS</p><h1 style="color:#fff;font-size:28px;line-height:1.2">Your interview is the next step.</h1><p style="font-size:15px;line-height:1.8">Dear ${first},</p><p style="font-size:15px;line-height:1.8">A quick reminder to schedule your private, 10-minute interview with the TEDxAmman Management Team. The issue affecting the <strong>Schedule My Interview</strong> button has now been resolved, and the scheduling page is working again.</p><p style="font-size:15px;line-height:1.8">If you are available, we encourage you to choose an appointment <strong style="color:#fff">today, Monday, October 5</strong>, while slots remain. Today's interview windows are <strong>7:00–8:00 PM</strong> and <strong>9:00–9:30 PM</strong>, Amman time (UTC+3). Times are first-come, first-served; the scheduling page shows the latest availability.</p><p style="font-size:15px;line-height:1.8">Interviewing today can help us complete the review sooner and begin onboarding promptly <strong>if your application is approved</strong>. If today does not suit you, please choose another available day.</p><div style="padding:20px;background:#080808;border:1px solid #343434;margin:24px 0"><p style="margin:0 0 10px;color:#aaa;font-size:12px">YOUR ORIGINAL PERSONAL ACCESS CODE</p><div style="color:#e62b1e;font-family:Courier New,monospace;font-size:25px;font-weight:bold;letter-spacing:2px">${esc(code)}</div><p style="color:#aaa;font-size:12px;margin:12px 0 0">This is the exact same code from your previous invitation. Please keep it private.</p></div><p style="text-align:center;margin:28px 0"><a href="${esc(url)}" style="display:inline-block;background:#e62b1e;color:#fff;padding:16px 26px;border-radius:8px;font-weight:bold;text-decoration:none">Schedule My Interview →</a></p><p style="font-size:13px;line-height:1.8">The link opens your invitation with the original code. If prompted, enter the code above, press <strong>Schedule My Interview</strong>, select a slot, and confirm your details. Refresh the page once if you still see an older version.</p><p style="font-size:13px;line-height:1.8">Direct link: <a href="${esc(url)}" style="color:#ff6c60;word-break:break-all">${esc(url)}</a></p><p style="font-size:13px;line-height:1.8">After booking, save your confirmation details. If you need help or do not receive your confirmation email, reply to this message.</p><p style="font-size:15px;line-height:1.8">We look forward to meeting you.<br><strong style="color:#fff">TEDxAmman Management Team</strong></p><p style="border-top:1px solid #343434;padding-top:18px;color:#aaa;font-size:11px;line-height:1.6">You are receiving this reminder because you were personally invited to interview for the TEDxAmman 2027 organizing team. TEDxAmman is independently organized under license from TED.</p></td></tr></table></td></tr></table></body></html>`;
}

const [candidates, tokens, bookings, uses] = await Promise.all([
  rows('interview_candidates','id,name,email,invitation_token_id,invitation_job_id,decision_status'),
  rows('invitation_tokens','id,token_type,status,use_count,last_used_at,expires_at,token_hash,token_last4'),
  rows('interview_slots','booked_by_email'),
  rows('invitation_token_uses','token_id,completion_status'),
]);
const {data: originalJobs,error: originalError} = await db.from('email_delivery_jobs').select('id,recipient,status,payload,context').eq('batch_id',originalBatch);
if (originalError || originalJobs?.length !== 50 || originalJobs.some(j=>j.status!=='SENT')) throw new Error('Original 50-recipient sent batch could not be verified.');
const cohort = originalJobs.map(j => ({job:j,c:candidates.find(c=>c.id===j.context?.candidateId),t:tokens.find(t=>t.id===j.context?.tokenId)}));
if (!process.env.TEDX_REMINDER_ORIGINAL_MAILS) throw new Error('Verified original Sent-mail records are required.');
const originalMail = JSON.parse(await fs.readFile(process.env.TEDX_REMINDER_ORIGINAL_MAILS,'utf8'));
const items: any[] = [];
for (const {job,c,t} of cohort) {
  if (!eligibility(c,t,bookings,uses)) continue;
  if (c.invitation_job_id !== job.id || c.email.toLowerCase() !== job.recipient.toLowerCase()) throw new Error('Original invitation mapping changed.');
  // Recover the exact code from the sender's original delivered email. Production
  // encryption secrets are intentionally unreadable outside Netlify; do not rotate them.
  const original = originalMail[job.recipient.toLowerCase()];
  const code = original?.code;
  if (!code || !/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)
    || code.slice(-4) !== t.token_last4.trim()
    || !original.subject.includes('Your TEDxAmman Interview Invitation')
    || Date.parse(original.date) < Date.parse('2026-10-05T09:13:06Z')) throw new Error('Original delivered code could not be matched. No replacement code will be generated.');
  items.push({id:crypto.randomUUID(),recipient:job.recipient,payload:encryptEmailPayload({subject,html:message(c.name,code),audience:'INTERVIEW_REMINDER'},campaign),context:{kind:'INTERVIEW_REMINDER',candidateId:c.id,tokenId:t.id,originalJobId:job.id,originalBatchId:originalBatch}});
}
console.log(JSON.stringify({originalRecipients:50,eligible:items.length,excluded:50-items.length,originalSentMessagesMatched:true}));
await fs.writeFile(path.join(outDir,'2026-10-05-interview-reminder-preview.html'),message('Candidate','YOUR-ORIGINAL-CODE'));
if (!['--send','--check'].includes(process.argv[2])) process.exit(0);
if (new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()) !== '2026-10-05') throw new Error('This campaign is valid only on October 5, 2026.');
if (!process.env.TEDX_REMINDER_SMTP) throw new Error('Explicitly authorized SMTP configuration is required.');
const smtpConfig = JSON.parse(await fs.readFile(process.env.TEDX_REMINDER_SMTP,'utf8'));
if (smtpConfig.username !== 'a.alnazer@tedxamman.org' || smtpConfig.host !== 'smtp.gmail.com' || !smtpConfig.secure) throw new Error('Unexpected reminder SMTP destination.');
const smtpPreflight = createSecureTransporter(smtpConfig,10000);
try { await smtpPreflight.verify(); } finally { smtpPreflight.close(); }
await sql('select true as direct_database_ready;');
console.log('User-authorized SMTP authentication and direct database preflight passed.');
if (process.argv[2] === '--check') process.exit(0);
const eligibleSql = `c.decision_status='pending' and c.invitation_token_id=t.id and t.token_type='interview' and t.status='active' and t.use_count=0 and t.last_used_at is null and (t.expires_at is null or t.expires_at>now()) and not exists(select 1 from interview_slots s where lower(trim(s.booked_by_email))=lower(trim(c.email))) and not exists(select 1 from invitation_token_uses u where u.token_id=t.id and u.completion_status='COMPLETED')`;
const jobsJson = quote(JSON.stringify(items));
await sql(`with source as (select requested_by from email_delivery_batches where id=${quote(originalBatch)}::uuid), b as (insert into email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type) select ${quote(campaign)}::uuid,${quote(requestKey)}::uuid,requested_by,${quote(crypto.createHash('sha256').update('2026-10-05-original-code-reminder-v1').digest('hex'))},${quote(subject)},'INTERVIEW_SCHEDULING_REMINDER' from source on conflict(request_key) do nothing returning id), j as (insert into email_delivery_jobs(id,batch_id,recipient,payload,context,next_attempt_at) select (i->>'id')::uuid,b.id,i->>'recipient',i->'payload',i->'context','2099-01-01'::timestamptz from b cross join jsonb_array_elements(${jobsJson}::jsonb) i join interview_candidates c on c.id=(i->'context'->>'candidateId')::uuid join invitation_tokens t on t.id=(i->'context'->>'tokenId')::uuid where ${eligibleSql} and c.invitation_job_id=(i->'context'->>'originalJobId')::uuid returning id), a as (insert into audit_logs(action,entity_type,entity_id,new_value_json,reason) select 'INTERVIEW_REMINDER_CAMPAIGN_CREATED','SYSTEM',id::text,jsonb_build_object('originalBatchId',${quote(originalBatch)},'recipientCount',(select count(*) from j),'originalCodesReused',true),'Explicit user request: remind original invited candidates who have not booked or used their tokens. Delivery held for fresh per-recipient eligibility checks.' from b returning id) select (select count(*) from j) as new_jobs,(select count(*) from a) as audit_records;`);

let lastProgress = '';
for (;;) {
  const counts = await db.rpc('email_batch_status',{p_id:campaign});
  if (counts.error) throw new Error('Unable to verify campaign status.');
  const state = JSON.stringify(counts.data);
  if (state !== lastProgress) {console.log('Campaign status '+state);lastProgress=state;}
  if (!(counts.data?.QUEUED > 0)) break;
  // Use the same global three-per-minute budget as the production dispatcher.
  const claimed = await sql(`with lock as (select pg_advisory_xact_lock(hashtextextended('tedx-email-dispatch',0))), ready as (select j.id from email_delivery_jobs j cross join lock where j.batch_id=${quote(campaign)}::uuid and j.status='QUEUED' and j.next_attempt_at>'2090-01-01'::timestamptz order by j.id for update of j skip locked limit greatest(0,3-(select count(*)::int from email_delivery_jobs where claimed_at>now()-interval '60 seconds'))), updated as (update email_delivery_jobs j set status='SENDING',attempts=attempts+1,claimed_at=now(),lease_token=gen_random_uuid() where j.id in (select id from ready) returning j.*), a as (insert into audit_logs(action,entity_type,entity_id,new_value_json,reason) select 'INTERVIEW_REMINDER_DELIVERY_CLAIMED','SYSTEM',${quote(campaign)},jsonb_build_object('jobIds',jsonb_agg(id)),'Claimed held reminders for immediate eligibility recheck and duplicate-safe SMTP delivery.' from updated having count(*)>0 returning id) select updated.* from updated;`);
  for (const job of claimed) {
    const {data:c,error:ce} = await db.from('interview_candidates').select('id,email,invitation_token_id,invitation_job_id,decision_status').eq('id',job.context.candidateId).single();
    const {data:t,error:te} = await db.from('invitation_tokens').select('id,token_type,status,use_count,last_used_at,expires_at').eq('id',job.context.tokenId).single();
    const [freshBookings,freshUses] = await Promise.all([rows('interview_slots','booked_by_email'),rows('invitation_token_uses','token_id,completion_status')]);
    if (ce || te) throw new Error('Eligibility verification failed. Claimed job is held for reconciliation.');
    if (!eligibility(c,t,freshBookings,freshUses) || c.invitation_job_id!==job.context.originalJobId) {
      const result = await db.rpc('finish_email_job',{p_id:job.id,p_lease:job.lease_token,p_status:'SKIPPED',p_error:'Candidate booked, used the original token or became ineligible before delivery.'});
      if (result.error || !result.data) throw new Error('Unable to record excluded reminder.');
      continue;
    }
    await processEmailJob(db,job,async options => {
      const sent = await sendSecureEmail({...options,smtpConfig,smtpTimeoutMs:10000,retries:1});
      // Do not let the scheduled worker retry without the reminder eligibility guard.
      return sent.retryable ? {...sent,retryable:false,error:'Delivery failed before acceptance. Retry requires a fresh eligibility check.'} : sent;
    });
  }
  if (!claimed.length) await new Promise(resolve=>setTimeout(resolve,10000));
}
const {data:finalCounts,error:finalError} = await db.rpc('email_batch_status',{p_id:campaign});
if (finalError) throw new Error('Final delivery verification failed.');
await sql(`with a as (insert into audit_logs(action,entity_type,entity_id,new_value_json,reason) values('INTERVIEW_REMINDER_CAMPAIGN_FINISHED','SYSTEM',${quote(campaign)},${quote(JSON.stringify(finalCounts))}::jsonb,'Authorized reminder campaign completed; original tokens preserved, booked/used candidates excluded.') returning id) select count(*) audit_records from a;`);
await fs.writeFile(path.join(outDir,'2026-10-05-interview-reminder-result.json'),JSON.stringify({campaignId:campaign,originalBatchId:originalBatch,originalRecipients:50,initiallyEligible:items.length,initiallyExcluded:50-items.length,completedAt:new Date().toISOString(),statuses:finalCounts,originalCodesReused:true,newTokensCreated:0},null,2)+'\n');
console.log('Final delivery result '+JSON.stringify(finalCounts));
