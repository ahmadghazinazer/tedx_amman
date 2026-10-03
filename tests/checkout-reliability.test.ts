import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { assertTicketAvailability } from '../netlify/shared/ticket-availability';
import type { SupabaseClient } from '@supabase/supabase-js';

const db = new PGlite();
before(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE site_settings(id INT,coming_soon_mode BOOLEAN,status_ticket_sales TEXT);
    INSERT INTO site_settings VALUES(1,false,'OPEN');
    CREATE TABLE ticket_inventory(ticket_type TEXT PRIMARY KEY,total_capacity INT,reserved INT DEFAULT 0,visibility TEXT DEFAULT 'public',status TEXT DEFAULT 'active',start_at TIMESTAMPTZ,end_at TIMESTAMPTZ);
    INSERT INTO ticket_inventory(ticket_type,total_capacity) VALUES('Class C Maxima',3);
    CREATE TABLE promo_codes(id UUID PRIMARY KEY,status TEXT DEFAULT 'active',start_at TIMESTAMPTZ,end_at TIMESTAMPTZ,discount_type TEXT,discount_value NUMERIC,current_uses INT DEFAULT 0,quantity_used INT DEFAULT 0,max_uses INT,quantity_limit INT,max_uses_per_email INT,allowed_ticket_types JSONB);
    CREATE TABLE orders(id TEXT PRIMARY KEY,buyer_name TEXT NOT NULL,buyer_email TEXT NOT NULL,buyer_phone TEXT,ticket_qty INT,base_cost NUMERIC,promo_code_id UUID REFERENCES promo_codes(id),discount_amount NUMERIC,service_charge NUMERIC,net_amount NUMERIC,payment_method TEXT,payment_status TEXT,cliq_alias TEXT,delivery_address TEXT,notes TEXT,paid_at TIMESTAMPTZ);
    CREATE TABLE tickets(id UUID PRIMARY KEY,full_name TEXT NOT NULL,email TEXT NOT NULL,phone_number TEXT,sex TEXT,age INT,ticket_type TEXT,status TEXT,order_id TEXT REFERENCES orders(id),payment_status TEXT,issue_type TEXT,price_original NUMERIC,final_amount NUMERIC);
    CREATE TABLE payment_sessions(session_id TEXT PRIMARY KEY,status TEXT,expires_at TIMESTAMPTZ,expected_amount NUMERIC,ticket_type TEXT,quantity INT,payment_method TEXT,promo_code_id UUID,consumed_at TIMESTAMPTZ,consumed_by_order TEXT);
    CREATE TABLE audit_logs(action TEXT,entity_type TEXT,entity_id TEXT,new_value_json JSONB,reason TEXT);`);
  await db.exec(await readFile('setup_db_phase28_checkout_reliability.sql','utf8'));
});
after(async()=>db.close());
const fixture = (overrides: Record<string, unknown>={}) => {
  const id='ORD-'+randomUUID();
  return {order:{id,buyer_name:'Local buyer',buyer_email:'local@example.org',buyer_phone:'0790000000',ticket_qty:1,base_cost:40,discount_amount:0,service_charge:0.64,net_amount:40.64,payment_method:'cliq',payment_status:'PENDING',...overrides}, tickets:[{id:randomUUID(),full_name:'Local buyer',email:'local@example.org',ticket_type:'Class C Maxima',status:'VALID',order_id:id,payment_status:'PENDING',price_original:40,final_amount:40.64}]};
};
const create = (value:ReturnType<typeof fixture>, session:string|null=null) => db.query('SELECT create_public_ticket_order($1::jsonb,$2::jsonb,$3)',[JSON.stringify(value.order),JSON.stringify(value.tickets),session]);
const reset = async()=>db.exec("TRUNCATE tickets,orders,promo_codes,payment_sessions,audit_logs; UPDATE ticket_inventory SET total_capacity=3,reserved=0,visibility='public',status='active',start_at=NULL,end_at=NULL; UPDATE site_settings SET coming_soon_mode=false,status_ticket_sales='OPEN';");

test('public checkout respects sales mode, visibility, dates and capacity under competing purchases',async()=>{
  await reset();
  for(const change of ["UPDATE site_settings SET status_ticket_sales='COMING_SOON'","UPDATE site_settings SET coming_soon_mode=true","UPDATE ticket_inventory SET visibility='hidden'","UPDATE ticket_inventory SET status='closed'","UPDATE ticket_inventory SET start_at=now()+interval '1 day'"]){
    await db.exec(change); await assert.rejects(create(fixture())); await reset();
  }
  await db.exec('UPDATE ticket_inventory SET total_capacity=1');
  const results=await Promise.allSettled([create(fixture()),create(fixture())]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1,JSON.stringify(results.filter(r=>r.status==='rejected').map(r=>r.reason.message)));
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM tickets')).rows[0].count,1);
  const availability=(await db.query<{value:{inventory:Array<{remaining:number}>}}>('SELECT public_ticket_availability() AS value')).rows[0].value;
  assert.equal(availability.inventory[0].remaining,0);
});

test('ticket or audit failure rolls back the order, inventory, promo usage and gateway session',async()=>{
  await reset();const promo=randomUUID();
  await db.query("INSERT INTO promo_codes(id,discount_type,discount_value,quantity_limit) VALUES($1,'fixed',5,1)",[promo]);
  await db.exec("INSERT INTO payment_sessions(session_id,status,expires_at,expected_amount,ticket_type,quantity,payment_method,promo_code_id) SELECT 'PS-LOCAL','PENDING',now()+interval '1 hour',35.64,'Class C Maxima',1,'credit_card',id FROM promo_codes");
  const value=fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64,payment_method:'credit_card'});
  value.tickets[0].full_name=null as unknown as string;
  await assert.rejects(create(value,'PS-LOCAL'));
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM orders')).rows[0].count,0);
  assert.equal((await db.query<{current_uses:number}>('SELECT current_uses FROM promo_codes')).rows[0].current_uses,0);
  assert.equal((await db.query<{status:string}>('SELECT status FROM payment_sessions')).rows[0].status,'PENDING');
  value.tickets[0].full_name='Local buyer';
  await db.exec(`CREATE FUNCTION fail_checkout_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit failure'; END $$;
    CREATE TRIGGER fail_checkout_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_checkout_audit();`);
  try { await assert.rejects(create(value,'PS-LOCAL')); }
  finally { await db.exec('DROP TRIGGER fail_checkout_audit ON audit_logs; DROP FUNCTION fail_checkout_audit();'); }
  assert.equal((await db.query<{status:string}>('SELECT status FROM payment_sessions')).rows[0].status,'PENDING');
  await create(value,'PS-LOCAL');
  assert.equal((await db.query<{status:string}>('SELECT status FROM payment_sessions')).rows[0].status,'COMPLETED');
  assert.equal((await db.query<{payment_status:string}>('SELECT payment_status FROM orders')).rows[0].payment_status,'PENDING');
  await assert.rejects(create(fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64,payment_method:'credit_card'}),'PS-LOCAL'));
});

test('concurrent promo uses enforce a single total use and per-email restrictions',async()=>{
  await reset();const promo=randomUUID();
  await db.query("INSERT INTO promo_codes(id,discount_type,discount_value,quantity_limit,max_uses_per_email,allowed_ticket_types) VALUES($1,'fixed',5,1,1,'[\"Class C Maxima\"]')",[promo]);
  const results=await Promise.allSettled([create(fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64})),create(fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64}))]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1,JSON.stringify(results.filter(r=>r.status==='rejected').map(r=>r.reason.message)));
  assert.equal((await db.query<{current_uses:number}>('SELECT current_uses FROM promo_codes')).rows[0].current_uses,1);
  await db.exec('UPDATE promo_codes SET quantity_limit=10');
  await assert.rejects(create(fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64})));
});

test('browser database identities cannot bypass checkout enforcement',async()=>{
  for(const role of ['anon','authenticated']){
    await db.exec(`SET ROLE ${role}`);
    try { await assert.rejects(create(fixture())); await assert.rejects(db.query('SELECT public_ticket_availability()')); }
    finally { await db.exec('RESET ROLE'); }
  }
});

test('availability checks fail closed without storage and reject hidden, sold-out and closed sales',async()=>{
  const fake=(data:unknown,error:unknown=null)=>({rpc:async()=>({data,error})}) as unknown as SupabaseClient;
  await assert.rejects(assertTicketAvailability(fake(null,{}),'Class C Maxima',1),{statusCode:503});
  await assert.rejects(assertTicketAvailability(fake({salesOpen:false,inventory:[]}),'Class C Maxima',1),{statusCode:409});
  await assert.rejects(assertTicketAvailability(fake({salesOpen:true,inventory:[]}),'Class C Maxima',1),{statusCode:409});
  await assert.rejects(assertTicketAvailability(fake({salesOpen:true,inventory:[{name:'Class C Maxima',status:'active',available:true,remaining:1}]}),'Class C Maxima',2),{statusCode:409});
});

test('a gateway session cannot be reused or consumed by changed pricing or expired checkout',async()=>{
  await reset();
  await db.exec("INSERT INTO payment_sessions(session_id,status,expires_at,expected_amount,ticket_type,quantity,payment_method) VALUES('PS-ONCE','PENDING',now()+interval '1 hour',40.64,'Class C Maxima',1,'credit_card')");
  await assert.rejects(create(fixture({payment_method:'credit_card',net_amount:41.64}),'PS-ONCE'));
  await db.exec("UPDATE payment_sessions SET expires_at=now()-interval '1 second'");
  await assert.rejects(create(fixture({payment_method:'credit_card'}),'PS-ONCE'));
  await db.exec("UPDATE payment_sessions SET expires_at=now()+interval '1 hour'");
  await create(fixture({payment_method:'credit_card'}),'PS-ONCE');
  await assert.rejects(create(fixture({payment_method:'credit_card'}),'PS-ONCE'));
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM orders')).rows[0].count,1);
});
