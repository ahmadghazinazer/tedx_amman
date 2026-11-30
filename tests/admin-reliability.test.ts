import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import jwt from 'jsonwebtoken';
import { canAccessAdminApi, canAccessAdminRoute } from '../src/utils/admin-permissions';
import { isPublicAddress, parseWebhookUrl } from '../netlify/shared/webhook-request';
import { readAllPages } from '../netlify/shared/paginated-read';
import { validatePromo } from '../netlify/shared/promo-validation';

process.env.VITE_SUPABASE_URL = 'https://admin-fixture.supabase.co';
process.env.SUPABASE_URL = process.env.VITE_SUPABASE_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY = 'local-fixture-key';
process.env.JWT_SECRET = 'admin-reliability-test-secret';
const adminId = '11111111-1111-4111-8111-111111111111';
const idA = '22222222-2222-4222-8222-222222222222';
const idB = '33333333-3333-4333-8333-333333333333';
const database = new PGlite();
before(async () => {
  await database.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE admin_users(id UUID PRIMARY KEY);
    CREATE TABLE orders(id TEXT PRIMARY KEY,payment_status TEXT,payment_method TEXT,payment_reference TEXT,paid_at TIMESTAMPTZ,admin_note TEXT,manually_updated_by_admin_id UUID);
    CREATE TABLE tickets(id UUID PRIMARY KEY,order_id TEXT REFERENCES orders(id),full_name TEXT,status TEXT,payment_status TEXT,scan_status TEXT,scanned_at TIMESTAMPTZ,scanned_by_admin_id UUID);
    CREATE TABLE audit_logs(id SERIAL PRIMARY KEY,admin_id UUID,action TEXT,entity_type TEXT,entity_id TEXT,reason TEXT,admin_note TEXT,old_value_json JSONB,new_value_json JSONB);
    CREATE TABLE event_schedule(id UUID PRIMARY KEY,order_index INTEGER,updated_at TIMESTAMPTZ);
    CREATE TABLE webhooks(id UUID PRIMARY KEY);
    CREATE TABLE site_settings(id INTEGER PRIMARY KEY,coming_soon_mode BOOLEAN,status_speaker_nominations TEXT,updated_at TIMESTAMPTZ,updated_by_admin_id UUID);
    INSERT INTO site_settings(id,coming_soon_mode,status_speaker_nominations) VALUES(1,false,'CLOSED');
    GRANT ALL ON event_schedule,webhooks TO anon,authenticated;
    INSERT INTO admin_users VALUES ('${adminId}');
    INSERT INTO event_schedule VALUES ('${idA}',0,now()),('${idB}',1,now());`);
  await database.exec(await readFile('setup_db_phase27_admin_reliability.sql','utf8'));
  await database.exec(`CREATE TABLE promo_codes(id uuid PRIMARY KEY,code text);
    ALTER TABLE orders ADD net_amount numeric, ADD promo_code_id uuid;
    ALTER TABLE tickets ADD email text, ADD phone_number text, ADD ticket_type text, ADD created_at timestamptz, ADD issue_type text;`);
  await database.exec(await readFile('setup_db_phase64_unpaid_access.sql','utf8'));
  await database.exec('CREATE TABLE ticket_inventory(ticket_type text PRIMARY KEY,total_capacity integer,reserved integer DEFAULT 0)');
  await database.exec(await readFile('setup_db_phase66_ticket_reactivation_capacity.sql','utf8'));
});
after(async () => database.close());

test('unpaid workspace lists outstanding paid-price tickets and closes an order exactly once', async () => {
  const scoped = ['/admin/unpaid'];
  assert.equal(canAccessAdminApi('Ticketing Manager','GET','unpaid-registrations',scoped),true);
  assert.equal(canAccessAdminApi('Ticketing Manager','GET','ticket-detail',scoped),false);
  await database.exec(`INSERT INTO orders(id,payment_status,net_amount) VALUES
    ('AUDIT-UNPAID','PENDING',40),('AUDIT-PAID','PAID',40),('AUDIT-FREE','UNPAID',0),('AUDIT-GIFT','PENDING',40);
    INSERT INTO tickets(id,order_id,issue_type)
      SELECT gen_random_uuid(),id,CASE WHEN id='AUDIT-GIFT' THEN 'GIFTED' ELSE 'purchased' END FROM orders WHERE id LIKE 'AUDIT-%';`);
  try {
    const items = await database.query<{order_id:string}>("SELECT order_id FROM admin_unpaid_registrations WHERE order_id LIKE 'AUDIT-%'");
    assert.deepEqual(items.rows.map(item=>item.order_id),['AUDIT-UNPAID']);
    const update = (order:string) => database.query('SELECT admin_set_unpaid_order_payment($1,$2,$3,$4) AS change',[order,'PAID',adminId,'Payment was reconciled']);
    const result = await update('AUDIT-UNPAID');
    assert.deepEqual(result.rows[0],{change:{order:{id:'AUDIT-UNPAID',payment_status:'PAID'},previousStatus:'PENDING'}});
    await assert.rejects(update('AUDIT-UNPAID'),/Order not found/);
    await assert.rejects(update('AUDIT-GIFT'),/Order not found/);
    const privileges = await database.query(`SELECT has_table_privilege('anon','public.admin_unpaid_registrations','select') AS public_read,
      has_function_privilege('authenticated','public.admin_set_unpaid_order_payment(text,text,uuid,text)','execute') AS client_write`);
    assert.deepEqual(privileges.rows,[{public_read:false,client_write:false}]);
  } finally {
    await database.exec("DELETE FROM tickets WHERE order_id LIKE 'AUDIT-%'; DELETE FROM orders WHERE id LIKE 'AUDIT-%';");
  }
});

test('schedule reorders commit together and reject duplicate, missing or stale IDs', async () => {
  const invoke = (items: unknown) => database.query('SELECT reorder_event_schedule($1::jsonb)',[JSON.stringify(items)]);
  await invoke([{id:idB,order_index:0},{id:idA,order_index:1}]);
  for (const items of [null,{},[{id:idA,order_index:0}],[{id:idA,order_index:0},{id:idA,order_index:1}],[{id:idA,order_index:0},{id:idB,order_index:0}]]) await assert.rejects(invoke(items));
  assert.equal((await database.query<{id:string}>('SELECT id FROM event_schedule ORDER BY order_index')).rows[0].id,idB);
});

test('payment changes synchronize all tickets and roll back when required audit fails', async () => {
  await database.exec(`INSERT INTO orders(id,payment_status) VALUES('ORD-LOCAL','PENDING');
    INSERT INTO tickets(id,order_id,status,payment_status,scan_status) VALUES('${idA}','ORD-LOCAL','VALID','PENDING','NOT_SCANNED'),('${idB}','ORD-LOCAL','VALID','PENDING','NOT_SCANNED');`);
  const update = (status: string) => database.query('SELECT admin_set_order_payment($1,$2,$3,$4)', ['ORD-LOCAL',status,adminId,'Local verification']);
  await update('PAID');
  assert.ok((await database.query<{payment_status:string}>('SELECT payment_status FROM tickets')).rows.every(row=>row.payment_status==='PAID'));
  await assert.rejects(update('invented'));
  await database.exec(`CREATE FUNCTION reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;
    CREATE TRIGGER reject_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_audit();`);
  try { await assert.rejects(update('REFUNDED')); }
  finally { await database.exec('DROP TRIGGER reject_audit ON audit_logs; DROP FUNCTION reject_audit();'); }
  assert.equal((await database.query<{payment_status:string}>('SELECT payment_status FROM orders')).rows[0].payment_status,'PAID');
  assert.ok((await database.query<{payment_status:string}>('SELECT payment_status FROM tickets')).rows.every(row=>row.payment_status==='PAID'));
});

test('restoring a released group requires room for everyone and preserves the order, tickets and audit on failure',async()=>{
  const update=()=>database.query("SELECT admin_set_order_payment('GROUP-RESTORE','PAID',$1,'Local payment reconciliation')",[adminId]);
  await database.exec(`INSERT INTO ticket_inventory VALUES('Group fixture',2,0);
    INSERT INTO orders(id,payment_status) VALUES('GROUP-RESTORE','REFUNDED');
    INSERT INTO tickets(id,order_id,ticket_type,status,payment_status,issue_type)
      SELECT gen_random_uuid(),'GROUP-RESTORE','Group fixture','VALID','REFUNDED','purchased' FROM generate_series(1,2);
    INSERT INTO tickets(id,ticket_type,status,payment_status,issue_type)
      VALUES(gen_random_uuid(),'Group fixture','VALID','PAID','purchased');`);
  try {
    await assert.rejects(update(),{code:'PT409'});
    assert.deepEqual((await database.query("SELECT payment_status FROM orders WHERE id='GROUP-RESTORE'")).rows,[{payment_status:'REFUNDED'}]);
    assert.deepEqual((await database.query("SELECT payment_status,count(*)::int AS held FROM tickets WHERE order_id='GROUP-RESTORE' GROUP BY payment_status")).rows,[{payment_status:'REFUNDED',held:2}]);
    assert.deepEqual((await database.query("SELECT count(*)::int AS count FROM audit_logs WHERE entity_id='GROUP-RESTORE'")).rows,[{count:0}]);
    await database.exec("UPDATE ticket_inventory SET total_capacity=3 WHERE ticket_type='Group fixture'");
    await update();
    assert.deepEqual((await database.query("SELECT count(*)::int AS paid FROM tickets WHERE ticket_type='Group fixture' AND payment_status='PAID'")).rows,[{paid:3}]);
  } finally {
    await database.exec("DELETE FROM tickets WHERE ticket_type='Group fixture'; DELETE FROM orders WHERE id='GROUP-RESTORE'; DELETE FROM ticket_inventory WHERE ticket_type='Group fixture'");
  }
});

test('scanner denies unpaid/cancelled tickets and admits a paid ticket exactly once', async () => {
  const scan = async () => (await database.query<{result:{success:boolean;statusCode:number}}>('SELECT admin_check_in_ticket($1,$2,$3) AS result',[idA,adminId,'Local scanner'])).rows[0].result;
  await database.exec(`UPDATE orders SET payment_status='PENDING';`);
  assert.equal((await scan()).statusCode,403);
  await database.exec(`UPDATE orders SET payment_status='PAID'; UPDATE tickets SET status='CANCELLED' WHERE id='${idA}';`);
  assert.equal((await scan()).statusCode,403);
  await database.exec(`UPDATE tickets SET status='VALID' WHERE id='${idA}';`);
  const attempts = await Promise.all([scan(),scan()]);
  assert.equal(attempts.filter(row=>row.success).length,1);
  assert.equal(attempts.filter(row=>row.statusCode===409).length,1);
  assert.equal((await database.query<{count:number}>("SELECT count(*)::int AS count FROM audit_logs WHERE action='TICKET_CHECKED_IN'")).rows[0].count,1);
});

test('a failed scan audit rolls back admission and no browser role can invoke admin routines', async () => {
  await database.exec(`CREATE FUNCTION reject_scan_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;
    CREATE TRIGGER reject_scan_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_scan_audit();`);
  try { await assert.rejects(database.query('SELECT admin_check_in_ticket($1,$2,$3)',[idB,adminId,'Scanner'])); }
  finally { await database.exec('DROP TRIGGER reject_scan_audit ON audit_logs; DROP FUNCTION reject_scan_audit();'); }
  assert.equal((await database.query<{scan_status:string}>('SELECT scan_status FROM tickets WHERE id=$1',[idB])).rows[0].scan_status,'NOT_SCANNED');
  for (const role of ['anon','authenticated']) {
    await database.exec(`SET ROLE ${role}`);
    try {
      await assert.rejects(database.query('SELECT * FROM webhooks'));
      await assert.rejects(database.query('DELETE FROM event_schedule'));
      await assert.rejects(database.query('SELECT reorder_event_schedule($1::jsonb)',['[]']));
      await assert.rejects(database.query('SELECT admin_check_in_ticket($1,$2,$3)',[idA,adminId,'Scanner']));
      await assert.rejects(database.query('SELECT admin_set_order_payment($1,$2,$3,$4)',['ORD-LOCAL','PAID',adminId,'Reason']));
    } finally { await database.exec('RESET ROLE'); }
  }
});

test('least-privilege boundaries deny financial writes and applicant reads to unrelated roles', () => {
  for (const role of ['Content Manager','Communications Lead','Read-only Viewer','Check-in Scanner']) {
    for (const action of ['payment-status','promo-codes','invoices','ticket-inventory','audit-logs','organizer-registrations']) assert.equal(canAccessAdminApi(role,'DELETE',action),false,`${role}/${action}`);
  }
  assert.equal(canAccessAdminApi('Content Manager','GET','registrations'),false);
  assert.equal(canAccessAdminApi('Communications Lead','GET','registrations'),false);
  assert.equal(canAccessAdminRoute('Read-only Viewer','/admin/issue-ticket'),false);
  assert.equal(canAccessAdminRoute('Ticketing Manager','/admin/issue-ticket'),true);
  assert.equal(canAccessAdminRoute('Content Manager','/admin/site-settings'),true);
  assert.equal(canAccessAdminApi('Super Admin','GET','unknown'),false);
});

test('webhook validation excludes private, loopback, mapped and metadata addresses', () => {
  for (const address of ['127.0.0.1','10.1.2.3','169.254.169.254','172.16.0.1','192.168.0.1','100.64.0.1','::1','::ffff:127.0.0.1','fe80::1','fc00::1','2001:db8::1']) assert.equal(isPublicAddress(address),false,address);
  assert.equal(isPublicAddress('8.8.8.8'),true);
  assert.equal(isPublicAddress('2606:4700:4700::1111'),true);
  assert.equal(isPublicAddress('2001:4860:4860::8888'),true);
  for (const url of ['http://example.org','https://localhost','https://127.0.0.1','https://169.254.169.254','https://user:pass@example.org','https://example.org:8443','https://example.org#secret']) assert.throws(()=>parseWebhookUrl(url));
  assert.equal(parseWebhookUrl('https://example.org/hook').hostname,'example.org');
});

test('promo validation rejects invalid money, limits, dates and unsupported ticket classes', () => {
  const base={code:'local_27',discount_type:'percentage',discount_value:20,quantity_limit:null,max_uses_per_email:null};
  assert.equal(validatePromo(base).code,'LOCAL_27');
  for (const value of [{discount_value:101},{discount_value:-1},{quantity_limit:0},{max_uses_per_email:1.5},{start_at:'2027-02-01',end_at:'2027-01-01'},{allowed_ticket_types:['unknown']},{code:'x,or(id)'}]) assert.throws(()=>validatePromo({...base,...value}));
});

const tokenFor = (role='Super Admin',scope?:string,version=1) => jwt.sign({id:adminId,username:'ahmadnazertedxamman',role,sessionVersion:version,scope},process.env.JWT_SECRET!,{issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel',expiresIn:'5m'});
const request = (endpoint:string,method:string,body:unknown={},token=tokenFor()) => ({httpMethod:method,path:`/.netlify/functions/${endpoint}`,headers:{authorization:`Bearer ${token}`},queryStringParameters:{q:'Test'},body:JSON.stringify(body),isBase64Encoded:false});

test('new schedule/webhook endpoints reject revoked, setup-only and tampered sessions', async () => {
  const original=globalThis.fetch;
  let writes=0;
  globalThis.fetch=(async (input,init)=>{
    if (String(input).includes('/admin_users')) return Response.json({id:adminId,username:'ahmadnazertedxamman',role:'Super Admin',status:'active',session_version:1,totp_enabled:true});
    writes++; throw new Error('External writes must not happen');
  }) as typeof fetch;
  try {
    for (const endpoint of ['admin-schedule','admin-webhooks','sponsor-pipeline']) {
      const {handler}=await import(`../netlify/functions/${endpoint}`);
      for(const token of ['invalid',tokenFor('Super Admin','TOTP_SETUP'),tokenFor('Super Admin',undefined,2)]) {
        const result=await handler(request(endpoint,'POST',{},token),{});
        assert.ok([401,403].includes(result.statusCode),endpoint);
      }
    }
    assert.equal(writes,0);
  } finally {globalThis.fetch=original;}
});

test('admin delete paths target tickets and organizer registrations and only report confirmed deletion', async () => {
  const original=globalThis.fetch;const touched:string[]=[];
  globalThis.fetch=(async(input,init)=>{
    const url=String(input);const method=init?.method||'GET';
    if(url.includes('/admin_users')) return Response.json({id:adminId,username:'ahmadnazertedxamman',role:'Super Admin',status:'active',session_version:1,totp_enabled:true});
    if(url.includes('/audit_logs'))return Response.json(null);
    if(method==='DELETE'){touched.push(new URL(url).pathname);return Response.json({id:idA});}
    throw new Error('Unexpected request');
  }) as typeof fetch;
  try {
    const {handler}=await import('../netlify/functions/admin-api');
    for(const action of ['registrations','organizer-registrations']){
      const response=await handler(request(`admin-api/${action}/${idA}`,'DELETE') as never,{} as never,()=>{});
      assert.ok(response);assert.equal(response.statusCode,200);
    }
    assert.deepEqual(touched,['/rest/v1/tickets','/rest/v1/organizer_registrations']);
  } finally {globalThis.fetch=original;}
});

test('global search uses the ticket full_name column and never queries inaccessible tables', async () => {
  const original=globalThis.fetch;const tables:string[]=[];
  globalThis.fetch=(async input=>{
    const u=new URL(String(input));
    if(u.pathname.endsWith('/admin_users'))return Response.json({id:adminId,username:'ahmadnazertedxamman',role:'Ticketing Manager',status:'active',session_version:1,totp_enabled:true});
    tables.push(u.pathname);
    assert.equal(u.searchParams.get('select'),'id,full_name,email');
    assert.match(u.searchParams.get('or')||'',/full_name\.ilike/);
    return Response.json([{id:idA,full_name:'Test Attendee',email:'test@example.org'}]);
  }) as typeof fetch;
  try {
    const {handler}=await import('../netlify/functions/admin-api');
    const response=await handler(request('admin-api/global-search','GET',{},tokenFor('Ticketing Manager')) as never,{} as never,()=>{});
    assert.ok(response);assert.equal(response.statusCode,200);assert.equal(JSON.parse(response.body!).length,1);
    assert.deepEqual(tables,['/rest/v1/tickets']);
  } finally {globalThis.fetch=original;}
});


test('quick website controls only change their field and roll back if audit fails', async () => {
  const patch = (value: unknown) => database.query('SELECT admin_patch_site_setting($1::jsonb,$2)',[JSON.stringify(value),adminId]);
  await patch({status_speaker_nominations:'OPEN'});
  assert.equal((await database.query<{coming_soon_mode:boolean}>('SELECT coming_soon_mode FROM site_settings')).rows[0].coming_soon_mode,false);
  for(const value of [{},null,{status_speaker_nominations:null},{coming_soon_mode:'false'},{theme_name:'bad'},{coming_soon_mode:true,status_speaker_nominations:'CLOSED'}]) await assert.rejects(patch(value));
  await database.exec(`CREATE FUNCTION fail_settings_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;
    CREATE TRIGGER fail_settings_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_settings_audit();`);
  try { await assert.rejects(patch({coming_soon_mode:true})); }
  finally { await database.exec('DROP TRIGGER fail_settings_audit ON audit_logs; DROP FUNCTION fail_settings_audit();'); }
  assert.equal((await database.query<{coming_soon_mode:boolean}>('SELECT coming_soon_mode FROM site_settings')).rows[0].coming_soon_mode,false);
});

test('reports read past the Supabase row limit and never return partial data on failure', async () => {
  const rows=Array.from({length:2005},(_,id)=>({id}));
  const result=await readAllPages(async(from,to)=>({data:rows.slice(from,to+1),error:null}));
  assert.equal(result.data?.length,2005);
  const failure=await readAllPages(async(from,to)=>from===0?{data:rows.slice(from,to+1),error:null}:{data:null,error:{message:'unavailable'}});
  assert.equal(failure.data,null);assert.equal(failure.error?.message,'unavailable');
});

test('admin website settings persist volunteer status and door times; failed reads never return editable defaults', async () => {
  const original=globalThis.fetch;let saved:Record<string,unknown>={};let unavailable=false;
  globalThis.fetch=(async(input,init)=>{
    const url=String(input);
    if(url.includes('/admin_users'))return Response.json({id:adminId,username:'ahmadnazertedxamman',role:'Super Admin',status:'active',session_version:1,totp_enabled:true});
    if(url.includes('/page_controls'))return Response.json([]);
    if(url.includes('/audit_logs'))return Response.json(null);
    if(url.includes('/site_settings')){
      if(unavailable)return Response.json({message:'Unavailable'},{status:503});
      if(init?.method==='POST'){saved=JSON.parse(String(init.body));return Response.json(saved);}
      return Response.json({id:1,coming_soon_mode:false,doors_open:'12:00 PM',doors_close:'11:45 PM',status_volunteer_applications:'CLOSED'});
    }
    throw new Error('Unexpected external request');
  }) as typeof fetch;
  try {
    const {handler}=await import('../netlify/functions/site-settings');
    for(const themeName of ['To Be Announced','Theme To Be Announced','TBA','Beyond Why Coming Soon']){
      const rejected=await handler(request('site-settings','PUT',{conferenceDate:'2027-07-10',activeEdition:'2027',themeName,contactEmail:'local@example.org'}) as never,{} as never,()=>{});
      assert.ok(rejected);assert.equal(rejected.statusCode,400);assert.deepEqual(saved,{});
    }
    const staleDescription=await handler(request('site-settings','PUT',{conferenceDate:'2027-07-10',activeEdition:'2027',themeName:'BEYOND WHY',themeDetails:'The conference theme will be announced soon.',contactEmail:'local@example.org'}) as never,{} as never,()=>{});
    assert.ok(staleDescription);assert.equal(staleDescription.statusCode,400);assert.deepEqual(saved,{});
    const response=await handler(request('site-settings','PUT',{conferenceDate:'2027-07-10',themeName:'BEYOND WHY',contactEmail:'local@example.org',doorsOpen:'9:00 AM',doorsClose:'5:00 PM',statusVolunteerApplications:'OPEN'}) as never,{} as never,()=>{});
    assert.ok(response);assert.equal(response.statusCode,200);assert.equal(saved.doors_open,'9:00 AM');assert.equal(saved.doors_close,'5:00 PM');assert.equal(saved.status_volunteer_applications,'OPEN');
    unavailable=true;
    const failed=await handler(request('site-settings','GET') as never,{} as never,()=>{});
    assert.ok(failed);assert.equal(failed.statusCode,503);assert.equal(JSON.parse(failed.body!).settings,undefined);
  }finally{globalThis.fetch=original;}
});

test('quick intake endpoint accepts a validated PATCH and rejects malformed or ambiguous mutations',async()=>{
  const original=globalThis.fetch;const patches:unknown[]=[];
  globalThis.fetch=(async(input,init)=>{
    const url=String(input);
    if(url.includes('/admin_users'))return Response.json({id:adminId,username:'ahmadnazertedxamman',role:'Super Admin',status:'active',session_version:1,totp_enabled:true});
    if(url.includes('/rpc/admin_patch_site_setting')){patches.push(JSON.parse(String(init?.body)));return Response.json({id:1,status_speaker_nominations:'OPEN'});}
    throw new Error('Unexpected external request');
  }) as typeof fetch;
  try {
    const {handler}=await import('../netlify/functions/site-settings');
    const response=await handler(request('site-settings','PATCH',{statusSpeakerNominations:'OPEN'}) as never,{} as never,()=>{});
    assert.ok(response);assert.equal(response.statusCode,200);assert.deepEqual(patches,[{p_patch:{status_speaker_nominations:'OPEN'},p_admin_id:adminId}]);
    for(const body of [{statusSpeakerNominations:'INVALID'},{comingSoonMode:true,statusSpeakerNominations:'OPEN'},[]]){
      const rejected=await handler(request('site-settings','PATCH',body) as never,{} as never,()=>{});assert.ok(rejected);assert.equal(rejected.statusCode,400);
    }
    assert.equal(patches.length,1);
  }finally{globalThis.fetch=original;}
});
