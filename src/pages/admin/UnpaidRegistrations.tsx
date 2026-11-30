import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Download, RefreshCw, Search } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import { TICKET_TIERS } from '../../config/tickets';
import { adminFetch } from '../../utils/admin-fetch';
import { canAccessAdminApi } from '../../utils/admin-permissions';
import { filterUnpaidOrders, groupUnpaidOrders, unpaidReviewStatus } from '../../utils/unpaid-orders';
import type { UnpaidOrder } from '../../utils/unpaid-orders';

const formatTime = (date: string | null) => date
  ? new Date(date).toLocaleString('en-GB', { timeZone: 'Asia/Amman', dateStyle: 'medium', timeStyle: 'short' }) : '';
const countTickets = (count: number) => `${count} ${count === 1 ? 'ticket' : 'tickets'}`;

export default function UnpaidRegistrations() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<UnpaidOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [processing, setProcessing] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const currentRead = useRef<AbortController | null>(null);
  const pendingAction = useRef(false);
  const canUpdate = Boolean(user && canAccessAdminApi(user.role, 'PUT', 'unpaid-payment-status', user.pageAccess));
  const fetchOrders = useCallback(async () => {
    currentRead.current?.abort();
    const controller = new AbortController();
    currentRead.current = controller;
    setLoading(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/unpaid-registrations', {
        headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
      });
      if (!response.ok) throw new Error('Unable to load unpaid orders.');
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('Unable to load unpaid orders.');
      const next = groupUnpaidOrders(rows);
      if (!controller.signal.aborted) { setOrders(next); setError(''); }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load unpaid orders.');
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }, [token]);

  useEffect(() => {
    void fetchOrders();
    return () => currentRead.current?.abort();
  }, [fetchOrders]);

  const updateOrder = async (order: UnpaidOrder, status: 'PAID' | 'VOIDED') => {
    if (!canUpdate || error || loading || pendingAction.current) return;
    const note = notes[order.reference]?.trim();
    if (!note) { showToast('Enter a reconciliation note for this order.', 'warning'); return; }
    const action = status === 'PAID' ? 'Mark paid' : 'Void';
    if (!window.confirm(`${action} for order ${order.reference} (${order.amount.toFixed(3)} JOD)? This applies to every ticket in the order.`)) return;
    pendingAction.current = true;
    setProcessing(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/unpaid-payment-status', {
        method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.reference, newStatus: status, adminNote: note }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to update this order.');
      if (result.id !== order.reference || result.payment_status !== status) throw new Error('Refresh and check the saved payment status.');
      setOrders(previous => previous.filter(item => item.reference !== order.reference));
      setNotes(previous => { const next = { ...previous }; delete next[order.reference]; return next; });
      showToast(status === 'PAID' ? 'Order marked paid.' : 'Order voided.', 'success');
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : 'Unable to confirm the payment update. Refresh to check the order.', 'error');
    } finally {
      await fetchOrders();
      pendingAction.current = false;
      setProcessing(false);
    }
  };

  const now = Date.now();
  const filtered = filterUnpaidOrders(orders, search, filterType, filterStatus, now);
  const matchingTickets = filtered.reduce((count, order) => count + order.shown.length, 0);
  const exportUnpaid = async () => {
    try {
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      const summary = workbook.addWorksheet('Orders');
      summary.columns = [
        { header: 'Order reference', key: 'id', width: 32 }, { header: 'Order total (JOD)', key: 'amount', width: 20 },
        { header: 'Listed tickets in order', key: 'tickets', width: 24 }, { header: 'Matching tickets', key: 'matching', width: 20 },
      ];
      summary.getColumn('amount').numFmt = '#,##0.000';
      const attendees = workbook.addWorksheet('Unpaid Registrations');
      attendees.columns = [
        { header: 'Order reference', key: 'id', width: 32 }, { header: 'Name', key: 'name', width: 30 },
        { header: 'Email', key: 'email', width: 35 }, { header: 'Phone', key: 'phone', width: 20 },
        { header: 'Ticket type', key: 'type', width: 25 }, { header: 'Payment status', key: 'status', width: 18 },
        { header: 'Review group', key: 'group', width: 18 }, { header: 'Registered (Amman)', key: 'date', width: 24 },
        { header: 'Promo code', key: 'promo', width: 18 },
      ];
      for (const order of filtered) {
        summary.addRow({ id: order.reference, amount: order.amount, tickets: order.tickets.length, matching: order.shown.length });
        for (const row of order.shown) attendees.addRow({
          id: order.reference, name: row.full_name, email: row.email, phone: row.phone_number, type: row.ticket_type,
          status: row.orders.payment_status || 'UNPAID', group: unpaidReviewStatus(row, now),
          date: formatTime(row.created_at), promo: row.orders.promo_codes?.code || '',
        });
      }
      const bytes = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const link = document.createElement('a');
      link.href = url; link.download = `TEDxAmman_Unpaid_${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch { showToast('The Excel file could not be created. Please try again.', 'error'); }
  };

  return <section className="space-y-5" aria-labelledby="unpaid-orders-title">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 id="unpaid-orders-title" className="flex items-center gap-2 text-2xl font-bold text-white"><CreditCard aria-hidden="true" size={22} className="text-ted-red"/>Unpaid &amp; abandoned</h2>
        {(!loading || orders.length > 0) && !error && <p className="mt-1 text-sm text-zinc-400" role="status">{filtered.length} {filtered.length === 1 ? 'order' : 'orders'} · {countTickets(matchingTickets)} shown</p>}</div>
      <div className="flex gap-2">
        <button type="button" className="ops-button" onClick={() => void fetchOrders()} disabled={loading || processing}><RefreshCw aria-hidden="true" size={14} className={loading ? 'animate-spin' : ''}/>Refresh</button>
        <button type="button" className="ops-button" disabled={loading || Boolean(error) || !filtered.length} onClick={() => void exportUnpaid()}><Download aria-hidden="true" size={14}/>Export</button>
      </div>
    </header>
    {error && <p role="alert" className="ops-error"><AlertCircle aria-hidden="true" size={15} className="mr-2 inline"/>{error}{orders.length > 0 && ' Showing the last successful result.'}</p>}
    <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-zinc-900 p-3 sm:flex-row">
      <label className="relative min-w-0 flex-1"><Search aria-hidden="true" size={15} className="absolute left-3 top-3.5 text-zinc-500"/>
        <span className="sr-only">Search order reference or attendee details</span>
        <input type="search" className="ops-search !pl-10" placeholder="Order reference, name, email or phone" value={search} onChange={event => setSearch(event.target.value)}/></label>
      <select className="ops-search !w-auto min-w-0" aria-label="Ticket type" value={filterType} onChange={event => setFilterType(event.target.value)}>
        <option value="ALL">All ticket types</option>{TICKET_TIERS.map(tier => <option key={tier.name}>{tier.name}</option>)}
      </select>
      <select className="ops-search !w-auto min-w-0" aria-label="Review group" value={filterStatus} onChange={event => setFilterStatus(event.target.value)}>
        <option value="ALL">All review groups</option><option value="AWAITING">Awaiting (first 4h)</option><option value="PENDING">Pending (4–48h)</option>
        <option value="ABANDONED">Over 48h or abandoned</option><option value="FAILED">Failed</option>
      </select>
    </div>
    {loading && !orders.length ? <p className="ops-empty" role="status">Loading unpaid orders…</p>
      : !filtered.length && !error ? <p className="ops-empty">{orders.length ? 'No orders match these filters.' : 'No unpaid registrations found.'}</p> : null}
    {filtered.map(order => <article key={order.reference} aria-label={'Order ' + order.reference} className="ops-panel space-y-4">
      <div className="flex flex-wrap justify-between gap-3">
        <div className="min-w-0"><p>Order reference</p><h3 className="break-all font-mono text-zinc-100">{order.reference}</h3></div>
        <div><p>Order total</p><strong className="text-lg tabular-nums text-zinc-100">{order.amount.toFixed(3)} JOD</strong></div>
      </div>
      <div><p className="mb-2">{order.tickets.length === order.shown.length ? countTickets(order.tickets.length) : `${order.shown.length} of ${countTickets(order.tickets.length)} shown`}</p>
        <ul className="divide-y divide-white/10 border-y border-white/10">{order.shown.map(row => <li key={row.id} className="flex flex-wrap justify-between gap-1.5 py-2 text-xs text-zinc-400">
          <div className="min-w-0 break-words"><b className="text-zinc-200">{row.full_name}</b><div className="break-all">{row.email}{row.phone_number && ' · ' + row.phone_number}</div></div>
          <div className="min-w-0"><span>{row.ticket_type} · {(row.orders.payment_status || 'UNPAID').toUpperCase()}</span>
            {row.created_at && <div>{formatTime(row.created_at)} Amman</div>}{row.orders.promo_codes?.code && <div>Promo {row.orders.promo_codes.code}</div>}</div>
        </li>)}</ul></div>
      {canUpdate && <div className="space-y-2">
        <p>Payment changes apply to every ticket in this order.</p>
        <label className="ops-field">Reconciliation note<input type="text" maxLength={2000} placeholder="Record the payment reference or reason for voiding" value={notes[order.reference] || ''} onChange={event => setNotes({ ...notes, [order.reference]: event.target.value })}/></label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="ops-button ops-button-primary" disabled={loading || processing || Boolean(error) || !notes[order.reference]?.trim()} onClick={() => void updateOrder(order, 'PAID')}><CheckCircle2 size={14} aria-hidden="true"/>Mark paid</button>
          <button type="button" className="ops-button" disabled={loading || processing || Boolean(error) || !notes[order.reference]?.trim()} onClick={() => void updateOrder(order, 'VOIDED')}>Void order</button>
        </div>
      </div>}
    </article>)}
  </section>;
}
