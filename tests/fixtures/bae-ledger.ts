import { readFile } from 'node:fs/promises';
import type { PGlite } from '@electric-sql/pglite';

/** Minimal pre-bank ticket schema. Both real settlement migrations execute on PostgreSQL. */
export async function createBaeLedger(db: PGlite) {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE public.payment_sessions(
      session_id text UNIQUE, status text, consumed_by_order text, expected_amount numeric,
      currency text, quantity int, payment_method text, ticket_type text,
      consumed_at timestamptz, expires_at timestamptz DEFAULT now()+interval '30 minutes',
      created_at timestamptz DEFAULT now(), bank_token_hash text, client_ip text, promo_code_id uuid
    );
    CREATE TABLE public.orders(id text PRIMARY KEY,payment_status text,payment_method text,net_amount numeric,
      ticket_qty integer,payment_reference text,paid_at timestamptz,currency text DEFAULT 'JOD');
    CREATE TABLE public.tickets(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id text,email text,status text,
      payment_status text,issue_type text,ticket_type text);
    CREATE TABLE public.audit_logs(action text,entity_type text,entity_id text,reason text,old_value_json jsonb,new_value_json jsonb);
    CREATE TABLE public.email_delivery_batches(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_key uuid UNIQUE,
      requested_by uuid,fingerprint text,subject text,email_type text,payload jsonb,
      CONSTRAINT email_batches_actor_required CHECK(requested_by IS NOT NULL OR email_type='SPONSOR_CALL_CONFIRMATION'));
    CREATE TABLE public.email_delivery_jobs(batch_id uuid REFERENCES public.email_delivery_batches(id),recipient text,context jsonb);
  `);
  for (const file of ['setup_db_phase69_bank_payments.sql','setup_db_phase70_bae_confirmation.sql']) {
    await db.exec(await readFile(new URL('../../'+file,import.meta.url),'utf8'));
  }
}
