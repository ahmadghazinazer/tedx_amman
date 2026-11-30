import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { registrationOrders, collectedFromOrders, paymentStatus } from '../src/utils/registration-orders';
import { formatJod } from '../src/utils/jod';
import { invoicePricing } from '../netlify/shared/invoice-pricing';

test('a group booking contributes its full payment once even when only one attendee matches', () => {
  const group = { id:'group', net_amount:'80.835', payment_status:'PAID' };
  const attendees = [
    { orders:group }, { order_id:'group', orders:group },
    { orders:{id:'refund', payment_status:'REFUNDED', net_amount:10} },
    { orders:{id:'free', payment_status:'WAIVED', net_amount:30} },
    { orders:{id:'other', payment_status:'PAID', net_amount:0.001} },
    { issue_type:'gifted' },
  ];
  const all = registrationOrders(attendees, attendees);
  assert.equal(all.length, 4);
  assert.deepEqual(all[0], { id:'group', order:group, matched:2, attendees:2 });
  assert.equal(collectedFromOrders(all), 80.836);
  const filtered = registrationOrders(attendees, [attendees[0]]);
  assert.deepEqual(filtered[0], { id:'group', order:group, matched:1, attendees:2 });
  assert.equal(collectedFromOrders(filtered), 80.835);
  assert.equal(collectedFromOrders(registrationOrders(attendees, [])), 0);
  assert.equal(paymentStatus(attendees[5]), 'WAIVED');
  assert.equal(paymentStatus({payment_status:'PENDING'}), 'PENDING');
});

test('invoice totals preserve JOD fils across unit prices, tax, discounts and formatting', () => {
  const lines = [{description:'Seats', qty:2, unitPrice:'40.501', total:81.002}];
  const invoice = {line_items:lines, subtotal:81.002, discount_amount:0.170, tax_amount:0.003, amount:80.835};
  const result = invoicePricing(invoice);
  assert.equal(result.amount, 80.835);
  assert.equal(result.line_items[0].unitPrice, 40.501);
  assert.equal(formatJod(result.amount), '80.835');
  assert.equal(formatJod(40), '40.000');
  assert.equal(invoicePricing({amount:'80.835'}).subtotal, 80.835);
  assert.throws(() => invoicePricing({...invoice, amount:80.84}), /must agree/);
  assert.throws(() => invoicePricing({...invoice, discount_amount:0.1704}), /three decimal places/);
  assert.throws(() => invoicePricing({...invoice, line_items:[{...lines[0], total:81.1}]}), /line total/);
});

test('invoice migration preserves old values and their whole-number range, then stores individual fils', async () => {
  const db = new PGlite();
  try {
    await db.exec('CREATE TABLE invoices (amount numeric, subtotal numeric(10,2), discount_amount numeric(10,2), tax_amount numeric(10,2)); INSERT INTO invoices VALUES (99999999.99,99999999.99,0.10,0.10)');
    const migration = await readFile('setup_db_phase68_invoice_precision.sql', 'utf8');
    await db.exec(migration);
    await db.exec(migration);
    await db.exec('INSERT INTO invoices VALUES (80.835,81.002,0.170,0.003)');
    assert.deepEqual((await db.query('SELECT subtotal::text, discount_amount::text, tax_amount::text FROM invoices ORDER BY subtotal DESC')).rows, [
      {subtotal:'99999999.990', discount_amount:'0.100', tax_amount:'0.100'},
      {subtotal:'81.002', discount_amount:'0.170', tax_amount:'0.003'},
    ]);
  } finally { await db.close(); }
});
