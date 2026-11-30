export interface UnpaidTicket {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  ticket_type: string;
  created_at: string | null;
  orders: {
    id: string;
    net_amount: number | string;
    payment_status: string | null;
    promo_codes?: { code: string } | null;
  };
}

export interface UnpaidOrder {
  reference: string;
  amount: number;
  tickets: UnpaidTicket[];
}

export function groupUnpaidOrders(tickets: UnpaidTicket[]): UnpaidOrder[] {
  const orders = new Map<string, UnpaidOrder>();
  for (const ticket of tickets) {
    const reference = ticket.orders?.id;
    const amount = Number(ticket.orders?.net_amount);
    if (typeof reference !== 'string' || !reference.trim() || !Number.isFinite(amount) || amount <= 0) {
      throw new Error('An unpaid order is missing its reference or amount. Refresh before reconciling it.');
    }
    const order = orders.get(reference);
    if (!order) orders.set(reference, { reference, amount, tickets: [ticket] });
    else {
      if (amount !== order.amount) throw new Error('The order totals changed during loading. Refresh before reconciling.');
      order.tickets.push(ticket);
    }
  }
  return [...orders.values()];
}

export function unpaidReviewStatus(ticket: UnpaidTicket, now: number) {
  const status = ticket.orders.payment_status?.toUpperCase();
  const hours = ticket.created_at ? (now - Date.parse(ticket.created_at)) / 3600000 : 0;
  if (status === 'FAILED') return 'FAILED';
  if (status === 'ABANDONED' || hours > 48) return 'ABANDONED';
  return hours > 4 ? 'PENDING' : 'AWAITING';
}

export function filterUnpaidOrders(orders: UnpaidOrder[], search: string, type: string, status: string, now = Date.now()) {
  const query = search.trim().toLowerCase();
  return orders.flatMap(order => {
    const referenceMatch = order.reference.toLowerCase().includes(query);
    const shown = order.tickets.filter(ticket =>
      (type === 'ALL' || ticket.ticket_type === type)
      && (status === 'ALL' || unpaidReviewStatus(ticket, now) === status)
      && (referenceMatch || [ticket.full_name, ticket.email, ticket.phone_number].some(value => value?.toLowerCase().includes(query))));
    return shown.length ? [{ ...order, shown }] : [];
  });
}
