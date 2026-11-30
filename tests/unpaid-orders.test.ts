import test from 'node:test';
import assert from 'node:assert/strict';
import { filterUnpaidOrders, groupUnpaidOrders, unpaidReviewStatus } from '../src/utils/unpaid-orders';
import type { UnpaidTicket } from '../src/utils/unpaid-orders';

const now = Date.parse('2026-11-18T12:00:00Z');
function ticket(id: string, name: string, reference = 'ORD-2027-123456789', amount = '80.835'): UnpaidTicket {
  return { id, full_name: name, email: id + '@example.test', phone_number: null, ticket_type: 'Class C Maxima',
    created_at: '2026-11-18T10:00:00Z', orders: { id: reference, net_amount: amount, payment_status: 'PENDING' } };
}

test('reconciliation groups full order references and retains one three-decimal total per order', () => {
  const orders = groupUnpaidOrders([ticket('A','First'),ticket('B','Second'),ticket('C','Third','ORD-OTHER','77.100')]);
  assert.equal(orders.length, 2);
  const [order] = filterUnpaidOrders(orders,'  2027-123456789 ','ALL','ALL',now);
  assert.equal(order.reference, 'ORD-2027-123456789');
  assert.equal(order.amount.toFixed(3), '80.835');
  assert.equal(order.tickets.length, 2); assert.equal(order.shown.length, 2);
  const [single] = filterUnpaidOrders(orders,'b@example','Class C Maxima','AWAITING',now);
  assert.equal(single.tickets.length,2); assert.equal(single.shown.length,1);
  assert.equal(single.amount,80.835);
  assert.deepEqual(filterUnpaidOrders(orders,'First','other','ALL',now),[]);
});

test('reconciliation keeps failed and overdue review filters and rejects missing or conflicting totals', () => {
  const failed = ticket('A','Failed'); failed.orders.payment_status='failed';
  const old = ticket('B','Aged'); old.created_at='2026-11-10T00:00:00Z';
  assert.equal(unpaidReviewStatus(failed,now),'FAILED');
  assert.equal(unpaidReviewStatus(old,now),'ABANDONED');
  assert.equal(filterUnpaidOrders(groupUnpaidOrders([failed,old]),'','ALL','FAILED',now)[0].shown.length,1);
  assert.throws(()=>groupUnpaidOrders([ticket('A','Bad','','4')]));
  assert.throws(()=>groupUnpaidOrders([ticket('A','Bad','ORD-A','n/a')]));
  assert.throws(()=>groupUnpaidOrders([ticket('A','One'),ticket('B','Two','ORD-2027-123456789','10')]));
});
