import { jodFils } from './jod';

interface Order {
  id?: string;
  payment_status?: string;
  payment_method?: string;
  net_amount?: number | string | null;
  base_cost?: number | string | null;
  discount_amount?: number | string | null;
  service_charge?: number | string | null;
  promo_codes?: { code?: string } | null;
}
interface Registration {
  order_id?: string | null;
  orders?: Order | null;
  payment_status?: string | null;
  issue_type?: string | null;
}

export function paymentStatus(ticket: Registration) {
  const stored = ticket.orders?.payment_status || ticket.payment_status;
  if (stored) return stored.toUpperCase();
  if (['gifted', 'complimentary', 'speaker_guest', 'staff_team', 'sponsor_allocation'].includes(ticket.issue_type || '')) return 'WAIVED';
  return Number(ticket.orders?.net_amount) > 0 ? 'UNPAID' : 'UNKNOWN';
}

export function isUnpaidStatus(status: string) {
  return ['UNPAID', 'PENDING', 'FAILED', 'ABANDONED'].includes(status);
}

export function registrationOrders(all: Registration[], matching: Registration[]) {
  const count = new Map<string, number>();
  for (const ticket of all) {
    const id = ticket.orders?.id || ticket.order_id;
    if (id) count.set(id, (count.get(id) || 0) + 1);
  }
  const orders = new Map<string, { id: string; order: Order; matched: number; attendees: number }>();
  for (const ticket of matching) {
    const id = ticket.orders?.id || ticket.order_id;
    if (!id || !ticket.orders) continue;
    const existing = orders.get(id);
    if (existing) existing.matched++;
    else orders.set(id, { id, order: { ...ticket.orders, payment_status: paymentStatus(ticket) }, matched: 1, attendees: count.get(id) || 1 });
  }
  return [...orders.values()];
}

export function collectedFromOrders(orders: ReturnType<typeof registrationOrders>) {
  return orders.reduce((total, row) => row.order.payment_status === 'PAID' ? total + jodFils(row.order.net_amount || 0) : total, 0) / 1000;
}
