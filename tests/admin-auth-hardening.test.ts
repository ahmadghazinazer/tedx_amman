import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { LOGIN_ADMIN_ROLES, MANAGED_ADMIN_ROLES } from '../netlify/shared/admin-security';

const db = new PGlite({extensions:{pgcrypto}});
const account = randomUUID();
const setupSession = randomUUID();
const codes = Array.from({length:8},(_,i)=>String(i).repeat(64));
const previousPassword = 'Registered fixture phrase 37';
const newPassword = 'Replacement fixture phrase 86';
async function value(sql: string,args: unknown[] = []) {
  return (await db.query<{value:unknown}>(sql,args)).rows[0].value;
}

before(async () => {
  await db.exec(`
    CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE admin_users(id uuid PRIMARY KEY, username text, role text, status text, password_hash text, must_change_password boolean,
      session_version integer DEFAULT 1,last_login_at timestamptz,updated_at timestamptz,password_changed_at timestamptz,
      totp_enabled boolean DEFAULT false,totp_secret text,totp_backup_codes jsonb DEFAULT '[]',totp_verified_at timestamptz);
    CREATE TABLE admin_password_reset_requests(id uuid PRIMARY KEY,admin_id uuid,otp_hash char(64),used_at timestamptz,superseded_at timestamptz,
      expires_at timestamptz,attempts integer DEFAULT 0);
    CREATE TABLE audit_logs(admin_id uuid,action text,entity_type text,entity_id text,reason text,ip_address text,user_agent text);
  `);
  await db.query("INSERT INTO admin_users(id,username,role,status,password_hash) VALUES($1,'ahmadnazertedxamman','Super Admin','active',$2)",[account, await bcrypt.hash(previousPassword,4)]);
  const migration = await readFile('setup_db_phase62_admin_auth_hardening.sql','utf8');
  await db.exec(migration);
  await db.exec(migration);
});
after(async()=>db.close());

test('provisioned operational roles can reach sign-in, including the dedicated curation role',()=>{
  for(const role of MANAGED_ADMIN_ROLES) assert.ok(LOGIN_ADMIN_ROLES.includes(role));
  assert.ok(LOGIN_ADMIN_ROLES.includes('Curation Team'));
  assert.ok(!LOGIN_ADMIN_ROLES.includes('Super Admin')); // Privileged names receive a separate explicit check.
});

test('MFA enrollment, authentication, logout and recovery commit once with the audit record', async () => {
  const enroll = "SELECT admin_update_mfa($1,1,$2,true,$3,$4,'127.0.0.1','fixture') AS value";
  const params = [account,setupSession,'Z'.repeat(32),JSON.stringify(codes)];
  assert.equal(await value(enroll,params),2);
  assert.equal(await value(enroll,params),null);
  const challenge = randomUUID();
  const expires = Math.floor(Date.now()/1000)+300;
  const step = Math.floor(Date.now()/30000);
  const finish = "SELECT admin_finish_mfa_login($1,2,$2,$3,$4,$5,'127.0.0.1','fixture') AS value";
  assert.equal(await value(finish,[account,step,null,challenge,expires]),8);
  assert.equal(await value(finish,[account,step,null,challenge,expires]),null);
  assert.equal(await value(finish,[account,null,codes[0],randomUUID(),expires]),7);
  assert.equal(await value(finish,[account,null,codes[0],randomUUID(),expires]),null);
  const session = randomUUID();
  assert.equal(await value("SELECT admin_end_session($1,2,$2,$3,'127.0.0.1','fixture') AS value",[account,session,expires]),true);
  assert.equal(await value("SELECT revoked_session_ids ? $2 AS value FROM admin_users WHERE id=$1",[account,session]),true);
  const disable = "SELECT admin_update_mfa($1,2,$2,false,null,null,'127.0.0.1','fixture') AS value";
  assert.equal(await value(disable,[account,session]),null);
  const request = randomUUID();
  const digest = 'f'.repeat(64);
  await db.query("INSERT INTO admin_password_reset_requests(id,admin_id,otp_hash,expires_at) VALUES ($1,$2,$3,now()+interval '10 minutes')",[request,account,digest]);
  const reset = "SELECT admin_finish_password_reset($1,$2,2,$3,$4,'127.0.0.1','fixture') AS value";
  assert.equal(await value(reset,[account,request,'wrong',previousPassword]),'invalid');
  assert.equal(await value(reset,[account,request,digest,previousPassword]),'reused');
  assert.equal(await value("SELECT attempts AS value FROM admin_password_reset_requests WHERE id=$1",[request]),1);
  await db.exec(`CREATE FUNCTION deny_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture'; END $$;
    CREATE TRIGGER fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION deny_audit();`);
  await assert.rejects(value(reset,[account,request,digest,newPassword]));
  assert.equal(await value("SELECT used_at AS value FROM admin_password_reset_requests WHERE id=$1",[request]),null);
  assert.equal(await value("SELECT session_version AS value FROM admin_users WHERE id=$1",[account]),2);
  await db.exec('DROP TRIGGER fail_audit ON audit_logs;');
  assert.equal(await value(reset,[account,request,digest,newPassword]),'complete');
  assert.equal(await value(reset,[account,request,digest,newPassword]),'invalid');
  assert.equal(await value('SELECT admin_match_password($1,$2) AS value',[account,newPassword]),true);
  assert.equal(await value("SELECT session_version AS value FROM admin_users WHERE id=$1",[account]),3);
  assert.equal(await value("SELECT count(*)::integer AS value FROM audit_logs WHERE action='SUPER_ADMIN_PASSWORD_RESET'"),1);
  assert.equal(await value("SELECT bool_and(NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('authenticated',oid,'EXECUTE') AND has_function_privilege('service_role',oid,'EXECUTE')) AS value FROM pg_proc WHERE proname IN ('admin_update_mfa','admin_finish_mfa_login','admin_end_session','admin_finish_password_reset','admin_match_password')"),true);
});

test('normal sign-in, setup, OTP, recovery-code counts and sign-out use the database controls', async () => {
  process.env.SUPABASE_URL='https://fixture.invalid';
  process.env.VITE_SUPABASE_URL='https://fixture.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY='synthetic-service-role-value';
  process.env.JWT_SECRET='synthetic-admin-auth-fixture-only';
  const originalFetch=globalThis.fetch;
  const person={id:account,username:'fixture-editor',role:'Content Manager',status:'active',session_version:1,
    totp_enabled:false,totp_secret:'',totp_backup_codes:[] as string[],page_access:['/admin/speakers'],revoked_session_ids:{}};
  let limiterPass=true;
  let loginCommits=0;
  const asJson=(data:unknown)=>Response.json(data);
  globalThis.fetch=async(input,init)=>{
    const url=new URL(String(input));
    assert.equal(url.hostname,'fixture.invalid');
    const resource=url.pathname.split('/').pop();
    const args=init?.body?JSON.parse(String(init.body)):{};
    if(resource==='admin_users') return asJson(person);
    if(resource==='admin_login_attempts') return init?.method==='HEAD'
      ?new Response(null,{headers:{'Content-Range':'0-0/0'}}):asJson(null);
    if(resource==='admin_match_password') return asJson(true);
    if(resource==='consume_public_rate_limit') return asJson(limiterPass);
    if(resource==='admin_update_mfa') {
      person.totp_secret=args.p_secret; person.totp_backup_codes=args.p_codes; person.totp_enabled=true;
      return asJson(++person.session_version);
    }
    if(resource==='admin_finish_mfa_login') {
      loginCommits++;
      if(args.p_backup_hash) person.totp_backup_codes=person.totp_backup_codes.filter(code=>code!==args.p_backup_hash);
      return asJson(person.totp_backup_codes.length);
    }
    if(resource==='admin_end_session') {person.revoked_session_ids={[args.p_jti]:args.p_expires}; return asJson(true);}
    throw new Error('Unexpected fixture request');
  };
  try {
    const {handler:auth}=await import('../netlify/functions/admin-auth');
    const {handler:mfa}=await import('../netlify/functions/admin-totp');
    const {generateTotpCode}=await import('../netlify/shared/totp-utils');
    const call=async (handler:typeof mfa,body:Record<string,unknown>,token?:string)=>{
      const response=await handler({httpMethod:'POST',body:JSON.stringify(body),headers:token?{authorization:'Bearer '+token}:{},queryStringParameters:{}} as Parameters<typeof mfa>[0],{} as never,()=>{});
      assert.ok(response);
      return {status:response.statusCode,body:JSON.parse(response.body || '{}')};
    };
    const passwordStep=()=>call(auth,{username:person.username,password:previousPassword});
    for (const role of ['Ticketing Manager','Content Manager','Communications Lead']) {
      person.role=role;
      assert.equal((await passwordStep()).body.requires2FASetup,true);
    }
    const setupToken=(await passwordStep()).body.token;
    const setup=await call(mfa,{action:'setup'},setupToken);
    assert.equal(setup.status,200);
    assert.equal(setup.body.backupCodes.length,8);
    assert.equal((await call(mfa,{action:'setup'},setupToken)).body.secret,setup.body.secret);
    const activate=await call(mfa,{action:'activate',secret:setup.body.secret,code:generateTotpCode(setup.body.secret),backupCodes:setup.body.backupCodes},setupToken);
    assert.equal(activate.body.user.totpEnabled,true);
    const next=await passwordStep();
    assert.equal(next.body.requires2FA,true);
    const verification={action:'verify-login',tempToken:next.body.tempToken,code:generateTotpCode(setup.body.secret)};
    limiterPass=false;
    assert.equal((await call(mfa,verification)).status,429);
    assert.equal(loginCommits,0);
    limiterPass=true;
    assert.equal((await call(mfa,verification)).body.remainingBackupCodes,8);
    const backup=await call(mfa,{...verification,tempToken:(await passwordStep()).body.tempToken,code:setup.body.backupCodes[0]});
    assert.equal(backup.body.usedBackup,true);
    assert.equal(backup.body.remainingBackupCodes,7);
    assert.equal((await call(mfa,{action:'logout'},backup.body.token)).status,200);
    assert.equal((await call(mfa,{action:'status'},backup.body.token)).status,401);
  } finally {globalThis.fetch=originalFetch;}
});

test('registration editing and ticket actions require the Registrations assignment', async () => {
  process.env.VITE_SUPABASE_URL='https://fixture.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY='synthetic-service-role-value';
  process.env.JWT_SECRET='synthetic-admin-auth-fixture-only';
  const {default:jwt} = await import('jsonwebtoken');
  const role='Ticketing Manager';
  const username='fixture-ticketing';
  const token=jwt.sign({id:account,username,role,sessionVersion:1},process.env.JWT_SECRET,{
    issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel',expiresIn:'5m',
  });
  const event={httpMethod:'POST',body:'{}',headers:{authorization:'Bearer '+token}} as Parameters<typeof import('../netlify/functions/admin-edit-ticket').handler>[0];
  const originalFetch=globalThis.fetch;
  let assigned='/admin/unpaid';
  globalThis.fetch=async(input)=>{
    assert.equal(new URL(String(input)).pathname,'/rest/v1/admin_users');
    return Response.json({id:account,username,role,session_version:1,status:'active',totp_enabled:true,page_access:[assigned]});
  };
  try {
    const {handler:edit}=await import('../netlify/functions/admin-edit-ticket');
    const {handler:actions}=await import('../netlify/functions/admin-ticket-actions');
    for (const scoped of [edit,actions]) {
      assigned='/admin/unpaid';
      assert.equal((await scoped(event,{} as never,()=>{}))?.statusCode,403);
      assigned='/admin/registrations';
      // A registered operator reaches normal input validation; the empty fixture performs no work.
      assert.equal((await scoped(event,{} as never,()=>{}))?.statusCode,400);
    }
  } finally { globalThis.fetch=originalFetch; }
});
