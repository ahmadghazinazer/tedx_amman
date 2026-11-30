import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createClient } from '@supabase/supabase-js';
import { processEmailJob, type EmailDeliveryJob } from '../netlify/shared/email-jobs';
import type { SendEmailOptions, SendEmailResult } from '../netlify/shared/email-utils';

const attendee = 'guest@example.test';
const orderId = 'ORD-SYNTHETIC';
const ticketId = '8dd9255b-ba3f-4ef8-a4ec-45d5fff9d8d3';
const paidTicket = {
  id: ticketId, order_id: orderId, email: attendee, full_name: 'Synthetic <Guest>',
  ticket_number: 'TKT-SYNTHETIC-1', ticket_type: 'Class C Maxima', final_amount: 40.49,
  status: 'VALID', issue_type: 'purchased', payment_status: 'PAID',
  'orders.payment_status': 'PAID', 'orders.payment_method': 'credit_card',
};

const job: EmailDeliveryJob = {
  id: 'b2fa2708-9a0c-42c5-b029-a9de2e3daafc', batch_id: 'e2bdc8c6-0bca-4d7d-8a39-7b6efae93e94',
  lease_token: '5731f4fd-afa7-4ab9-af86-5a6cbc6c1f07', attempts: 1, recipient: attendee,
  context: {kind: 'BAE_PAID_TICKET', orderId, ticketId},
};

async function deliver(ticket: typeof paidTicket, sendResult?: SendEmailResult) {
  const mail: SendEmailOptions[] = [];
  const finished: {p_status: string; p_lease: string; p_id: string}[] = [];
  const db = createClient('https://db.example.test', 'fixture', {
    global: { fetch: async (input, init) => {
      const { pathname, searchParams } = new URL(input instanceof Request ? input.url : input);
      if (pathname.endsWith('/email_delivery_batches')) return Response.json({email_type: 'BAE_PAID_TICKET'});
      if (pathname.endsWith('/tickets')) {
        for (const [field, condition] of searchParams) {
          if (field === 'select') continue;
          const actual = String(ticket[field as keyof typeof ticket]);
          const matches = condition.startsWith('eq.') ? condition.slice(3) === actual :
            condition.startsWith('in.(') && condition.slice(4, -1).split(',').includes(actual);
          if (!matches) return Response.json([]);
        }
        return Response.json([ticket]);
      }
      assert.ok(pathname.endsWith('/rpc/finish_email_job'), pathname);
      finished.push(JSON.parse(String(init?.body)));
      return Response.json(true);
    }},
  });
  const state = await processEmailJob(db, job, async message => {
    mail.push(message);
    return sendResult ?? { success: true, deliveryStatus: 'SENT', attempts: 1 };
  });
  assert.equal(finished.length, 1);
  assert.equal(finished[0].p_id, job.id);
  assert.equal(finished[0].p_lease, job.lease_token);
  assert.equal(finished[0].p_status, state);
  return { state, mail };
}

test('the paid-ticket worker sends one QR ticket PDF to the checkout recipient', async () => {
  const {state, mail} = await deliver(paidTicket);
  assert.equal(state, 'SENT');
  assert.equal(mail.length, 1);
  const [message] = mail;
  assert.equal(message.to, attendee);
  assert.equal(message.skipBcc, true);
  assert.equal(message.bcc, undefined);
  assert.equal(message.cc, undefined);
  assert.equal(message.messageId, `<${job.id}@tedxamman.org>`);
  assert.match(message.html, /Synthetic &lt;Guest&gt;/);
  assert.equal(message.attachments?.length, 1);
  const [pdf] = message.attachments!;
  assert.equal(pdf.contentType, 'application/pdf');
  assert.ok(Buffer.isBuffer(pdf.content));
  assert.equal(pdf.content.subarray(0, 5).toString(), '%PDF-');
  assert.match(pdf.content.toString('latin1'), /\/Subtype \/Image/);
});

test('refunded orders, invalid tickets, and recipient changes skip delivery', async () => {
  for (const change of [
    { 'orders.payment_status': 'REFUNDED' }, { payment_status: 'REFUNDED' }, { status: 'USED' },
    { issue_type: 'invitation' }, { 'orders.payment_method': 'etihad' },
    { email: 'updated@example.test' }, { order_id: 'ORD-DIFFERENT' }, { id: 'different-ticket' },
  ]) {
    const {state, mail} = await deliver({...paidTicket, ...change});
    assert.equal(state, 'SKIPPED', JSON.stringify(change));
    assert.equal(mail.length, 0);
  }
});

test('an ambiguous SMTP handoff receives one send attempt and is finalized for review', async () => {
  const {state, mail} = await deliver(paidTicket, {success: false, deliveryStatus: 'FAILED', attempts: 1, retryable: true, uncertain: true});
  assert.equal(mail.length, 1);
  assert.equal(mail[0].retries, 1);
  assert.equal(state, 'REVIEW');
});

test('duplicate dispatches cannot claim a leased, sent, or uncertain ticket email again', async () => {
  const db = new PGlite();
  try {
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    await db.exec(await readFile(new URL('../setup_db_phase18_email_jobs.sql', import.meta.url), 'utf8'));
    await db.query(`INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type)
      VALUES($1,gen_random_uuid(),gen_random_uuid(),'fixture','Ticket','BAE_PAID_TICKET')`, [job.batch_id]);
    await db.query(`INSERT INTO email_delivery_jobs(batch_id,recipient) VALUES ($1,$2),($1,$3)`,
      [job.batch_id, attendee, 'buyer@example.test']);
    const claim = () => db.query<{id: string; lease_token: string}>('SELECT id,lease_token FROM claim_email_jobs()');
    const {rows} = await claim();
    assert.equal(rows.length, 2);
    assert.equal((await claim()).rows.length, 0);
    for (const [index, leased] of rows.entries()) {
      const status = index === 0 ? 'REVIEW' : 'SENT';
      const finish = () => db.query<{ok: boolean}>('SELECT finish_email_job($1,$2,$3) AS ok',
        [leased.id, leased.lease_token, status]);
      assert.equal((await finish()).rows[0].ok, true);
      assert.equal((await finish()).rows[0].ok, false);
    }
    await db.exec("UPDATE email_delivery_jobs SET claimed_at=now()-interval '1 hour'");
    assert.equal((await claim()).rows.length, 0);
  } finally {
    await db.close();
  }
});

test('a paid admission PDF fails before delivery when its QR cannot be embedded', async () => {
  const { generateReceiptPDF } = await import('../netlify/functions/admin-issue-ticket');
  await assert.rejects(generateReceiptPDF({}, [], paidTicket.ticket_type, 1, orderId,
    [{dbTicket: paidTicket, base64Data: ''}], false, null, {requireQr: true}), /Admission QR/);
});
