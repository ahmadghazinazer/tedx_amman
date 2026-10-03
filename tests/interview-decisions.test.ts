import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('phase 20 queues large-round invitations idempotently and invalidates stale decision email',async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE admin_users(id uuid PRIMARY KEY);
      CREATE TABLE invitation_tokens(
        id uuid PRIMARY KEY,token_hash char(64) UNIQUE NOT NULL,token_last4 char(4) NOT NULL,
        token_type text NOT NULL,label text NOT NULL,invitee_name text,invitee_email text,notes text,
        status text NOT NULL DEFAULT 'active',max_uses integer NOT NULL DEFAULT 1,use_count integer NOT NULL DEFAULT 0,
        expires_at timestamptz,created_by_admin_id uuid REFERENCES admin_users(id),metadata jsonb NOT NULL DEFAULT '{}',
        revoked_at timestamptz,revoked_by_admin_id uuid,revocation_reason text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now()
      );
      CREATE TABLE interview_slots(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),datetime timestamptz NOT NULL,duration_minutes integer NOT NULL,
        meet_link text NOT NULL,label text,status text NOT NULL DEFAULT 'available',booked_by_name text,booked_by_email text,
        booked_at timestamptz,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now()
      );
    `);
    await db.exec(readFileSync(new URL('../setup_db_phase18_email_jobs.sql',import.meta.url),'utf8'));
    await db.exec(readFileSync(new URL('../setup_db_phase20_interview_decisions.sql',import.meta.url),'utf8'));
    const admin=randomUUID(),batch=randomUUID(),request=randomUUID(),token=randomUUID(),candidate=randomUUID(),job=randomUUID();
    await db.query('INSERT INTO admin_users(id) VALUES($1)',[admin]);
    const round=(await db.query<{id:string}>("SELECT id FROM interview_rounds WHERE name='2027 Team Recruitment'")).rows[0].id;
    const otherRound=randomUUID(),otherToken=randomUUID();
    await db.query("INSERT INTO interview_rounds(id,name,status) VALUES($1,'Earlier Recruitment Round','active')",[otherRound]);
    await db.query(`INSERT INTO invitation_tokens(
      id,token_hash,token_last4,token_type,label,invitee_name,invitee_email,status,
      max_uses,use_count,created_by_admin_id,interview_round_id
    ) VALUES($1,$2,'WXYZ','interview','Earlier interview','Candidate One','candidate@example.org','active',1,0,$3,$4)`,
    [otherToken,'b'.repeat(64),admin,otherRound]);
    const jobs=[{id:job,tokenId:token,candidateId:candidate,name:'Candidate One',recipient:'candidate@example.org',tokenHash:'a'.repeat(64),tokenLast4:'ABCD',expiresAt:'',payload:{version:1,ciphertext:'cipher',iv:'iv',tag:'tag'}}];
    const enqueue=()=>db.query<{result:{count:number;replayed:boolean}}>('SELECT enqueue_interview_invitation_batch($1,$2,$3,$4,$5,$6,$7::jsonb) AS result',[batch,request,admin,'stable-file-hash',round,'Interview invitation',JSON.stringify(jobs)]);
    assert.equal((await enqueue()).rows[0].result.count,1);
    assert.equal((await enqueue()).rows[0].result.replayed,true);
    assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM interview_candidates')).rows[0].count,1);
    assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM email_delivery_jobs')).rows[0].count,1);
    assert.equal((await db.query<{status:string}>('SELECT status FROM invitation_tokens WHERE id=$1',[otherToken])).rows[0].status,'active');

    const candidateId=(await db.query<{id:string}>('SELECT id FROM interview_candidates')).rows[0].id;
    await db.query('SELECT apply_interview_decisions($1,$2::jsonb)',[admin,JSON.stringify([{candidateId,status:'approved',notes:'Strong interview'}])]);
    assert.equal((await db.query<{decision_status:string}>('SELECT decision_status FROM interview_candidates WHERE id=$1',[candidateId])).rows[0].decision_status,'approved');

    const decisionBatch=randomUUID(),decisionJob=randomUUID();
    await db.query('SELECT enqueue_personalized_email_batch($1,$2,$3,$4,$5,$6,$7::jsonb)',[
      decisionBatch,randomUUID(),admin,'decision-hash','Welcome','INTERVIEW_ACCEPTED',JSON.stringify([{id:decisionJob,recipient:'candidate@example.org',payload:{version:1,ciphertext:'cipher',iv:'iv',tag:'tag'},context:{kind:'INTERVIEW_DECISION',candidateId,decisionStatus:'approved'}}]),
    ]);
    assert.equal((await db.query<{notification_status:string}>('SELECT notification_status FROM interview_candidates WHERE id=$1',[candidateId])).rows[0].notification_status,'queued');
    await db.query('SELECT apply_interview_decisions($1,$2::jsonb)',[admin,JSON.stringify([{candidateId,status:'refused',notes:'Different final decision'}])]);
    const changed=(await db.query<{decision_status:string;notification_job_id:string|null}>('SELECT decision_status,notification_job_id FROM interview_candidates WHERE id=$1',[candidateId])).rows[0];
    assert.equal(changed.decision_status,'refused');
    assert.equal(changed.notification_job_id,null);
  } finally { await db.close(); }
});
