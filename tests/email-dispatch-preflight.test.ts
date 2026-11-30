import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('idle preparation preserves housekeeping and eligibility without leasing or retrying messages', async () => {
  const db=new PGlite();
  try {
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
    await db.exec(readFileSync(new URL('../setup_db_phase18_email_jobs.sql',import.meta.url),'utf8'));
    // Phase 33's secret purge is tested against its full schema in team-onboarding.test.ts.
    await db.exec(`CREATE TABLE purge_calls(n integer); INSERT INTO purge_calls VALUES(0);
      CREATE FUNCTION public.purge_team_onboarding_secrets() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER AS $$
      BEGIN UPDATE public.purge_calls SET n=n+1; RETURN 0; END $$;
      REVOKE ALL ON FUNCTION public.purge_team_onboarding_secrets() FROM PUBLIC,anon,authenticated;
      GRANT EXECUTE ON FUNCTION public.purge_team_onboarding_secrets() TO service_role;`);
    await db.exec(readFileSync(new URL('../setup_db_phase41_email_dispatch_preflight.sql',import.meta.url),'utf8'));
    const batch=async(age=0)=>{
      const id=randomUUID();
      await db.query(`INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload,created_at)
        VALUES($1,$2,$3,'fixture','Fixture','TEST','{}',now()-make_interval(days=>$4))`,[id,randomUUID(),randomUUID(),age]);
      return id;
    };
    const job=async(batchId:string,status='QUEUED',next=0,claimed:number|null=null)=>{
      const id=randomUUID();
      await db.query(`INSERT INTO email_delivery_jobs(id,batch_id,recipient,status,next_attempt_at,claimed_at,lease_token)
        VALUES($1,$2,'fixture@example.test',$3,now()+make_interval(secs=>$4),
        CASE WHEN $5::integer IS NULL THEN NULL ELSE now()-make_interval(secs=>$5) END,
        CASE WHEN $3='SENDING' THEN gen_random_uuid() ELSE NULL END)`,[id,batchId,status,next,claimed]);
      return id;
    };
    const prepare=async()=> (await db.query<{ready:boolean}>('SELECT prepare_email_dispatch() ready')).rows[0].ready;
    await db.exec('SET ROLE service_role');
    assert.equal(await prepare(),false);
    await db.exec('RESET ROLE');
    assert.equal((await db.query<{n:number}>('SELECT n FROM purge_calls')).rows[0].n,1);

    const due=await job(await batch());
    const future=await job(await batch(),'QUEUED',3600);
    const stale=await job(await batch(),'SENDING',0,180);
    const activeBatch=await batch(31),active=await job(activeBatch,'SENDING',0,20);
    const expiredBatch=await batch(31),expired=await job(expiredBatch,'QUEUED',3600);
    const sentBatch=await batch(31);await job(sentBatch,'SENT');
    await db.exec('SET ROLE service_role');
    assert.equal(await prepare(),true);
    assert.equal(await prepare(),true,'Preparation must not consume a send slot or lease');
    const rows=(await db.query<{id:string;status:string;attempts:number;lease_token:string|null}>('SELECT id,status,attempts,lease_token FROM email_delivery_jobs')).rows;
    const byId=(id:string)=>rows.find(row=>row.id===id)!;
    assert.deepEqual([byId(due).status,byId(due).attempts,byId(due).lease_token],['QUEUED',0,null]);
    assert.equal(byId(future).status,'QUEUED');
    assert.equal(byId(stale).status,'REVIEW');
    assert.equal(byId(active).status,'SENDING');
    assert.equal(byId(expired).status,'FAILED');
    const payload=async(id:string)=>(await db.query<{payload:unknown}>('SELECT payload FROM email_delivery_batches WHERE id=$1',[id])).rows[0].payload;
    assert.equal(await payload(expiredBatch),null);
    assert.equal(await payload(sentBatch),null);
    assert.deepEqual(await payload(activeBatch),{},'Do not erase a currently sending message');

    await db.query("UPDATE email_delivery_jobs SET next_attempt_at=now()+interval '1 hour' WHERE id=$1",[due]);
    assert.equal(await prepare(),false,'Future work does not need SMTP');
    await db.query('UPDATE email_delivery_jobs SET next_attempt_at=now(),attempts=5 WHERE id=$1',[due]);
    assert.equal(await prepare(),false,'Exhausted attempts do not need SMTP');
    await db.query('UPDATE email_delivery_jobs SET attempts=0 WHERE id=$1',[due]);
    for(let i=0;i<2;i++)await job(await batch(),'SENT',0,20);
    assert.equal(await prepare(),false,'Active plus recent leases enforce the existing three-per-minute cap');
    await db.exec("UPDATE email_delivery_jobs SET claimed_at=now()-interval '61 seconds' WHERE claimed_at IS NOT NULL AND status<>'REVIEW'");
    assert.equal(await prepare(),true);
    const leased=(await db.query<{id:string}>('SELECT * FROM claim_email_jobs()')).rows;
    assert.deepEqual(leased.map(row=>row.id),[due]);
    assert.equal(await prepare(),false,'Already leased work must not be offered again');

    for(const role of ['anon','authenticated']){
      await db.exec(`RESET ROLE; SET ROLE ${role}`);
      await assert.rejects(prepare,/permission denied/);
    }
  } finally {await db.close();}
});
