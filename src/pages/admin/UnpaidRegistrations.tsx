import { adminFetch } from '../../utils/admin-fetch';
import React, { useEffect, useState, useCallback } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { CreditCard, AlertCircle, CheckCircle2, Search, Download, Clock, RefreshCw, Ticket } from 'lucide-react';
import { TICKET_TIERS } from '../../config/tickets';
import { useToast } from '../../components/Toast';

export default function UnpaidRegistrations() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [unpaid, setUnpaid] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchUnpaid = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/registrations', { headers: { 'Authorization': `Bearer ${token}` } });
      if (!response.ok) throw new Error('Failed to fetch registrations');
      const data = await response.json();
      const unpaidOrders = (data || []).filter((reg: any) => {
        const ps = reg.orders?.payment_status || reg.payment_status || '';
        const amount = Number(reg.orders?.net_amount) || 0;
        const issueType = reg.issue_type || '';

        // Exclude paid, waived, and gifted tickets entirely
        if (ps === 'PAID' || ps === 'WAIVED') return false;
        if (['gifted', 'complimentary', 'speaker_guest', 'staff_team', 'sponsor_allocation'].includes(issueType)) return false;
        // Exclude zero-amount orders (they should be waived)
        if (amount <= 0) return false;

        return true;
      });
      setUnpaid(unpaidOrders);
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); setIsRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchUnpaid(); }, [fetchUnpaid]);

  const getStatusBadge = (reg: any) => {
    const status = reg.orders?.payment_status || 'UNPAID';
    const created = reg.created_at ? new Date(reg.created_at) : null;
    const hoursAgo = created ? (Date.now() - created.getTime()) / 3600000 : 0;

    if (status === 'FAILED') return { label: 'FAILED', color: 'bg-red-500/10 text-red-400 border-red-900/30' };
    if (status === 'VOIDED') return { label: 'VOIDED', color: 'bg-gray-500/10 text-gray-400 border-gray-800' };
    if (hoursAgo > 48) return { label: 'ABANDONED', color: 'bg-orange-500/10 text-orange-400 border-orange-900/30' };
    if (hoursAgo > 4) return { label: 'PENDING', color: 'bg-yellow-500/10 text-yellow-400 border-yellow-900/30' };
    return { label: 'AWAITING', color: 'bg-blue-500/10 text-blue-400 border-blue-900/30' };
  };

  const handleMarkPaid = async (orderId: string) => {
    const note = adminNotes[orderId];
    if (!note?.trim()) { showToast('Admin note is required.', 'warning'); return; }
    if (!window.confirm(`Mark Order ${orderId} as PAID?`)) return;
    setProcessingId(orderId);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/payment-status', {
        method: 'PUT', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, newStatus: 'PAID', adminNote: note })
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Failed');
      await fetchUnpaid(false);
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setProcessingId(null); }
  };

  const handleVoidOrder = async (orderId: string) => {
    const note = adminNotes[orderId];
    if (!note?.trim()) { showToast('Admin note is required.', 'warning'); return; }
    if (!window.confirm(`VOID Order ${orderId}?`)) return;
    setProcessingId(orderId);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/payment-status', {
        method: 'PUT', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, newStatus: 'VOIDED', adminNote: note })
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Failed');
      await fetchUnpaid(false);
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setProcessingId(null); }
  };

  const exportUnpaid = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Unpaid Registrations');
    sheet.columns = [
      { header: 'Order ID', key: 'order_id', width: 20 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Email', key: 'email', width: 35 },
      { header: 'Phone', key: 'phone', width: 20 },
      { header: 'Ticket Type', key: 'type', width: 25 },
      { header: 'Amount', key: 'amount', width: 12 },
      { header: 'Payment Status', key: 'status', width: 15 },
      { header: 'Status Label', key: 'label', width: 15 },
      { header: 'Registered At', key: 'date', width: 22 },
      { header: 'Promo Code', key: 'promo', width: 15 },
    ];

    filtered.forEach(reg => {
      const badge = getStatusBadge(reg);
      sheet.addRow({
        order_id: reg.orders?.id || '',
        name: reg.full_name,
        email: reg.email,
        phone: reg.phone_number,
        type: reg.ticket_type,
        amount: reg.orders?.net_amount || 0,
        status: reg.orders?.payment_status || 'UNPAID',
        label: badge.label,
        date: reg.created_at ? new Date(reg.created_at).toLocaleString() : '',
        promo: reg.orders?.promo_codes?.code || '',
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TEDxAmman_Unpaid_${new Date().toISOString().split('T')[0]}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filtered = unpaid.filter(reg => {
    const q = search.toLowerCase();
    const searchMatch = !q ||
      (reg.full_name?.toLowerCase() || '').includes(q) ||
      (reg.email?.toLowerCase() || '').includes(q) ||
      (reg.orders?.id?.toLowerCase() || '').includes(q) ||
      (reg.phone_number?.toLowerCase() || '').includes(q);

    const typeMatch = filterType === 'ALL' || reg.ticket_type === filterType;

    let statusMatch = true;
    if (filterStatus !== 'ALL') {
      const badge = getStatusBadge(reg);
      statusMatch = badge.label === filterStatus;
    }

    return searchMatch && typeMatch && statusMatch;
  });

  const timeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-60 bg-zinc-800 rounded-lg" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => <div key={i} className="h-48 bg-zinc-900 border border-zinc-800 rounded-xl" />)}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <CreditCard size={22} className="text-ted-red" /> Unpaid & Abandoned
          </h1>
          <p className="text-gray-500 text-xs mt-1">{filtered.length} orders pending payment</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setIsRefreshing(true); fetchUnpaid(false); }} disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={exportUnpaid}
            className="flex items-center gap-1.5 px-3 py-2 bg-green-700 hover:bg-green-600 text-white text-xs font-bold rounded-lg transition-colors">
            <Download size={14} /> Export
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-900/20 border border-red-900/30 text-red-300 rounded-lg flex items-center gap-2 text-xs">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {/* Filters */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 flex flex-col sm:flex-row gap-2">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
          <input type="text" placeholder="Search name, email, phone, order ID" value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-white text-xs focus:border-ted-red outline-none" />
        </div>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)}
          className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-ted-red outline-none">
          <option value="ALL">All Types</option>
          {TICKET_TIERS.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-ted-red outline-none">
          <option value="ALL">All Statuses</option>
          <option value="AWAITING">Awaiting</option>
          <option value="PENDING">Pending</option>
          <option value="ABANDONED">Abandoned</option>
          <option value="FAILED">Failed</option>
          <option value="VOIDED">Voided</option>
        </select>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.length === 0 ? (
          <div className="col-span-full p-8 text-center text-gray-500 bg-zinc-900 border border-zinc-800 rounded-xl text-sm">
            No unpaid registrations found.
          </div>
        ) : (
          filtered.map((reg) => {
            const badge = getStatusBadge(reg);
            return (
              <div key={reg.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 relative">
                {/* Status Badge */}
                <div className={`absolute top-3 right-3 px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${badge.color}`}>
                  {badge.label}
                </div>

                {/* Info */}
                <div className="mb-3">
                  <h3 className="text-sm font-bold text-white pr-20">{reg.full_name}</h3>
                  <p className="text-[11px] text-gray-400">{reg.email}</p>
                  {reg.phone_number && <p className="text-[10px] text-gray-500">{reg.phone_number}</p>}
                </div>

                {/* Ticket Info */}
                <div className="flex items-center gap-3 mb-3 text-[10px]">
                  <span className="flex items-center gap-1 text-ted-red font-bold">
                    <Ticket size={10} /> {reg.ticket_type}
                  </span>
                  {reg.created_at && (
                    <span className="flex items-center gap-1 text-gray-500">
                      <Clock size={10} /> {timeAgo(reg.created_at)}
                    </span>
                  )}
                  {reg.orders?.promo_codes?.code && (
                    <span className="text-purple-400 font-bold">{reg.orders.promo_codes.code}</span>
                  )}
                </div>

                {/* Amount */}
                <div className="flex justify-between items-end mb-3">
                  <div>
                    <p className="text-[9px] text-gray-600 uppercase tracking-wider">Amount Due</p>
                    <p className="text-lg font-black text-white">{reg.orders?.net_amount || 0} <span className="text-xs font-normal text-gray-500">JOD</span></p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] text-gray-600 uppercase tracking-wider">Order ID</p>
                    <p className="text-[10px] text-gray-500 font-mono">{(reg.orders?.id || '').substring(0, 8)}…</p>
                  </div>
                </div>

                {/* Admin Note + Actions */}
                {user?.role !== 'Read-only Viewer' && user?.role !== 'Check-in Scanner' && (
                  <div className="border-t border-zinc-800 pt-3 space-y-2">
                    <input type="text" placeholder="Admin note (required)"
                      value={adminNotes[reg.orders?.id] || ''} onChange={(e) => setAdminNotes({ ...adminNotes, [reg.orders?.id]: e.target.value })}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-[11px] text-white outline-none focus:border-ted-red" />
                    <div className="flex gap-2">
                      <button onClick={() => handleVoidOrder(reg.orders?.id)} disabled={processingId === reg.orders?.id}
                        className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-gray-300 text-[10px] font-bold px-3 py-2 rounded-lg transition-colors disabled:opacity-50">
                        Void
                      </button>
                      <button onClick={() => handleMarkPaid(reg.orders?.id)} disabled={processingId === reg.orders?.id}
                        className="flex-1 flex items-center justify-center gap-1 bg-green-600 hover:bg-green-700 text-white text-[10px] font-bold px-3 py-2 rounded-lg transition-colors disabled:opacity-50">
                        <CheckCircle2 size={12} /> {processingId === reg.orders?.id ? 'Processing...' : 'Mark Paid'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
