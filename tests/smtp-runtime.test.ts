import { test } from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import { encryptSmtpPassword, getRuntimeSmtp, invalidateSmtpRuntime, createSecureTransporter, verifyRuntimeSmtp } from '../netlify/shared/smtp-runtime';

process.env.SUPABASE_URL = 'https://smtp-test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'smtp-test-key';
process.env.SMTP_CONFIG_ENCRYPTION_KEY = '45'.repeat(32);
process.env.SMTP_USER = 'fallback@example.org';
process.env.SMTP_PASS = 'aaaa bbbb cccc dddd';

const profile = (password: string, id = 'profile-a') => {
  const encrypted = encryptSmtpPassword(password);
  return { id, profile_name: id, host: 'smtp.gmail.com', port: 465, secure: true,
    username: `${id}@example.org`, from_name: 'TEDxAmman',
    encrypted_password: encrypted.encryptedPassword, encryption_iv: encrypted.encryptionIv, encryption_tag: encrypted.encryptionTag };
};

test('warm SMTP instances read rotations immediately and never fallback on profile read/decrypt errors', async () => {
  const originalFetch = globalThis.fetch;
  let active: unknown = profile('old-password');
  let status = 200;
  let reads = 0;
  globalThis.fetch = (async () => {
    reads++;
    return new Response(JSON.stringify(active), { status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  invalidateSmtpRuntime();
  try {
    const first = await getRuntimeSmtp();
    assert.equal(first.config.source, 'database');
    assert.equal((await getRuntimeSmtp()).transporter, first.transporter);
    active = profile('fresh password');
    const rotated = await getRuntimeSmtp();
    assert.equal(rotated.config.password, 'freshpassword');
    assert.notEqual(rotated.transporter, first.transporter);
    assert.equal(reads, 3);
    status = 403; active = { message: 'Database access denied' };
    await assert.rejects(getRuntimeSmtp, /Unable to read or decrypt/);
    status = 200; active = { ...profile('secret'), encryption_tag: 'invalid' };
    await assert.rejects(getRuntimeSmtp);
    // A successful no-active-profile result is the only database fallback case.
    active = null;
    const fallback = await getRuntimeSmtp();
    assert.equal(fallback.config.source, 'environment');
    assert.equal(fallback.config.password, 'aaaabbbbccccdddd');
    active = profile('replacement', 'profile-b');
    assert.equal((await getRuntimeSmtp()).config.username, 'profile-b@example.org');
  } finally { invalidateSmtpRuntime(); globalThis.fetch = originalFetch; }
});

test('the shared transport overrides legacy sender mailboxes and produces text plus canonical links', async () => {
  const original = nodemailer.createTransport;
  let compile: (mail: { data: Record<string, unknown> }, done: (error?: Error | null) => void) => void;
  nodemailer.createTransport = (() => ({ use: (_stage: string, handler: typeof compile) => { compile = handler; } })) as unknown as typeof original;
  try {
    createSecureTransporter({ host: 'smtp.gmail.com', port: 465, secure: true, username: 'active@example.org', password: 'not-real' });
    const mail = { data: { from: '"TEDxAmman Partnerships" <stale@example.org>', subject: 'Update', html: '<p>Hi</p><a href="/contact">Contact</a>' } as Record<string, unknown> };
    await new Promise<void>((resolve, reject) => compile(mail, error => error ? reject(error) : resolve()));
    assert.deepEqual(mail.data.from, { name: 'TEDxAmman Partnerships', address: 'active@example.org' });
    assert.equal(mail.data.replyTo, 'active@example.org');
    assert.match(String(mail.data.text), /https:\/\/tedxamman.org\/contact/);
  } finally { nodemailer.createTransport = original; }
});

test('SMTP preflight authenticates without sending and closes the transport even on failure', async () => {
  const original = nodemailer.createTransport, originalFetch = globalThis.fetch;
  let sent = 0, closed = 0, verified = 0;
  globalThis.fetch = (async () => new Response(JSON.stringify(profile('fake')),{ headers:{'Content-Type':'application/json'} })) as typeof fetch;
  nodemailer.createTransport = (() => ({ use: () => {}, close: () => { closed++; }, sendMail: () => { sent++; }, verify: async () => { verified++; throw new Error('Rejected'); } })) as unknown as typeof original;
  invalidateSmtpRuntime();
  try {
    await assert.rejects(verifyRuntimeSmtp, /Rejected/);
    assert.equal(verified, 1); assert.equal(sent, 0); assert.equal(closed, 1);
  } finally { invalidateSmtpRuntime(); nodemailer.createTransport = original; globalThis.fetch = originalFetch; }
});

test('saved-profile tests use encrypted credentials, update health, and never send mail or expose secrets', async () => {
  process.env.JWT_SECRET = 'test-only-smtp-management-secret';
  const { default: jwt } = await import('jsonwebtoken');
  const { handler } = await import('../netlify/functions/smtp-management');
  const originalFetch = globalThis.fetch, originalTransport = nodemailer.createTransport;
  const id = '11111111-1111-4111-8111-111111111111';
  const saved = { ...profile('aaaa bbbb cccc dddd'), id, status: 'active' };
  const updates: Record<string, unknown>[] = [];
  const audits: Record<string, unknown>[] = [];
  let rejectCredential = false, sent = 0;
  const token = jwt.sign({id,username:'ahmadnazertedxamman',role:'Super Admin',sessionVersion:1},process.env.JWT_SECRET!,{issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel'});
  globalThis.fetch = (async (input, init) => {
    const url = String(input);
    const method = init?.method || 'GET';
    let body: unknown;
    if (url.includes('/admin_users')) body = {id,username:'ahmadnazertedxamman',role:'Super Admin',status:'active',session_version:1,totp_enabled:true};
    else if (url.includes('/smtp_profiles') && method === 'GET') body = url.includes('order=') ? [saved] : saved;
    else if (url.includes('/smtp_profiles') && method === 'PATCH') { updates.push(JSON.parse(String(init?.body))); body = null; }
    else if (url.includes('/audit_logs')) { audits.push(JSON.parse(String(init?.body))); body = null; }
    else throw new Error('Unexpected external action in SMTP test');
    return new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json'}});
  }) as typeof fetch;
  nodemailer.createTransport = ((config: {auth:{user:string;pass:string}}) => {
    assert.equal(config.auth.user, saved.username);
    assert.equal(config.auth.pass, 'aaaabbbbccccdddd');
    return {use:()=>{},close:()=>{},sendMail:()=>{sent++;},verify:async()=>{if(rejectCredential) throw Object.assign(new Error('Invalid login'),{code:'EAUTH',responseCode:535});}};
  }) as unknown as typeof originalTransport;
  const request = (method: string, body: unknown = {}) => handler({httpMethod:method,headers:{authorization:`Bearer ${token}`},body:JSON.stringify(body),isBase64Encoded:false} as never, {} as never, () => {});
  try {
    const list = await request('GET');
    assert.ok(list);
    for (const secret of ['encrypted_password','encryption_iv','encryption_tag',saved.encrypted_password,'aaaa bbbb cccc dddd']) assert.ok(!list.body.includes(secret));
    const success = await request('PUT',{action:'test_stored',profileId:id});
    assert.equal(success?.statusCode,200);
    assert.equal(updates.at(-1)?.last_test_status,'SUCCESS');
    assert.ok(updates.every(update=>!('status' in update)));
    rejectCredential = true;
    const rejected = await request('PUT',{action:'test_stored',profileId:id});
    assert.equal(rejected?.statusCode,422);
    assert.equal(JSON.parse(rejected!.body).code,'SMTP_AUTH_REJECTED');
    assert.equal(updates.at(-1)?.last_test_status,'FAILED');
    assert.equal(audits.at(-1)?.action,'TEST_STORED_SMTP_PROFILE_FAILED');
    assert.ok(!JSON.stringify(audits).includes('aaaabbbbccccdddd'));
    assert.equal(sent,0);
  } finally { globalThis.fetch=originalFetch;nodemailer.createTransport=originalTransport;invalidateSmtpRuntime(); }
});

test('announcement dispatcher leaves jobs unclaimed when Google rejects SMTP', async () => {
  process.env.EMAIL_JOBS_ENABLED = 'true';
  const { default: dispatch } = await import('../netlify/functions/email-dispatch');
  const originalFetch = globalThis.fetch, originalTransport = nodemailer.createTransport;
  let claims = 0, sends = 0;
  globalThis.fetch = (async (input) => {
    if (String(input).includes('sponsor_calendar_claim_team_updates')) return Response.json([]);
    if (String(input).includes('sponsor_calendar_claim_operations')) return Response.json([]);
    if (String(input).includes('sponsor_calendar_claim')) return Response.json(null);
    if (String(input).includes('sponsor_notification_tick')) return Response.json([]);
    if (/curation_calendar_claim|curation_notification_tick/.test(String(input))) return Response.json([]);
    if (String(input).includes('record_admin_service_run')) return new Response('null',{headers:{'Content-Type':'application/json'}});
    if (String(input).includes('prepare_email_dispatch')) return new Response('true',{headers:{'Content-Type':'application/json'}});
    if (String(input).includes('claim_email_jobs')) { claims++; throw new Error('Should not claim'); }
    assert.ok(String(input).includes('/smtp_profiles'));
    return new Response(JSON.stringify(profile('fake')),{headers:{'Content-Type':'application/json'}});
  }) as typeof fetch;
  nodemailer.createTransport = (() => ({ use:()=>{},close:()=>{},sendMail:()=>{sends++;},verify:async()=>{throw Object.assign(new Error('Google rejected test credential'),{code:'EAUTH'});} })) as unknown as typeof originalTransport;
  invalidateSmtpRuntime();
  try {
    await assert.rejects(dispatch, /Google rejected/);
    assert.equal(claims,0); assert.equal(sends,0);
  } finally { globalThis.fetch=originalFetch;nodemailer.createTransport=originalTransport;invalidateSmtpRuntime(); }
});

test('idle email dispatch completes housekeeping without reading SMTP credentials or claiming jobs', async () => {
  const { default: dispatch } = await import('../netlify/functions/email-dispatch');
  const originalFetch = globalThis.fetch, originalTransport = nodemailer.createTransport;
  const originalEnabled = process.env.EMAIL_JOBS_ENABLED;
  process.env.EMAIL_JOBS_ENABLED = 'true';
  const calls: string[] = [], health: string[] = [];
  globalThis.fetch = (async (input,init) => {
    const url = new URL(String(input));
    calls.push(url.pathname);
    if (url.pathname.endsWith('/sponsor_calendar_claim_team_updates')) return Response.json([]);
    if (url.pathname.endsWith('/sponsor_calendar_claim_operations')) return Response.json([]);
    if (url.pathname.endsWith('/sponsor_calendar_claim')) return Response.json(null);
    if (url.pathname.endsWith('/sponsor_notification_tick')) return Response.json([]);
    if (/curation_calendar_claim|curation_notification_tick/.test(url.pathname)) return Response.json([]);
    if (url.pathname.endsWith('/prepare_email_dispatch')) return Response.json(false);
    if (url.pathname.endsWith('/record_admin_service_run')) {
      health.push(JSON.parse(String(init?.body)).p_status);
      return Response.json(null);
    }
    throw new Error('Idle dispatch attempted SMTP or queue leasing');
  }) as typeof fetch;
  nodemailer.createTransport = (() => { throw new Error('Idle dispatch constructed an SMTP transport'); }) as typeof originalTransport;
  try {
    await dispatch();
    assert.deepEqual(health,['running','succeeded']);
    assert.equal(calls.filter(path=>path.endsWith('/prepare_email_dispatch')).length,1);
    assert.equal(calls.some(path=>/smtp_profiles|claim_email_jobs/.test(path)),false);
  } finally {
    globalThis.fetch=originalFetch;nodemailer.createTransport=originalTransport;
    if(originalEnabled===undefined)delete process.env.EMAIL_JOBS_ENABLED;else process.env.EMAIL_JOBS_ENABLED=originalEnabled;
  }
});

test('queue preparation failures and malformed readiness fail closed with only a safe stage log', async () => {
  const { default: dispatch } = await import('../netlify/functions/email-dispatch');
  const originalFetch = globalThis.fetch, originalError = console.error;
  const originalEnabled = process.env.EMAIL_JOBS_ENABLED;
  process.env.EMAIL_JOBS_ENABLED = 'true';
  const logs: string[] = [], health: string[] = [];
  console.error=(message: string)=>{logs.push(message);};
  let fail = true;
  globalThis.fetch = (async (input,init) => {
    const path = new URL(String(input)).pathname;
    if(path.endsWith('/sponsor_calendar_claim_team_updates'))return Response.json([]);
    if(path.endsWith('/sponsor_calendar_claim_operations'))return Response.json([]);
    if(path.endsWith('/sponsor_calendar_claim'))return Response.json(null);
    if(path.endsWith('/sponsor_notification_tick'))return Response.json([]);
    if (/curation_calendar_claim|curation_notification_tick/.test(path))return Response.json([]);
    if(path.endsWith('/record_admin_service_run')) {health.push(JSON.parse(String(init?.body)).p_status);return Response.json(null);}
    if(path.endsWith('/prepare_email_dispatch')) return fail
      ? Response.json({message:'private-provider-canary'},{status:503}) : Response.json(null);
    throw new Error('Dispatch must not access SMTP or claim work after a preparation error');
  }) as typeof fetch;
  try {
    await assert.rejects(dispatch,/Apply phase 41/);
    fail=false;
    await assert.rejects(dispatch,/readiness could not be verified/);
    assert.deepEqual(health,['running','failed','running','failed']);
    assert.deepEqual(logs.map(line=>JSON.parse(line)),[
      {event:'email_dispatch_failure',stage:'queue-preparation'},
      {event:'email_dispatch_failure',stage:'queue-preparation'},
    ]);
    assert.ok(!logs.join('').includes('private-provider-canary'));
  } finally {
    globalThis.fetch=originalFetch;console.error=originalError;
    if(originalEnabled===undefined)delete process.env.EMAIL_JOBS_ENABLED;else process.env.EMAIL_JOBS_ENABLED=originalEnabled;
  }
});

test('ready dispatch authenticates before claiming and handles a queue emptied by another worker', async () => {
  const { default: dispatch } = await import('../netlify/functions/email-dispatch');
  const originalFetch = globalThis.fetch, originalTransport = nodemailer.createTransport;
  const originalEnabled = process.env.EMAIL_JOBS_ENABLED;
  process.env.EMAIL_JOBS_ENABLED = 'true';
  const calls: string[] = [];
  globalThis.fetch = (async (input) => {
    const path = new URL(String(input)).pathname;
    if(path.endsWith('/sponsor_calendar_claim_team_updates'))return Response.json([]);
    if(path.endsWith('/sponsor_calendar_claim_operations'))return Response.json([]);
    if(path.endsWith('/sponsor_calendar_claim'))return Response.json(null);
    if(path.endsWith('/sponsor_notification_tick'))return Response.json([]);
    if (/curation_calendar_claim|curation_notification_tick/.test(path))return Response.json([]);
    if(path.endsWith('/record_admin_service_run')) return Response.json(null);
    if(path.endsWith('/prepare_email_dispatch')) {calls.push('prepare');return Response.json(true);}
    if(path.endsWith('/smtp_profiles')) return Response.json(profile('fake'));
    if(path.endsWith('/claim_email_jobs')) {calls.push('claim');return Response.json([]);}
    throw new Error('Unexpected network call');
  }) as typeof fetch;
  nodemailer.createTransport = (()=>({use:()=>{},close:()=>{},verify:async()=>{calls.push('verify');},sendMail:()=>{throw new Error('Nothing was leased');}})) as unknown as typeof originalTransport;
  invalidateSmtpRuntime();
  try {
    await dispatch();
    assert.deepEqual(calls,['prepare','verify','claim']);
  } finally {
    globalThis.fetch=originalFetch;nodemailer.createTransport=originalTransport;invalidateSmtpRuntime();
    if(originalEnabled===undefined)delete process.env.EMAIL_JOBS_ENABLED;else process.env.EMAIL_JOBS_ENABLED=originalEnabled;
  }
});

test('disabled dispatch never starts queue maintenance or SMTP', async () => {
  const { default: dispatch } = await import('../netlify/functions/email-dispatch');
  const originalFetch=globalThis.fetch,originalEnabled=process.env.EMAIL_JOBS_ENABLED;
  process.env.EMAIL_JOBS_ENABLED='false';
  globalThis.fetch=(()=>{throw new Error('Disabled dispatcher made a network call');}) as typeof fetch;
  try {await dispatch();}
  finally {
    globalThis.fetch=originalFetch;
    if(originalEnabled===undefined)delete process.env.EMAIL_JOBS_ENABLED;else process.env.EMAIL_JOBS_ENABLED=originalEnabled;
  }
});

test('SMTP configuration failures are recorded before returning a failed send result', async () => {
  const { sendSecureEmail } = await import('../netlify/shared/email-utils');
  const originalFetch = globalThis.fetch;
  const states: string[] = [];
  globalThis.fetch = (async (input, init) => {
    const url=String(input);
    if (url.includes('/smtp_profiles')) return new Response('{"message":"Forbidden"}',{status:403,headers:{'Content-Type':'application/json'}});
    assert.ok(url.includes('/email_logs'));
    states.push(JSON.parse(String(init?.body)).delivery_status);
    return new Response(JSON.stringify(init?.method === 'POST' ? {id:'log-test'} : null),{headers:{'Content-Type':'application/json'}});
  }) as typeof fetch;
  invalidateSmtpRuntime();
  try {
    const result = await sendSecureEmail({to:'test@example.org',subject:'Local test',html:'<p>Test</p>',emailType:'BROADCAST_TEST'});
    assert.equal(result.success,false);assert.equal(result.attempts,0);
    assert.deepEqual(states,['SENDING','FAILED']);
  } finally { globalThis.fetch=originalFetch;invalidateSmtpRuntime(); }
});

test('an authorized SMTP override keeps delivery logging and leaves saved profiles untouched', async () => {
  const { sendSecureEmail } = await import('../netlify/shared/email-utils');
  const originalFetch = globalThis.fetch, originalTransport = nodemailer.createTransport;
  const states: string[] = [];
  let sent = 0, closed = 0;
  globalThis.fetch = (async (input, init) => {
    assert.ok(String(input).includes('/email_logs'), 'Operational sends must not change or read saved SMTP profiles');
    const body = String(init?.body);
    assert.ok(!body.includes('override-password'));
    states.push(JSON.parse(body).delivery_status);
    return new Response(JSON.stringify(init?.method === 'POST' ? {id:'override-log'} : null),{headers:{'Content-Type':'application/json'}});
  }) as typeof fetch;
  nodemailer.createTransport = ((config: any) => {
    assert.deepEqual(config.auth,{user:'authorized@example.org',pass:'override-password'});
    return {use:()=>{},close:()=>{closed++;},sendMail:async (mail: any)=>{
      sent++;
      assert.match(mail.from, /authorized@example.org/);
      assert.equal(mail.to,'candidate@example.org');
      assert.ok(mail.bcc.includes('TEDxAmmanarchive@gmail.com'));
      return {accepted:['candidate@example.org'],rejected:[]};
    }};
  }) as unknown as typeof originalTransport;
  try {
    const result = await sendSecureEmail({to:'candidate@example.org',subject:'Reminder',html:'<p>Reminder</p>',emailType:'INTERVIEW_SCHEDULING_REMINDER',
      smtpConfig:{profileName:'Authorized operation',host:'smtp.gmail.com',port:465,secure:true,username:'authorized@example.org',password:'override-password',fromName:'TEDxAmman',source:'environment'}});
    assert.equal(result.success,true);
    assert.deepEqual(states,['SENDING','SENT']);
    assert.equal(sent,1); assert.equal(closed,1);
  } finally { globalThis.fetch=originalFetch;nodemailer.createTransport=originalTransport;invalidateSmtpRuntime(); }
});
