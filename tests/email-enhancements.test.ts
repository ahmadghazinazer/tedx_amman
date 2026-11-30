import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { load } from 'cheerio';
import { normalizeEmailUrl,ORGANIZER_COMMUNITY_URL,prepareEmailPresentation,renderBrandedEmail,renderAnnouncementEmail,TEAM_MEMBER_CC } from '../netlify/shared/email-presentation';
import { encryptEmailPayload,decryptEmailPayload,deliveryOutcome,processEmailJob } from '../netlify/shared/email-jobs';
import { classifySmtpError } from '../netlify/shared/email-utils';
import type { SupabaseClient } from '@supabase/supabase-js';
import { newsletterUnsubscribeUrl,verifyUnsubscribeToken } from '../netlify/shared/newsletter-preferences';
import { generateTotpCode,generateTotpSecret,verifyTotpCode } from '../netlify/shared/totp-utils';
import { buildInterviewAcceptanceEmail,buildInterviewRefusalEmail } from '../netlify/shared/interview-decision-emails';
import { renderOrganizerCorrectionEmail } from '../netlify/shared/organizer-email-templates';
import { renderInvitationEmail } from '../netlify/shared/invitation-email-templates';
import { renderSpeakerNominationConfirmation } from '../netlify/shared/speaker-nomination-email';

process.env.EMAIL_JOB_ENCRYPTION_KEY = '12'.repeat(32);

test('unsubscribe tokens expire and cannot be altered or used for another subscriber',() => {
  const id='11111111-1111-4111-8111-111111111111';
  const token=new URL(newsletterUnsubscribeUrl(id,1000)).searchParams.get('token')!;
  assert.equal(verifyUnsubscribeToken(token,1001),id);
  assert.equal(verifyUnsubscribeToken(token+'tampered',1001),null);
  assert.equal(verifyUnsubscribeToken(token,1000+91*86400_000),null);
});

test('email links use the canonical site and route while preserving signed queries',() => {
  assert.equal(normalizeEmailUrl('http://www.TEDxAmman.org/interview-invitation?token=a%2Bb&x=1#select'),'https://tedxamman.org/interview?token=a%2Bb&x=1#select');
  assert.equal(normalizeEmailUrl('/contact'),'https://tedxamman.org/contact');
  assert.equal(normalizeEmailUrl('https://meet.google.com/abc-defg-hij'),'https://meet.google.com/abc-defg-hij');
  assert.equal(normalizeEmailUrl('javascript:alert(1)'),null);
  assert.equal(normalizeEmailUrl('https://tedxamman.org@evil.example/path'),null);
  assert.equal(normalizeEmailUrl('java\nscript:alert(1)'),null);
  assert.equal(normalizeEmailUrl('cid:ticket-qr',true),'cid:ticket-qr');
});

test('all email presentations include text, canonical links and a single accessible footer',() => {
  const raw = '<h1>Welcome &amp; hello</h1><a href="/our-team">Team</a><img src="cid:qr"><script>alert(1)</script><a onclick="bad()" href="javascript:bad()">Bad</a>';
  const first = prepareEmailPresentation(raw,'Hello <script>');
  const second = prepareEmailPresentation(first.html,'Hello <script>');
  const $ = load(second.html);
  assert.equal($('[data-tedx-footer]').length,1);
  assert.equal($('[data-tedx-preheader]').length,1);
  assert.equal($('script,[onclick]').length,0);
  assert.equal($('a').first().attr('href'),'https://tedxamman.org/ourteam');
  assert.equal($('img').attr('src'),'cid:qr');
  assert.match(first.text,/Welcome & hello/);
  assert.match(first.text,/https:\/\/linktr.ee\/tedx_amman/);
  assert.equal($('meta[name="viewport"]').length,1);
});

test('branded templates escape titles and CTA labels and include readable link fallbacks',() => {
  const html = renderBrandedEmail({title:'Hello <img onerror="bad">',bodyHtml:'<p>Your update is ready.</p>',cta:{label:'Open <script>',url:'/interview-invitation?code=123'}});
  const $ = load(html);
  assert.equal($('h1').text(),'Hello <img onerror="bad">');
  assert.equal($('h1 img').length,0);
  assert.equal($('a[href="https://tedxamman.org/interview?code=123"]').length,2);
});

test('speaker nomination receipt is branded, escaped and clearly distinct from acceptance',() => {
  const html = renderSpeakerNominationConfirmation({
    nominatorName: 'Nominator <script>',
    nomineeName: 'Nominee <img>',
    reference: 'NOM-2027-ABC123',
    categories: ['Education', 'Technology'],
    isSelfNomination: false,
  });
  const $ = load(html);
  assert.equal($('script').length, 0);
  assert.match($.text(), /NOM-2027-ABC123/);
  assert.match($.text(), /does not confirm selection/i);
  assert.equal($('[data-tedx-footer]').length, 1);
});

test('SMTP retries exclude ambiguous DATA failures and distinguish safe temporary failures',() => {
  assert.equal(classifySmtpError({code:'ETIMEDOUT',command:'DATA'}).isRetryable,false);
  assert.equal(classifySmtpError({code:'ETIMEDOUT',command:'DATA'}).uncertain,true);
  assert.equal(classifySmtpError({code:'ECONNREFUSED',command:'CONN'}).isRetryable,true);
  assert.equal(classifySmtpError({responseCode:451,command:'DATA'}).isRetryable,true);
  assert.equal(classifySmtpError({responseCode:535}).isRetryable,false);
  assert.equal(deliveryOutcome({success:false,deliveryStatus:'FAILED',attempts:1,uncertain:true}),'REVIEW');
});

test('queued email content is encrypted and bound to its batch',() => {
  const payload = {subject:'Private',html:'<p>Invitation code: secret</p>',audience:'ALL'};
  const encrypted = encryptEmailPayload(payload,'batch-a');
  assert.deepEqual(decryptEmailPayload(encrypted,'batch-a'),payload);
  assert.ok(!JSON.stringify(encrypted).includes('Invitation code'));
  assert.throws(() => decryptEmailPayload(encrypted,'batch-b'));
  assert.throws(() => decryptEmailPayload({...encrypted,tag:'00'.repeat(16)},'batch-a'));
});

test('queue atomically deduplicates, leases work, prevents unsafe replay and denies anonymous access',async () => {
  const db = new PGlite();
  try {
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    await db.exec(readFileSync(new URL('../setup_db_phase18_email_jobs.sql',import.meta.url),'utf8'));
    const batch='11111111-1111-4111-8111-111111111111',request='22222222-2222-4222-8222-222222222222',admin='33333333-3333-4333-8333-333333333333';
    const enqueue = (hash='hash') => db.query<{result:{count:number;replayed:boolean}}>('SELECT enqueue_email_batch($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb) AS result',[batch,request,admin,hash,'Subject','BROADCAST','{}',JSON.stringify(['a@example.org','b@example.org','a@example.org'])]);
    assert.equal((await enqueue()).rows[0].result.count,2);
    assert.equal((await enqueue()).rows[0].result.replayed,true);
    await assert.rejects(enqueue('different'),/different broadcast/);
    const jobs = await db.query<{id:string;lease_token:string}>('SELECT * FROM claim_email_jobs()');
    assert.equal(jobs.rows.length,2);
    assert.equal((await db.query('SELECT * FROM claim_email_jobs()')).rows.length,0);
    const first=jobs.rows[0],second=jobs.rows[1];
    const finish = (id:string,lease:string,state:string) => db.query<{done:boolean}>('SELECT finish_email_job($1,$2,$3,NULL) AS done',[id,lease,state]);
    assert.equal((await finish(first.id,request,'SENT')).rows[0].done,false);
    assert.equal((await finish(first.id,first.lease_token,'SENT')).rows[0].done,true);
    assert.equal((await finish(first.id,first.lease_token,'QUEUED')).rows[0].done,false);
    await db.query("UPDATE email_delivery_jobs SET claimed_at=now()-interval '3 minutes' WHERE id=$1",[second.id]);
    await db.query('SELECT * FROM claim_email_jobs()');
    const states=await db.query<{status:string}>('SELECT status FROM email_delivery_jobs ORDER BY recipient');
    assert.deepEqual(states.rows.map(row=>row.status),['SENT','REVIEW']);
    await db.exec('SET ROLE anon');
    await assert.rejects(db.query('SELECT * FROM email_delivery_jobs'),/permission denied/);
    await assert.rejects(db.query('SELECT * FROM claim_email_jobs()'),/permission denied/);
    await db.exec('RESET ROLE');
  } finally {await db.close();}
});

test('organizer correction transaction revokes the old token, queues once, and archives only after resubmission',async () => {
  const db=new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE admin_users(id uuid PRIMARY KEY,username text NOT NULL,status text NOT NULL);
      CREATE TABLE invitation_tokens(
        id uuid PRIMARY KEY,token_hash text NOT NULL,token_last4 text NOT NULL,token_type text NOT NULL,label text NOT NULL,
        invitee_name text,invitee_email text,notes text,status text NOT NULL DEFAULT 'active',max_uses integer NOT NULL DEFAULT 1,
        use_count integer NOT NULL DEFAULT 0,expires_at timestamptz,created_by_admin_id uuid,metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        revoked_at timestamptz,revoked_by_admin_id uuid,revocation_reason text,updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE invitation_token_audit(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),token_id uuid,action text,admin_id uuid,actor_username text,new_value_json jsonb,reason text);
      CREATE TABLE audit_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),admin_id uuid,action text,entity_type text,entity_id text,old_value_json jsonb,new_value_json jsonb,reason text);
      CREATE TABLE email_delivery_batches(id uuid PRIMARY KEY,request_key uuid UNIQUE NOT NULL,requested_by uuid NOT NULL,fingerprint text NOT NULL,subject text NOT NULL,email_type text NOT NULL,payload jsonb,created_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE email_delivery_jobs(id uuid PRIMARY KEY,batch_id uuid NOT NULL REFERENCES email_delivery_batches(id),recipient text NOT NULL,status text NOT NULL DEFAULT 'QUEUED',payload jsonb,context jsonb NOT NULL DEFAULT '{}'::jsonb);
      CREATE TABLE organizer_registrations(
        id uuid PRIMARY KEY,invitation_token_id uuid NOT NULL UNIQUE REFERENCES invitation_tokens(id),first_name text NOT NULL,last_name text NOT NULL,
        email text NOT NULL,review_status text NOT NULL DEFAULT 'submitted',review_notes text,nda_english_status text NOT NULL DEFAULT 'pending',
        nda_arabic_status text NOT NULL DEFAULT 'pending',reviewed_by_admin_id uuid,reviewed_at timestamptz,submitted_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    await db.exec(readFileSync(new URL('../setup_db_phase22_organizer_communications.sql',import.meta.url),'utf8'));
    const admin='11111111-1111-4111-8111-111111111111';
    const oldToken='22222222-2222-4222-8222-222222222222';
    const registration='33333333-3333-4333-8333-333333333333';
    const replacement='44444444-4444-4444-8444-444444444444';
    const request='55555555-5555-4555-8555-555555555555';
    const batch='66666666-6666-4666-8666-666666666666';
    const job='77777777-7777-4777-8777-777777777777';
    await db.query("INSERT INTO admin_users VALUES($1,'reviewer','active')",[admin]);
    await db.query("INSERT INTO invitation_tokens(id,token_hash,token_last4,token_type,label,invitee_email) VALUES($1,$2,'OLD1','organizer','Original','member@example.org')",[oldToken,'a'.repeat(64)]);
    await db.query("INSERT INTO organizer_registrations(id,invitation_token_id,first_name,last_name,email) VALUES($1,$2,'Team','Member','member@example.org')",[registration,oldToken]);
    const issue=()=>db.query<{result:{replayed:boolean}}>(`SELECT request_organizer_registration_correction(
      $1,$2,$3,'Replace the English NDA','rejected','verified',$4,$5,'JKLM',now()+interval '14 days',$6,$7,'fingerprint','Action required',$8::jsonb
    ) AS result`,[registration,admin,request,replacement,'b'.repeat(64),batch,job,JSON.stringify({version:1,ciphertext:'encrypted',iv:'iv',tag:'tag'})]);
    assert.equal((await issue()).rows[0].result.replayed,false);
    assert.equal((await issue()).rows[0].result.replayed,true);
    assert.equal((await db.query<{status:string}>('SELECT status FROM invitation_tokens WHERE id=$1',[oldToken])).rows[0].status,'revoked');
    assert.equal((await db.query<{status:string}>('SELECT status FROM invitation_tokens WHERE id=$1',[replacement])).rows[0].status,'active');
    assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM email_delivery_jobs')).rows[0].count,1);
    assert.equal((await db.query<{review_status:string}>('SELECT review_status FROM organizer_registrations WHERE id=$1',[registration])).rows[0].review_status,'needs_update');
    const revised='88888888-8888-4888-8888-888888888888';
    await db.query("INSERT INTO organizer_registrations(id,invitation_token_id,first_name,last_name,email) VALUES($1,$2,'Team','Member','member@example.org')",[revised,replacement]);
    const linked=await db.query<{supersedes_registration_id:string}>('SELECT supersedes_registration_id FROM organizer_registrations WHERE id=$1',[revised]);
    assert.equal(linked.rows[0].supersedes_registration_id,registration);
    assert.equal((await db.query<{review_status:string}>('SELECT review_status FROM organizer_registrations WHERE id=$1',[registration])).rows[0].review_status,'archived');
  } finally { await db.close(); }
});

test('worker skips unsubscribed recipients without contacting SMTP',async () => {
  let smtpCalls=0;let status='';
  const encrypted=encryptEmailPayload({subject:'Update',html:'<p>Update</p>',audience:'NEWSLETTER'},'batch-a');
  const db={from:(table:string) => {
    const chain={select:()=>chain,eq:()=>chain,or:()=>chain,limit:async()=>({data:[],error:null}),single:async()=>({data:{payload:encrypted,requested_by:'admin',email_type:'BROADCAST'},error:null})};
    assert.ok(['email_delivery_batches','newsletter_subscribers'].includes(table));return chain;
  },rpc:async (_name:string,args:{p_status:string})=>{status=args.p_status;return {data:true,error:null};}} as unknown as SupabaseClient;
  await processEmailJob(db,{id:'job',batch_id:'batch-a',recipient:'gone@example.org',lease_token:'lease',attempts:1},async()=>{smtpCalls++;return {success:true,deliveryStatus:'SENT',attempts:1};});
  assert.equal(smtpCalls,0);assert.equal(status,'SKIPPED');
});

test('verified-organizer jobs recheck eligibility and preserve required management CC',async () => {
  let status=''; let sent: Record<string,unknown> | undefined;
  const payload={subject:'Team update',html:'<p>Update</p>',audience:'ORGANIZERS_VERIFIED',cc:[...TEAM_MEMBER_CC]};
  const encrypted=encryptEmailPayload(payload,'batch-organizers');
  const db={from:(table:string) => {
    if (table === 'email_delivery_batches') {
      const chain={select:()=>chain,eq:()=>chain,single:async()=>({data:{payload:encrypted,requested_by:'admin',email_type:'ORGANIZER_BROADCAST'},error:null})};
      return chain;
    }
    if (table === 'organizer_registrations') {
      const chain={select:()=>chain,eq:async()=>({data:[{id:'registration',email:'member@example.org'}],error:null})};
      return chain;
    }
    throw new Error(`Unexpected table ${table}`);
  },rpc:async (_name:string,args:{p_status:string})=>{status=args.p_status;return {data:true,error:null};}} as unknown as SupabaseClient;
  await processEmailJob(db,{id:'job',batch_id:'batch-organizers',recipient:'member@example.org',lease_token:'lease',attempts:1},async options=>{
    sent=options as unknown as Record<string,unknown>;
    return {success:true,deliveryStatus:'SENT',attempts:1};
  });
  assert.equal(status,'SENT');
  assert.deepEqual(sent?.cc,[...TEAM_MEMBER_CC]);
  assert.equal(sent?.to,'member@example.org');
});

test('verified-organizer group jobs send once, hide members in BCC and refresh eligibility',async () => {
  let status=''; let sent: Record<string,unknown> | undefined;
  const payload={
    subject:'Team update',html:'<p>Update</p>',audience:'ORGANIZERS_VERIFIED',deliveryMode:'group' as const,
    cc:['a.alnazer@tedxamman.org','t.sarayji@tedxamman.org'],
    bcc:['stale@example.org'],
  };
  const encrypted=encryptEmailPayload(payload,'batch-organizer-group');
  const db={from:(table:string) => {
    if (table === 'email_delivery_batches') {
      const chain={select:()=>chain,eq:()=>chain,single:async()=>({data:{payload:encrypted,requested_by:'admin',email_type:'ORGANIZER_BROADCAST'},error:null})};
      return chain;
    }
    if (table === 'organizer_registrations') {
      const chain={select:()=>chain,eq:async()=>({data:[
        {id:'1',email:'member.one@example.org'},
        {id:'2',email:'MEMBER.ONE@example.org'},
        {id:'3',email:'management@tedxamman.org'},
        {id:'4',email:'bad\naddress@example.org'},
      ],error:null})};
      return chain;
    }
    throw new Error(`Unexpected table ${table}`);
  },rpc:async (_name:string,args:{p_status:string})=>{status=args.p_status;return {data:true,error:null};}} as unknown as SupabaseClient;
  await processEmailJob(db,{id:'job',batch_id:'batch-organizer-group',recipient:'management@tedxamman.org',lease_token:'lease',attempts:1},async options=>{
    sent=options as unknown as Record<string,unknown>;
    return {success:true,deliveryStatus:'SENT',attempts:1};
  });
  assert.equal(status,'SENT');
  assert.equal(sent?.to,'management@tedxamman.org');
  assert.deepEqual(sent?.cc,['a.alnazer@tedxamman.org','t.sarayji@tedxamman.org']);
  assert.deepEqual(sent?.bcc,['member.one@example.org']);
});


test('announcements preserve literal text and Arabic while linking canonical URLs safely', () => {
  const $ = load(renderAnnouncementEmail('أخبار TEDxAmman', 'مرحبا <team> & friends\nVisit https://www.tedxamman.org/our-team.\n<script>alert(1)</script>'));
  assert.equal($('script').length, 0);
  assert.ok($('p[dir="auto"]').text().includes('<team> & friends'));
  assert.ok($('p[dir="auto"]').text().includes('<script>alert(1)</script>'));
  assert.equal($('p[dir="auto"] a').attr('href'), 'https://tedxamman.org/ourteam');
  assert.equal($('h1').attr('dir'), 'auto');
  assert.equal($('[data-tedx-footer]').length, 1);
  assert.equal($('a[href="https://tedxamman.org/media"]').length >= 1, true);
  assert.equal($('a[href="https://flic.kr/s/aHBqjCCWWc"]').length,0);
  assert.equal($('img[src="https://tedxamman.org/email/announcement-hero.jpg"]').length,0);
  assert.equal($('img[src="https://tedxamman.org/email/roman-theatre-night-speaker.jpg"]').length,1);
});

test('organizer announcements and correction emails carry the private community invitation safely', () => {
  assert.deepEqual([...TEAM_MEMBER_CC],['a.alnazer@tedxamman.org','t.sarayji@tedxamman.org','management@tedxamman.org']);
  const announcement=load(renderAnnouncementEmail('Private organizer update','Hello team',{organizerAudience:true,greeting:'Dear TEDxAmman 2027 Organizing Team,'}));
  assert.match(announcement.text(),/Official Organizers Announcement/);
  assert.match(announcement.text(),/Dear TEDxAmman 2027 Organizing Team,/);
  assert.equal(announcement(`a[href="${ORGANIZER_COMMUNITY_URL}"]`).length,1);
  assert.equal(announcement('[data-tedx-footer]').length,1);

  const individual=load(renderAnnouncementEmail('Private organizer update','Hello',{organizerAudience:true,greeting:'Dear Ghina Jumah,'}));
  assert.match(individual.text(),/Dear Ghina Jumah,/);

  const correction=load(renderOrganizerCorrectionEmail({
    name:'Member <script>alert(1)</script>', reason:'Replace the English NDA <img src=x onerror=bad()>',
    formattedCode:'ABCD-EFGH-JKLM', ndaEnglishStatus:'rejected', ndaArabicStatus:'verified', expiresAtLabel:'October 4, 2026',
  }));
  assert.equal(correction('script,img[src="x"]').length,0);
  assert.match(correction.text(),/Replace the English NDA <img src=x onerror=bad\(\)>/);
  assert.match(correction.text(),/ABCD-EFGH-JKLM/);
  assert.equal(correction(`a[href="${ORGANIZER_COMMUNITY_URL}"]`).length,1);
  assert.equal(correction('a[href="https://tedxamman.org/org-invite"]').length,1);
});

test('organizer invitation uses the universal branded footer and private community CTA', () => {
  const html=renderInvitationEmail({
    invitationType:'organizer',inviteeName:'Member',inviteeEmail:'member@example.org',formattedCode:'ABCD-EFGH-JKLM',
    expiresAtLabel:'October 4, 2026',invitationUrl:'https://tedxamman.org/org-invite?code=ABCD-EFGH-JKLM',hasHero:false,
  });
  const $=load(html);
  assert.equal($(`a[href="${ORGANIZER_COMMUNITY_URL}"]`).length,1);
  assert.equal($('[data-tedx-footer]').length,1);
  assert.equal($('[data-tedx-footer] a[href="https://tedxamman.org/ai-agent"]').length,0);
});

test('every branded email carries the requested discovery links including the 2025 legacy, without duplicates', () => {
  const raw=renderBrandedEmail({title:'Your TEDxAmman update',bodyHtml:'<p>Ready.</p>'});
  const $=load(raw);
  const expected=['https://tedxamman.org/','https://www.ted.com/tedx/events/70736','https://tedxamman.org/media','https://tedxamman.org/speakers','https://tedxamman.org/legacy','https://www.instagram.com/tedx_amman/','https://www.youtube.com/watch?v=zj1gx0yrz8o&t=9s','https://linktr.ee/tedx_amman'];
  assert.deepEqual($('[data-tedx-discovery] a').toArray().map(a=>$(a).attr('href')),expected);
  assert.equal($('[data-tedx-footer]').length,1);
  assert.equal($('[data-tedx-footer] img').length,1);
  assert.equal($('[data-tedx-footer] img').attr('src'),'https://tedxamman.org/email/roman-theatre-night-speaker.jpg');
  const repeated=load(prepareEmailPresentation(raw,'Update').html);
  assert.equal(repeated('[data-tedx-discovery] a').length,8);
  assert.equal(repeated('[data-tedx-footer]').length,1);
  const old=load(prepareEmailPresentation('<p>Use your meeting link: <a href="https://meet.google.com/fixture">Join</a></p><table data-tedx-footer="true"><tr><td><a href="https://www.ted.com/tedx/events/60867">Old TED</a></td></tr></table>','Update').html);
  assert.equal(old('a[href="https://www.ted.com/tedx/events/60867"]').length,0);
  assert.equal(old('a[href="https://meet.google.com/fixture"]').length,1);
  assert.equal(old('[data-tedx-discovery] a').length,8);
});

test('interview decisions render professional, distinct, complete emails', () => {
  const accepted = load(buildInterviewAcceptanceEmail('Tareq <script>alert(1)</script>'));
  const refused = load(buildInterviewRefusalEmail('Candidate Example'));
  assert.equal(accepted('script').length,0);
  assert.match(accepted('h1').text(),/Welcome to the TEDxAmman team/);
  assert.match(refused('h1').text(),/Thank you for the time/);
  for (const email of [accepted,refused]) {
    assert.equal(email('[data-tedx-footer]').length,1);
    assert.equal(email('img[src="https://tedxamman.org/email/roman-theatre-night-speaker.jpg"]').length,1);
    assert.equal(email('a[href="https://tedxamman.org/ai-agent"]').length,0);
    assert.equal(email('a[href="https://www.instagram.com/tedx_amman/"]').length,1);
    assert.equal(email('a[href="https://www.ted.com/tedx/events/70736"]').length >= 1,true);
  }
});

test('TOTP authentication accepts normal drift but only diagnoses a two-minute clock error', () => {
  const secret = generateTotpSecret();
  assert.equal(verifyTotpCode(secret, generateTotpCode(secret)), true);
  assert.equal(verifyTotpCode(secret, generateTotpCode(secret, 30)), true);
  const drifted = generateTotpCode(secret, 120);
  assert.equal(verifyTotpCode(secret, drifted), false);
  assert.equal(verifyTotpCode(secret, drifted, 6), true);
});

test('retried interview reminders skip booked, used, expired and changed candidates before SMTP',async()=>{
  const original={email:'candidate@example.test',decision_status:'pending',invitation_job_id:'original-job',invitation_token_id:'token'};
  const activeToken={id:'token',token_type:'interview',status:'active',use_count:0,last_used_at:null,expires_at:null};
  const encrypted=encryptEmailPayload({subject:'Reminder',html:'<p>Original personal code</p>',audience:'INTERVIEW_REMINDER'},'reminder-batch');
  for(const scenario of ['eligible','booked','used','expired','decision','replaced','lookup-error','missing-context']){
    let smtpCalls=0;let status='';
    const db={from:(table:string)=>{
      const candidate={...original,decision_status:scenario==='decision'?'approved':'pending',invitation_job_id:scenario==='replaced'?'different-job':'original-job'};
      const token={...activeToken,use_count:scenario==='used'?1:0,expires_at:scenario==='expired'?'2020-01-01':null};
      const data=table==='email_delivery_batches'?{payload:null,requested_by:'admin',email_type:'INTERVIEW_SCHEDULING_REMINDER'}:
        table==='interview_candidates'?candidate:table==='invitation_tokens'?token:
        table==='interview_slots'?(scenario==='booked'?[{id:'booked-slot'}]:[]):[];
      const result={data,error:scenario==='lookup-error'&&table==='interview_slots'?{message:'unavailable'}:null};
      const chain={select:()=>chain,eq:()=>chain,ilike:()=>chain,limit:async()=>result,maybeSingle:async()=>result,single:async()=>result};
      return chain;
    },rpc:async(_name:string,args:{p_status:string})=>{status=args.p_status;return {data:true,error:null};}} as unknown as SupabaseClient;
    await processEmailJob(db,{id:'reminder-job',batch_id:'reminder-batch',recipient:'candidate@example.test',lease_token:'lease',attempts:2,payload:encrypted,
      context:scenario==='missing-context'?{}:{kind:'INTERVIEW_REMINDER',candidateId:'candidate',tokenId:'token',originalJobId:'original-job'}},async()=>{smtpCalls++;return {success:true,deliveryStatus:'SENT',attempts:1};});
    assert.equal(smtpCalls,scenario==='eligible'?1:0,scenario);
    assert.equal(status,scenario==='eligible'?'SENT':['lookup-error','missing-context'].includes(scenario)?'FAILED':'SKIPPED',scenario);
  }
});
