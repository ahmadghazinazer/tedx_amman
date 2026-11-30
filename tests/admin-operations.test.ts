import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {operationsDate,taskInput} from '../netlify/shared/operations-input';
import {ammanDate,taskOverdue} from '../src/utils/admin-operations';
import {canAccessAdminRoute,rolePages} from '../src/utils/admin-permissions';
import {monitoredService} from '../netlify/shared/service-health';
import type {SupabaseClient} from '@supabase/supabase-js';
const uid=randomUUID;
async function fixture(){
 const db=new PGlite();
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
 CREATE TABLE admin_users(id uuid PRIMARY KEY,username text,display_name text,role text,status text,page_access text[]);
 CREATE TABLE audit_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),admin_id uuid,action text,entity_type text,entity_id text,reason text,new_value_json jsonb,created_at timestamptz DEFAULT now());
 CREATE TABLE contact_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text);
 CREATE TABLE orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),payment_status text,is_voided boolean);
 CREATE TABLE interview_candidates(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),decision_status text);
 CREATE TABLE organizer_registrations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),review_status text);
 CREATE TABLE speaker_nominations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),status text);
 CREATE TABLE page_controls(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),display_name text,state text);
 CREATE TABLE site_settings(id integer PRIMARY KEY,theme_name text,status_ticket_sales text,status_speaker_nominations text,status_sponsorships text);
 CREATE TABLE event_schedule(id uuid PRIMARY KEY DEFAULT gen_random_uuid());
 CREATE TABLE team_reminder_rules(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text,enabled boolean,minimum_age_days int,daily_limit int,max_reminders int,last_run_at timestamptz,last_result jsonb);`);
 await db.exec(readFileSync('setup_db_phase26_sponsor_pipeline.sql','utf8'));
 await db.exec(readFileSync('setup_db_phase18_email_jobs.sql','utf8'));
 await db.exec("ALTER TABLE email_delivery_jobs ADD COLUMN context jsonb NOT NULL DEFAULT '{}';ALTER TABLE email_delivery_jobs ADD COLUMN payload jsonb;");
 await db.exec(readFileSync('setup_db_phase35_sponsor_call_requests.sql','utf8'));
 await db.exec('GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO service_role;');
 await db.exec(readFileSync('setup_db_phase37_admin_operations.sql','utf8'));
 await db.exec(readFileSync('setup_db_phase38_sponsor_followups.sql','utf8'));
 const admin=uid(),comms=uid(),tickets=uid(),content=uid(),viewer=uid(),restricted=uid(),inactive=uid();
 for(const [id,role,pages,status] of [[admin,'Super Admin',null,'active'],[comms,'Communications Lead',null,'active'],[tickets,'Ticketing Manager',null,'active'],[content,'Content Manager',null,'active'],[viewer,'Read-only Viewer',null,'active'],[restricted,'Communications Lead',['/admin/tasks'],'active'],[inactive,'Super Admin',null,'disabled']] as const)await db.query('INSERT INTO admin_users VALUES($1,$2,$2,$3,$4,$5)',[id,role,role,status,pages]);
 const rpc=async<T=Record<string,unknown>>(sql:string,args:unknown[]) => (await db.query<{r:T}>(`SELECT ${sql} r`,args)).rows[0].r;
 const save=(actor=admin,id=uid(),version=0,category='tickets',status='todo',owner:string|null=null,title='Check opening readiness',due:string|null=null,description='Define the next action')=>rpc('admin_save_task($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[actor,id,version,title,description,category,status,'normal',owner,due]);
 const report=(actor=admin,status='all',category='',search='',offset=0,mine=false)=>rpc<{items:{id:string;version:number;status:string}[];total:number;owners:{id:string}[];writable:boolean;summary:{open:number;overdue:number;mine:number}}>('admin_task_report($1,$2,$3,$4,$5,$6)',[actor,search,status,category,offset,mine]);
 return {db,admin,comms,tickets,content,viewer,restricted,inactive,rpc,save,report};
}
test('dates are validated safely and overdue work follows the Amman calendar',()=>{
 assert.equal(operationsDate('2028-02-29'),'2028-02-29');assert.equal(operationsDate(''),null);
 for(const value of ['2027-02-29','2026-99-99','2101-01-01','2026-10-9',{},'2026-10-09T00:00:00Z'])assert.throws(()=>operationsDate(value),/valid date/);
 assert.equal(ammanDate(new Date('2026-10-08T22:00:00Z')),'2026-10-09');
 assert.equal(taskOverdue({status:'done',due_date:'2020-01-01'} as never),false);
 assert.throws(()=>taskInput({id:uid(),title:'Safe',category:'website',status:'todo',priority:'normal',version:1.1}),/version/);
 for(const role of ['Super Admin','Ticketing Manager','Communications Lead','Content Manager','Read-only Viewer'])assert.ok(rolePages(role).includes('/admin/tasks'));
 assert.equal(canAccessAdminRoute('Communications Lead','/admin/tasks',[]),false);assert.equal(canAccessAdminRoute('Check-in Scanner','/admin/operations'),false);
});
test('task writes enforce grants and categories, retry once, detect stale edits, and audit atomically',async()=>{
 const {db,admin,comms,tickets,content,viewer,restricted,inactive,save,report,rpc}=await fixture();
 try{
  const id=uid();await save(admin,id,0,'tickets','todo',tickets,'Ready admission desk','2020-01-01');
  await save(comms,uid(),0,'partnerships','blocked',comms);await save(content,uid(),0,'website');
  await db.exec('SET ROLE service_role');
  const replay=await save(admin,id,0,'tickets','todo',tickets,'Ready admission desk','2020-01-01');assert.equal(replay.version,1);
  assert.equal((await report(viewer)).total,1);assert.equal((await report(viewer)).writable,false);
  assert.equal((await report(tickets,'overdue')).summary.overdue,1);assert.equal((await report(tickets,'active','', '',0,true)).total,1);
  assert.equal((await report(comms)).total,1);assert.equal((await report(restricted)).total,1);
  assert.ok(!(await report(comms)).owners.some(o=>o.id===tickets));
  await assert.rejects(()=>save(viewer),/Forbidden/);await assert.rejects(()=>save(inactive),/Forbidden/);
  await assert.rejects(()=>save(comms,id,1,'partnerships'),/Forbidden/);
  await assert.rejects(()=>save(admin,uid(),0,'tickets','todo',comms),/Owner/);
  const update=await save(tickets,id,1,'tickets','done',tickets,'Ready admission desk','2020-01-01');assert.equal(update.version,2);assert.ok(update.completed_at);
  assert.equal((await save(tickets,id,1,'tickets','done',tickets,'Ready admission desk','2020-01-01')).version,2);
  await assert.rejects(()=>save(tickets,id,1,'tickets','blocked',tickets),/changed/);
  const reopened=await save(tickets,id,2,'tickets','in_progress',tickets,'Ready admission desk','2020-01-01');assert.equal(reopened.completed_at,null);
  assert.equal((await report(admin,'all','',"%_'" )).total,0);
  const activity=await rpc<unknown[]>('admin_task_activity($1,$2)',[tickets,id]);assert.equal(activity.length,3);
  await assert.rejects(()=>rpc('admin_task_activity($1,$2)',[comms,id]),/Forbidden/);
  await db.exec('RESET ROLE;CREATE FUNCTION reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION \'Audit unavailable\';END $$;CREATE TRIGGER reject_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_audit();SET ROLE service_role;');
  const rollback=uid();await assert.rejects(()=>save(admin,rollback),/Audit unavailable/);assert.equal((await db.query('SELECT id FROM admin_tasks WHERE id=$1',[rollback])).rows.length,0);
  await assert.rejects(()=>save(tickets,id,3,'tickets','blocked',tickets),/Audit unavailable/);assert.equal((await db.query<{version:number}>('SELECT version FROM admin_tasks WHERE id=$1',[id])).rows[0].version,3);
  await db.exec('RESET ROLE;DROP TRIGGER reject_audit ON audit_logs;');
  for(const role of ['anon','authenticated']){await db.exec(`SET ROLE ${role}`);await assert.rejects(()=>db.query('SELECT * FROM admin_tasks'),/permission denied/);await assert.rejects(()=>report(admin),/permission denied/);await assert.rejects(()=>save(admin),/permission denied/);await db.exec('RESET ROLE');}
 }finally{await db.close();}
});
test('sponsor workflow assigns, converts once, audits, detects stale writes and respects page grants',async()=>{
 const {db,admin,comms,restricted,rpc}=await fixture();
 try{
 const request=uid();await rpc('submit_sponsor_call_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',[request,'a'.repeat(64),'Synthetic Name','+962790000000','sponsor@example.test','Example Partner','Director','Interested in community partnerships',uid(),'Confirmation',{version:1,ciphertext:'synthetic',iv:'synthetic',tag:'synthetic'}]);
 await db.exec('SET ROLE service_role');
 const follow=(version=1,convert=false,status='contacted')=>rpc('admin_update_sponsor_call($1,$2,$3,$4,$5,$6,$7,$8)',[comms,request,version,status,comms,'2020-01-01','Call next week',convert]);
 await assert.rejects(()=>rpc('admin_call_workflow_report($1)',[restricted]),/Forbidden/);
 await follow();assert.equal((await rpc<{summary:{overdue:number}}>('admin_call_workflow_report($1)',[comms])).summary.overdue,1);
 const converted=await follow(2,true);assert.ok(converted.pipelineId);assert.equal((await follow(2,true)).replayed,true);
 assert.equal((await db.query('SELECT * FROM sponsor_pipeline')).rows.length,1);
 await assert.rejects(()=>follow(2,false,'closed'),/changed/);
 const fields={company_name:'Another Example',industry:'Learning',contact_name:'Synthetic',contact_email:'partner@example.test',stage:'lead',expected_value:1200,confidence_percentage:50,notes:''},id=uid();
 const deal=(version=0,patch:Record<string,unknown>=fields)=>rpc('admin_save_sponsor_deal($1,$2,$3,$4)',[admin,id,version,patch]);
 assert.equal((await deal()).version,1);assert.equal((await deal()).version,1);
 assert.equal((await deal(1,{stage:'pitched'})).version,2);assert.equal((await deal(1,{stage:'pitched'})).version,2);
 await assert.rejects(()=>deal(1,{stage:'negotiating'}),/changed/);
 await assert.rejects(()=>deal(2,{stage:'invalid'}),/check constraint/);
 assert.equal((await db.query<{n:number}>('SELECT count(*)::int n FROM audit_logs WHERE action LIKE \'SPONSOR_DEAL_%\'')).rows[0].n,2);
 await db.exec('RESET ROLE;CREATE FUNCTION reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION \'Audit unavailable\';END $$;CREATE TRIGGER reject_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_audit();SET ROLE service_role;');
 await assert.rejects(()=>deal(2,{stage:'closed_won'}),/Audit unavailable/);assert.equal((await db.query<{version:number}>('SELECT version FROM sponsor_pipeline WHERE id=$1',[id])).rows[0].version,2);
 await assert.rejects(()=>follow(3,false,'closed'),/Audit unavailable/);assert.equal((await db.query<{version:number}>('SELECT version FROM sponsor_call_requests WHERE id=$1',[request])).rows[0].version,3);
 await db.exec('RESET ROLE;DROP TRIGGER reject_audit ON audit_logs;');
 for(const role of ['anon','authenticated']){await db.exec(`SET ROLE ${role}`);await assert.rejects(()=>rpc('admin_call_workflow_report($1)',[admin]),/permission denied/);await assert.rejects(()=>deal(),/permission denied/);await db.exec('RESET ROLE');}
 }finally{await db.close();}
});
test('snapshots restrict counts by current grants and telemetry cannot regress to an older run',async()=>{
 const {db,admin,comms,tickets,viewer,restricted,rpc}=await fixture();
 try{
 await db.exec("INSERT INTO contact_messages(status) VALUES('new');INSERT INTO orders(payment_status,is_voided) VALUES('pending',false),('pending',true);INSERT INTO interview_candidates(decision_status) VALUES('pending');INSERT INTO page_controls(display_name,state) VALUES('Speakers','live');INSERT INTO site_settings VALUES(1,'BEYOND WHY','COMING_SOON','OPEN','OPEN');INSERT INTO event_schedule DEFAULT VALUES;");
 type Snapshot={signals:{key:string;count:number}[];health:{run_id:string;status:string}[];queue:unknown;readiness:unknown[]};
 const snap=(actor=admin)=>rpc<Snapshot>('admin_operations_snapshot($1)',[actor]);
 assert.ok((await snap(admin)).signals.some(s=>s.key==='payments'&&s.count===1));
 assert.deepEqual((await snap(comms)).signals.map(s=>s.key),['calls','call-overdue','contacts']);assert.equal((await snap(comms)).queue,null);
 assert.deepEqual((await snap(viewer)).signals.map(s=>s.key),['payments']);assert.equal((await snap(tickets)).readiness.length,0);
 await assert.rejects(()=>snap(restricted),/Forbidden/);
 const first=uid(),second=uid();const telemetry=(id:string,start:string,status:string)=>rpc('record_admin_service_run($1,$2,$3,$4,$5)',['email-dispatch',id,start,status,2]);
 await telemetry(first,'2026-10-09T10:00:00Z','running');await telemetry(second,'2026-10-09T10:01:00Z','running');await telemetry(first,'2026-10-09T10:00:00Z','failed');
 assert.equal((await snap()).health[0].run_id,second);await telemetry(second,'2026-10-09T10:01:00Z','succeeded');await telemetry(second,'2026-10-09T10:01:00Z','running');assert.equal((await snap()).health[0].status,'succeeded');
 await db.exec('SET ROLE anon');await assert.rejects(()=>snap(admin),/permission denied/);await assert.rejects(()=>telemetry(uid(),'2026-10-09T10:02:00Z','running'),/permission denied/);
 }finally{await db.close();}
});
test('worker telemetry preserves outcomes and records failures without message contents',async()=>{
 const statuses:string[]=[];const db={rpc:(_n:string,p:{p_status:string})=>{statuses.push(p.p_status);return {abortSignal:async()=>({error:null})};}} as unknown as SupabaseClient;
 assert.equal(await monitoredService(db,'email-dispatch',async()=>4),4);assert.deepEqual(statuses,['running','succeeded']);statuses.length=0;
 const failure=new Error('Synthetic SMTP failure');await assert.rejects(()=>monitoredService(db,'team-reminders',async()=>{throw failure;}),e=>e===failure);assert.deepEqual(statuses,['running','failed']);
 const warn=console.warn;console.warn=()=>{};try{assert.equal(await monitoredService({rpc:()=>{throw Error('Telemetry unavailable');}} as unknown as SupabaseClient,'email-dispatch',async()=>2),2);}finally{console.warn=warn;}
});
test('operations and follow-up APIs recheck active sessions and page grants before mutations',async()=>{
 process.env.SUPABASE_URL='https://synthetic.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='synthetic-service-key';process.env.JWT_SECRET='local-test-secret';
 const jwt=(await import('jsonwebtoken')).default;
 const {handler:operations}=await import('../netlify/functions/admin-operations');const {handler:calls}=await import('../netlify/functions/admin-sponsor-call-requests');
 const id=uid(),role='Communications Lead',username='local.communications';
 const current={id,role,username,status:'active',session_version:1,totp_enabled:true,page_access:null as string[]|null}; let rpcCalls=0;
 const token=jwt.sign({id,username,role,sessionVersion:1},process.env.JWT_SECRET,{algorithm:'HS256',issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel'});
 const original=globalThis.fetch;
 globalThis.fetch=async(url)=>{const href=String(url);if(href.includes('/rest/v1/admin_users'))return new Response(JSON.stringify(current),{headers:{'Content-Type':'application/json'}});if(href.includes('/rest/v1/rpc/')){rpcCalls++;return new Response(JSON.stringify({code:'40001',message:'Changed by another administrator'}),{status:409,headers:{'Content-Type':'application/json'}});}throw new Error('Unexpected test request');};
 const invoke=async(handler:typeof operations,method:string,query:Record<string,string>,body?:unknown,authorization=`Bearer ${token}`)=>await handler({httpMethod:method,headers:{authorization},queryStringParameters:query,body:body?JSON.stringify(body):null,isBase64Encoded:false} as never,{} as never,()=>{}) as {statusCode:number;body:string};
 try{
  assert.equal((await invoke(operations,'GET',{},undefined,'')).statusCode,401);assert.equal(rpcCalls,0);
  current.page_access=[];assert.equal((await invoke(operations,'GET',{view:'tasks'})).statusCode,403);assert.equal(rpcCalls,0);
  current.page_access=['/admin/tasks'];assert.equal((await invoke(operations,'POST',{view:'tasks'},{id:uid(),version:0,title:'Synthetic',description:'',category:'partnerships',status:'todo',priority:'normal',dueDate:'2026-99-99'})).statusCode,400);assert.equal(rpcCalls,0);
  current.session_version=2;assert.equal((await invoke(operations,'GET',{view:'tasks'})).statusCode,401);current.session_version=1;
  current.totp_enabled=false;assert.equal((await invoke(operations,'GET',{view:'tasks'})).statusCode,403);current.totp_enabled=true;
  current.page_access=['/admin/sponsor-call-requests'];assert.equal((await invoke(calls,'PATCH',{}, {id:uid(),version:1,status:'contacted',ownerId:'',dueDate:'',notes:'',convert:true})).statusCode,403);assert.equal(rpcCalls,0);
  current.page_access=null;assert.equal((await invoke(calls,'PATCH',{}, {id:uid(),version:1,status:'contacted',ownerId:'',dueDate:'',notes:'',convert:false})).statusCode,409);assert.equal(rpcCalls,1);
  assert.equal((await invoke(operations,'POST',{view:'tasks'},{id:uid(),version:1,title:'Synthetic',description:'',category:'partnerships',status:'todo',priority:'normal',dueDate:''})).statusCode,409);
  assert.equal((await invoke(operations,'DELETE',{})).statusCode,405);
 }finally{globalThis.fetch=original;}
});

test('the dashboard counts the unpaid workspace rows and respects its page grant', async (t) => {
  process.env.SUPABASE_URL = 'https://synthetic.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-service-key';
  process.env.JWT_SECRET = 'local-test-secret';
  const { handler } = await import('../netlify/functions/admin-operations');
  const jwt = (await import('jsonwebtoken')).default;
  const user = {
    id: uid(), username: 'local.ticketing', role: 'Ticketing Manager', status: 'active',
    session_version: 1, totp_enabled: true, page_access: ['/admin', '/admin/unpaid'],
  };
  const authorization = 'Bearer ' + jwt.sign(
    { id: user.id, username: user.username, role: user.role, sessionVersion: 1 }, process.env.JWT_SECRET,
    { algorithm: 'HS256', issuer: 'TEDxAmman-admin', audience: 'TEDxAmman-admin-panel' }
  );
  const snapshot = async () => {
    const result = await handler({ httpMethod: 'GET', headers: { authorization } } as never, {} as never, () => {}) as { statusCode: number; body: string };
    return { status: result.statusCode, data: JSON.parse(result.body) };
  };
  const other = { key: 'files', count: 2 };
  const payment = { key: 'payments', count: 19, path: '/admin/unpaid' };
  const tasks = { open: 7, mine: 2, overdue: 1, blocked: 0 };
  let signals = [other, payment];
  let snapshotStatus = 200;
  let contentRange: string | null = '0-2/3';
  let countRequests = 0;
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.pathname === '/rest/v1/admin_users') return Response.json(user);
    if (url.pathname === '/rest/v1/rpc/admin_operations_snapshot') return Response.json({ signals, tasks }, { status: snapshotStatus });
    assert.equal(url.pathname, '/rest/v1/admin_unpaid_registrations');
    assert.equal(init?.method, 'HEAD');
    assert.equal(url.searchParams.get('select'), 'id');
    assert.match(new Headers(init?.headers).get('Prefer') || '', /count=exact/);
    countRequests++;
    return new Response(null, { headers: contentRange === null ? {} : { 'Content-Range': contentRange } });
  });
  let result = await snapshot();
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.signals, [other, { ...payment, count: 3, title: 'Unpaid registrations to review' }]);
  assert.deepEqual(result.data.unavailableSignals, []);
  contentRange = '*/0';
  assert.equal((await snapshot()).data.signals[1].count, 0);
  contentRange = null;
  result = await snapshot();
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.signals, [other]);
  assert.deepEqual(result.data.tasks, tasks);
  assert.deepEqual(result.data.unavailableSignals, ['payments']);
  user.page_access = ['/admin'];
  result = await snapshot();
  assert.deepEqual(result.data.signals, [other]);
  assert.deepEqual(result.data.unavailableSignals, []);
  user.page_access = ['/admin', '/admin/unpaid'];
  signals = [other];
  result = await snapshot();
  assert.deepEqual(result.data.signals, [other]);
  assert.deepEqual(result.data.unavailableSignals, []);
  snapshotStatus = 503;
  assert.equal((await snapshot()).status, 503);
  assert.equal(countRequests, 3);
});

test('telemetry request timeout is bounded and never prevents the worker result',async()=>{
 const {createClient}=await import('@supabase/supabase-js');let aborted=0,ran=false;
 const db=createClient('https://synthetic.supabase.co','synthetic-service-key',{db:{retry:false},global:{fetch:async(_input,init)=>new Promise<Response>((_resolve,reject)=>{const signal=init?.signal;if(!signal)throw Error('Telemetry must have a timeout signal');signal.addEventListener('abort',()=>{aborted++;reject(signal.reason);},{once:true});})}});
 const warn=console.warn;console.warn=()=>{};const begin=Date.now();const keepAlive=setInterval(()=>{},100);
 try{assert.equal(await monitoredService(db,'email-dispatch',async()=>{ran=true;return 3;}),3);assert.equal(ran,true);assert.equal(aborted,2);assert.ok(Date.now()-begin<5000);}finally{clearInterval(keepAlive);console.warn=warn;}
});
