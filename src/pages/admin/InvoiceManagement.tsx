import { adminFetch } from '../../utils/admin-fetch';
import React, { useEffect, useState, useCallback } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import { getConferenceYear, useSiteSettings } from '../../context/SiteSettingsContext';
import { TICKET_TIERS } from '../../config/tickets';
import {
  FileText, Search, RefreshCw, AlertCircle, Download, Plus, Eye, XCircle,
  Send, Printer, CheckCircle2, Clock, Ban, DollarSign, Building2, User,
  Mail, Phone, Calendar, Tag, Trash2, ChevronRight, X
} from 'lucide-react';

interface LineItem {
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
}

const EMPTY_LINE_ITEM: LineItem = { description: '', qty: 1, unitPrice: 0, total: 0 };

export default function InvoiceManagement() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const { settings } = useSiteSettings();
  const conferenceYear = getConferenceYear(settings);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);

  // Create Invoice
  const [showCreate, setShowCreate] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    buyerName: '', buyerEmail: '', buyerPhone: '',
    companyName: '', companyAddress: '',
    ticketType: '', ticketQty: 1,
    discountAmount: 0, discountDescription: '',
    notes: '', dueDate: '', paymentInstructions: '',
  });
  const [lineItems, setLineItems] = useState<LineItem[]>([{ ...EMPTY_LINE_ITEM }]);

  const fetchInvoices = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/invoices', { headers: { 'Authorization': `Bearer ${token}` } });
      if (!response.ok) throw new Error('Failed to fetch invoices');
      setInvoices(await response.json());
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); setIsRefreshing(false); }
  }, [token]);

  useEffect(() => { fetchInvoices(); }, [fetchInvoices]);

  // Line item helpers
  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    const updated = [...lineItems];
    (updated[index] as any)[field] = value;
    if (field === 'qty' || field === 'unitPrice') {
      updated[index].total = Number(updated[index].qty) * Number(updated[index].unitPrice);
    }
    setLineItems(updated);
  };

  const addLineItem = () => setLineItems([...lineItems, { ...EMPTY_LINE_ITEM }]);
  const removeLineItem = (index: number) => {
    if (lineItems.length === 1) return;
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);
  const totalAmount = subtotal - createForm.discountAmount;

  // Auto-fill line items from ticket type selection
  const handleTicketTypeChange = (typeName: string) => {
    setCreateForm({ ...createForm, ticketType: typeName });
    const tier = TICKET_TIERS.find(t => t.name === typeName);
    if (tier) {
      const newItem: LineItem = {
        description: `${tier.name} - TEDxAmman ${conferenceYear}`,
        qty: createForm.ticketQty || 1,
        unitPrice: tier.price,
        total: tier.price * (createForm.ticketQty || 1)
      };
      setLineItems([newItem]);
    }
  };

  const handleTicketQtyChange = (qty: number) => {
    setCreateForm({ ...createForm, ticketQty: qty });
    if (lineItems.length === 1 && lineItems[0].unitPrice > 0) {
      const updated = [...lineItems];
      updated[0].qty = qty;
      updated[0].total = qty * updated[0].unitPrice;
      setLineItems(updated);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.buyerName) { showToast('Buyer name is required', 'warning'); return; }
    if (totalAmount <= 0) { showToast('Total amount must be greater than 0', 'warning'); return; }
    setIsCreating(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/invoices', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyer_name: createForm.buyerName,
          buyer_email: createForm.buyerEmail,
          buyer_phone: createForm.buyerPhone,
          company_name: createForm.companyName,
          company_address: createForm.companyAddress,
          line_items: lineItems.filter(i => i.description && i.total > 0),
          subtotal,
          discount_amount: createForm.discountAmount,
          discount_description: createForm.discountDescription,
          amount: totalAmount,
          notes: createForm.notes,
          due_date: createForm.dueDate || null,
          ticket_type: createForm.ticketType,
          ticket_qty: createForm.ticketQty,
          payment_instructions: createForm.paymentInstructions || null,
        })
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Failed to create invoice');
      showToast('Invoice created successfully!', 'success');
      setShowCreate(false);
      resetForm();
      await fetchInvoices(false);
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setIsCreating(false); }
  };

  const resetForm = () => {
    setCreateForm({ buyerName: '', buyerEmail: '', buyerPhone: '', companyName: '', companyAddress: '', ticketType: '', ticketQty: 1, discountAmount: 0, discountDescription: '', notes: '', dueDate: '', paymentInstructions: '' });
    setLineItems([{ ...EMPTY_LINE_ITEM }]);
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    if (!window.confirm(`Change invoice status to ${newStatus}?`)) return;
    setProcessingId(id);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/invoices', {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, invoice_status: newStatus })
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Failed to update');
      showToast(`Invoice ${newStatus.toLowerCase()}`, 'success');
      await fetchInvoices(false);
      if (selectedInvoice?.id === id) setSelectedInvoice({ ...selectedInvoice, invoice_status: newStatus });
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setProcessingId(null); }
  };

  const handleSendEmail = async (invoiceId: string) => {
    setProcessingId(invoiceId);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/invoice-send', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send');
      showToast(`Invoice sent to ${data.sentTo}`, 'success');
      await fetchInvoices(false);
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setProcessingId(null); }
  };

  const handleDownloadPDF = async (invoiceId: string, invoiceNumber: string) => {
    setProcessingId(invoiceId);
    try {
      const response = await adminFetch(`/.netlify/functions/admin-api/invoice-pdf/${invoiceId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to generate PDF');
      }

      const contentType = response.headers.get('content-type') || '';
      let blob: Blob;

      if (contentType.includes('application/pdf')) {
        blob = await response.blob();
      } else {
        // Response might be base64 encoded JSON or raw base64
        const text = await response.text();
        try {
          const json = JSON.parse(text);
          const binaryString = atob(json.body || text);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
          blob = new Blob([bytes], { type: 'application/pdf' });
        } catch {
          const binaryString = atob(text);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
          blob = new Blob([bytes], { type: 'application/pdf' });
        }
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceNumber}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      showToast('PDF downloaded', 'success');
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setProcessingId(null); }
  };

  const exportInvoices = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Invoices');
    sheet.columns = [
      { header: 'Invoice #', key: 'invoice_number', width: 18 },
      { header: 'Buyer', key: 'buyer_name', width: 25 },
      { header: 'Company', key: 'company_name', width: 25 },
      { header: 'Email', key: 'buyer_email', width: 30 },
      { header: 'Amount', key: 'amount', width: 12 },
      { header: 'Status', key: 'invoice_status', width: 12 },
      { header: 'Due Date', key: 'due_date', width: 15 },
      { header: 'Sent', key: 'sent_at', width: 18 },
      { header: 'Created', key: 'generated_at', width: 18 },
    ];
    filtered.forEach(inv => sheet.addRow({
      invoice_number: inv.invoice_number,
      buyer_name: inv.buyer_name || inv.orders?.buyer_name || '',
      company_name: inv.company_name || '',
      buyer_email: inv.buyer_email || inv.orders?.buyer_email || '',
      amount: inv.amount,
      invoice_status: inv.invoice_status,
      due_date: inv.due_date ? new Date(inv.due_date).toLocaleDateString() : '',
      sent_at: inv.sent_at ? new Date(inv.sent_at).toLocaleString() : '',
      generated_at: inv.generated_at ? new Date(inv.generated_at).toLocaleString() : '',
    }));
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `TEDxAmman_Invoices_${new Date().toISOString().split('T')[0]}.xlsx`; a.click();
    window.URL.revokeObjectURL(url);
  };

  const filtered = invoices.filter(inv => {
    const q = search.toLowerCase();
    const searchMatch = !q ||
      (inv.invoice_number?.toLowerCase() || '').includes(q) ||
      (inv.buyer_name?.toLowerCase() || '').includes(q) ||
      (inv.company_name?.toLowerCase() || '').includes(q) ||
      (inv.buyer_email?.toLowerCase() || '').includes(q) ||
      (inv.orders?.buyer_name?.toLowerCase() || '').includes(q) ||
      (inv.orders?.buyer_email?.toLowerCase() || '').includes(q);
    const statusMatch = filterStatus === 'ALL' || inv.invoice_status === filterStatus;
    return searchMatch && statusMatch;
  });

  const summaryStats = {
    total: filtered.length,
    issued: filtered.filter(i => i.invoice_status === 'ISSUED').length,
    paid: filtered.filter(i => i.invoice_status === 'PAID').length,
    overdue: filtered.filter(i => i.invoice_status === 'ISSUED' && i.due_date && new Date(i.due_date) < new Date()).length,
    totalAmount: filtered.reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    paidAmount: filtered.filter(i => i.invoice_status === 'PAID').reduce((sum: number, i: any) => sum + (Number(i.amount) || 0), 0),
  };

  const canModify = user?.role === 'Super Admin';

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ISSUED': return 'bg-blue-900/20 text-blue-400 border-blue-900/30';
      case 'PAID': return 'bg-green-900/20 text-green-400 border-green-900/30';
      case 'CANCELLED': return 'bg-red-900/20 text-red-400 border-red-900/30';
      case 'VOIDED': return 'bg-gray-500/10 text-gray-400 border-gray-700';
      default: return 'bg-zinc-800 text-gray-400 border-zinc-700';
    }
  };

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-48 bg-zinc-800 rounded-lg" />
      <div className="h-12 bg-zinc-900 border border-zinc-800 rounded-xl" />
      <div className="h-96 bg-zinc-900 border border-zinc-800 rounded-xl" />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <FileText size={22} className="text-purple-400" /> Invoice Management
          </h1>
          <p className="text-gray-500 text-xs mt-1">{filtered.length} invoices</p>
        </div>
        <div className="flex gap-2">
          {canModify && (
            <button onClick={() => { setShowCreate(true); resetForm(); }}
              className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white text-xs font-bold rounded-lg transition-all shadow-lg shadow-purple-900/20">
              <Plus size={14} /> Create Invoice
            </button>
          )}
          <button onClick={() => { setIsRefreshing(true); fetchInvoices(false); }} disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={exportInvoices}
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

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <SummaryCard label="Total Invoices" value={summaryStats.total} icon={<FileText size={14} className="text-purple-400" />} />
        <SummaryCard label="Issued / Pending" value={summaryStats.issued} icon={<Clock size={14} className="text-blue-400" />} />
        <SummaryCard label="Paid" value={summaryStats.paid} icon={<CheckCircle2 size={14} className="text-green-400" />} />
        <SummaryCard label="Overdue" value={summaryStats.overdue} icon={<AlertCircle size={14} className="text-red-400" />} danger />
        <SummaryCard label="Total Billed" value={`${summaryStats.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} JOD`} icon={<DollarSign size={14} className="text-ted-red" />} />
        <SummaryCard label="Collected" value={`${summaryStats.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} JOD`} icon={<DollarSign size={14} className="text-green-400" />} />
      </div>

      {/* Search */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 flex flex-col sm:flex-row gap-2">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
          <input type="text" placeholder="Search by invoice #, buyer, company, email..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-white text-xs focus:border-purple-500 outline-none" />
        </div>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-purple-500 outline-none">
          <option value="ALL">All Statuses</option>
          <option value="ISSUED">Issued</option>
          <option value="PAID">Paid</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="VOIDED">Voided</option>
        </select>
      </div>

      {/* Invoice Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-950 border-b border-zinc-800 text-[10px] uppercase tracking-wider text-gray-500">
              <th className="p-3 font-bold">Invoice #</th>
              <th className="p-3 font-bold">Buyer / Company</th>
              <th className="p-3 font-bold">Amount</th>
              <th className="p-3 font-bold">Status</th>
              <th className="p-3 font-bold">Due Date</th>
              <th className="p-3 font-bold">Sent</th>
              {canModify && <th className="p-3 font-bold text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50">
            {filtered.length === 0 ? (
              <tr><td colSpan={7} className="p-12 text-center text-gray-500">
                <FileText size={32} className="mx-auto mb-3 text-zinc-700" />
                <p className="text-sm font-medium">No invoices yet</p>
                <p className="text-xs mt-1">Create your first invoice to get started</p>
              </td></tr>
            ) : (
              filtered.map((inv) => {
                const isOverdue = inv.invoice_status === 'ISSUED' && inv.due_date && new Date(inv.due_date) < new Date();
                return (
                  <tr key={inv.id} className="hover:bg-zinc-800/30 transition-colors cursor-pointer" onClick={() => setSelectedInvoice(inv)}>
                    <td className="p-3">
                      <p className="text-white text-xs font-mono font-bold">{inv.invoice_number}</p>
                      <p className="text-[9px] text-gray-600 mt-0.5">{new Date(inv.generated_at).toLocaleDateString()}</p>
                    </td>
                    <td className="p-3">
                      <p className="text-white text-xs font-medium">{inv.company_name || inv.buyer_name || inv.orders?.buyer_name || 'N/A'}</p>
                      {inv.company_name && inv.buyer_name && <p className="text-gray-500 text-[10px]">{inv.buyer_name}</p>}
                      <p className="text-gray-600 text-[10px]">{inv.buyer_email || inv.orders?.buyer_email || ''}</p>
                    </td>
                    <td className="p-3">
                      <p className="text-white text-sm font-bold">{Number(inv.amount).toFixed(2)} <span className="text-[9px] text-gray-500">JOD</span></p>
                      {Number(inv.discount_amount) > 0 && (
                        <p className="text-[9px] text-red-400">-{Number(inv.discount_amount).toFixed(2)} discount</p>
                      )}
                    </td>
                    <td className="p-3">
                      <span className={`inline-flex px-2 py-0.5 text-[9px] font-bold rounded-full border ${getStatusColor(inv.invoice_status)}`}>
                        {inv.invoice_status}
                      </span>
                      {isOverdue && <span className="block text-[9px] text-red-400 font-bold mt-1">⚠ Overdue</span>}
                    </td>
                    <td className="p-3 text-[10px] text-gray-400">
                      {inv.due_date ? new Date(inv.due_date).toLocaleDateString() : '-'}
                    </td>
                    <td className="p-3">
                      {inv.sent_at ? (
                        <span className="text-[10px] text-green-400 font-medium">✓ Sent</span>
                      ) : (
                        <span className="text-[10px] text-gray-600">Not sent</span>
                      )}
                    </td>
                    {canModify && (
                      <td className="p-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => handleDownloadPDF(inv.id, inv.invoice_number)}
                            className="p-1.5 text-gray-500 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors" title="Download PDF">
                            <Printer size={12} />
                          </button>
                          {inv.buyer_email && (
                            <button onClick={() => handleSendEmail(inv.id)} disabled={processingId === inv.id}
                              className="p-1.5 text-purple-400 bg-purple-900/20 hover:bg-purple-900/40 rounded-lg transition-colors disabled:opacity-50" title="Send Email">
                              <Send size={12} />
                            </button>
                          )}
                          {inv.invoice_status === 'ISSUED' && (
                            <button onClick={() => handleStatusChange(inv.id, 'PAID')} disabled={processingId === inv.id}
                              className="px-2 py-1 text-[9px] font-bold text-green-400 bg-green-900/20 hover:bg-green-900/40 rounded-lg transition-colors disabled:opacity-50">
                              Mark Paid
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* =================== CREATE INVOICE MODAL =================== */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-8 bg-black/80 backdrop-blur-sm overflow-y-auto" onClick={() => setShowCreate(false)}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl my-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center">
                  <FileText size={18} className="text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white">Create Invoice</h2>
                  <p className="text-[10px] text-gray-500">Generate a new TEDxAmman invoice</p>
                </div>
              </div>
              <button onClick={() => setShowCreate(false)} className="p-2 text-gray-500 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
              {/* Buyer Info */}
              <div>
                <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <User size={12} /> Bill To
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Full Name *</label>
                    <input type="text" required value={createForm.buyerName} onChange={(e) => setCreateForm({ ...createForm, buyerName: e.target.value })}
                      placeholder="Ahmad Al-Nazer"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Email</label>
                    <input type="email" value={createForm.buyerEmail} onChange={(e) => setCreateForm({ ...createForm, buyerEmail: e.target.value })}
                      placeholder="ahmad@company.com"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Phone</label>
                    <input type="tel" value={createForm.buyerPhone} onChange={(e) => setCreateForm({ ...createForm, buyerPhone: e.target.value })}
                      placeholder="+962 7XX XXX XXX"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Company / Organization</label>
                    <input type="text" value={createForm.companyName} onChange={(e) => setCreateForm({ ...createForm, companyName: e.target.value })}
                      placeholder="Acme Corporation"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                  </div>
                </div>
                <div className="mt-3">
                  <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Billing Address</label>
                  <input type="text" value={createForm.companyAddress} onChange={(e) => setCreateForm({ ...createForm, companyAddress: e.target.value })}
                    placeholder="Amman, Jordan"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                </div>
              </div>

              {/* Quick Fill: Ticket Type */}
              <div>
                <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Tag size={12} /> Quick Fill - Ticket Type
                </h3>
                <div className="flex flex-wrap gap-2">
                  {TICKET_TIERS.map(tier => (
                    <button key={tier.name} type="button" onClick={() => handleTicketTypeChange(tier.name)}
                      className={`px-3 py-1.5 text-[10px] font-bold rounded-lg border transition-all ${createForm.ticketType === tier.name
                        ? 'bg-ted-red/20 text-ted-red border-ted-red/40'
                        : 'bg-zinc-800 text-gray-400 border-zinc-700 hover:border-zinc-600'
                        }`}>
                      {tier.name} - {tier.price} JOD
                    </button>
                  ))}
                </div>
                {createForm.ticketType && (
                  <div className="mt-2 flex items-center gap-2">
                    <label className="text-[10px] text-gray-500 font-bold">QTY:</label>
                    <input type="number" min="1" value={createForm.ticketQty} onChange={(e) => handleTicketQtyChange(parseInt(e.target.value) || 1)}
                      className="w-20 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs text-center focus:border-purple-500 outline-none" />
                  </div>
                )}
              </div>

              {/* Line Items */}
              <div>
                <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <FileText size={12} /> Line Items
                </h3>
                <div className="space-y-2">
                  {/* Header */}
                  <div className="grid grid-cols-12 gap-2 text-[9px] text-gray-500 uppercase font-bold px-1">
                    <div className="col-span-5">Description</div>
                    <div className="col-span-2 text-center">Qty</div>
                    <div className="col-span-2 text-right">Unit Price</div>
                    <div className="col-span-2 text-right">Total</div>
                    <div className="col-span-1"></div>
                  </div>
                  {lineItems.map((item, index) => (
                    <div key={index} className="grid grid-cols-12 gap-2 items-center">
                      <input type="text" value={item.description} onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                        placeholder="Item description..."
                        className="col-span-5 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-purple-500 outline-none" />
                      <input type="number" min="1" value={item.qty} onChange={(e) => updateLineItem(index, 'qty', parseInt(e.target.value) || 0)}
                        className="col-span-2 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-white text-xs text-center focus:border-purple-500 outline-none" />
                      <input type="number" step="0.01" min="0" value={item.unitPrice || ''} onChange={(e) => updateLineItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                        className="col-span-2 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-white text-xs text-right focus:border-purple-500 outline-none" />
                      <div className="col-span-2 text-right text-white text-xs font-bold pr-1">
                        {item.total.toFixed(2)}
                      </div>
                      <button type="button" onClick={() => removeLineItem(index)} disabled={lineItems.length === 1}
                        className="col-span-1 p-1.5 text-gray-600 hover:text-red-400 rounded-lg transition-colors disabled:opacity-20">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                  <button type="button" onClick={addLineItem}
                    className="flex items-center gap-1 text-[10px] text-purple-400 hover:text-purple-300 font-bold mt-1 transition-colors">
                    <Plus size={12} /> Add Line Item
                  </button>
                </div>
              </div>

              {/* Totals + Discount */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400">Subtotal</span>
                    <span className="text-white font-bold">{subtotal.toFixed(2)} JOD</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 shrink-0">Discount</span>
                    <input type="number" step="0.01" min="0" value={createForm.discountAmount || ''} onChange={(e) => setCreateForm({ ...createForm, discountAmount: parseFloat(e.target.value) || 0 })}
                      placeholder="0.00"
                      className="w-24 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-red-400 text-right focus:border-purple-500 outline-none" />
                    <input type="text" value={createForm.discountDescription} onChange={(e) => setCreateForm({ ...createForm, discountDescription: e.target.value })}
                      placeholder="Discount reason (optional)"
                      className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-gray-300 focus:border-purple-500 outline-none" />
                  </div>
                  <div className="border-t border-zinc-800 pt-2 mt-2 flex justify-between">
                    <span className="text-sm font-bold text-white">Total Due</span>
                    <span className="text-lg font-black text-ted-red">{totalAmount.toFixed(2)} <span className="text-xs">JOD</span></span>
                  </div>
                </div>
              </div>

              {/* Notes + Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1 flex items-center gap-1">
                    <Calendar size={10} /> Due Date
                  </label>
                  <input type="date" value={createForm.dueDate} onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                </div>
                <div>
                  <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Notes / Comments</label>
                  <textarea value={createForm.notes} onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                    placeholder="Thank you notes, special terms, internal comments..."
                    rows={2}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none resize-none" />
                </div>
              </div>

              {/* Payment Instructions */}
              <div>
                <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1 flex items-center gap-1">
                  <DollarSign size={10} /> Payment Instructions <span className="text-gray-600 normal-case">(printed on invoice PDF)</span>
                </label>
                <textarea value={createForm.paymentInstructions} onChange={(e) => setCreateForm({ ...createForm, paymentInstructions: e.target.value })}
                  placeholder="Bank Transfer to TEDxAmman - Arab Bank, Amman, Jordan. Account Name: TEDxAmman. IBAN: JO00ARAB0000000000000000. Please reference the invoice number in your transfer."
                  rows={3}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none resize-none" />
                <p className="text-[9px] text-gray-600 mt-1">Leave blank for default: "Bank Transfer to TEDxAmman. Please reference your invoice number."</p>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={isCreating || totalAmount <= 0}
                  className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white font-bold text-sm rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  {isCreating ? (
                    <><RefreshCw size={14} className="animate-spin" /> Creating...</>
                  ) : (
                    <><FileText size={14} /> Create Invoice - {totalAmount.toFixed(2)} JOD</>
                  )}
                </button>
                <button type="button" onClick={() => setShowCreate(false)}
                  className="px-6 py-3 bg-zinc-800 text-gray-300 font-bold text-sm rounded-xl hover:bg-zinc-700 transition-colors">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================== INVOICE DETAIL DRAWER =================== */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setSelectedInvoice(null)}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="p-5 border-b border-zinc-800">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] text-purple-400 uppercase tracking-wider font-bold">Invoice</p>
                  <h3 className="text-xl font-black text-white font-mono">{selectedInvoice.invoice_number}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 text-[10px] font-bold rounded-full border ${getStatusColor(selectedInvoice.invoice_status)}`}>
                    {selectedInvoice.invoice_status}
                  </span>
                  <button onClick={() => setSelectedInvoice(null)} className="p-1.5 text-gray-500 hover:text-white hover:bg-zinc-800 rounded-lg">
                    <XCircle size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Amount Card */}
              <div className="bg-gradient-to-br from-purple-900/20 to-purple-950/30 border border-purple-900/30 rounded-xl p-4 text-center">
                <p className="text-[10px] text-purple-300 uppercase font-bold">Total Due</p>
                <p className="text-3xl font-black text-white mt-1">{Number(selectedInvoice.amount).toFixed(2)} <span className="text-lg text-purple-300">JOD</span></p>
                {selectedInvoice.due_date && (
                  <p className="text-xs text-gray-400 mt-2">Due: {new Date(selectedInvoice.due_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                )}
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-3">
                <InfoRow label="Buyer" value={selectedInvoice.buyer_name || selectedInvoice.orders?.buyer_name || 'N/A'} />
                <InfoRow label="Company" value={selectedInvoice.company_name || 'N/A'} />
                <InfoRow label="Email" value={selectedInvoice.buyer_email || selectedInvoice.orders?.buyer_email || 'N/A'} />
                <InfoRow label="Phone" value={selectedInvoice.buyer_phone || 'N/A'} />
                {Number(selectedInvoice.discount_amount) > 0 && (
                  <InfoRow label="Discount" value={`-${Number(selectedInvoice.discount_amount).toFixed(2)} JOD ${selectedInvoice.discount_description ? `(${selectedInvoice.discount_description})` : ''}`} />
                )}
                <InfoRow label="Created" value={selectedInvoice.generated_at ? new Date(selectedInvoice.generated_at).toLocaleString() : 'N/A'} />
                <InfoRow label="Created By" value={selectedInvoice.admin_users?.username || 'System'} />
                {selectedInvoice.sent_at && <InfoRow label="Sent" value={new Date(selectedInvoice.sent_at).toLocaleString()} />}
              </div>

              {/* Notes */}
              {selectedInvoice.notes && (
                <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
                  <p className="text-[9px] text-purple-400 uppercase font-bold mb-1">Notes</p>
                  <p className="text-xs text-gray-300">{selectedInvoice.notes}</p>
                </div>
              )}

              {/* Line Items */}
              {Array.isArray(selectedInvoice.line_items) && selectedInvoice.line_items.length > 0 && (
                <div>
                  <p className="text-[9px] text-purple-400 uppercase font-bold mb-2">Line Items</p>
                  <div className="bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden">
                    {selectedInvoice.line_items.map((item: any, i: number) => (
                      <div key={i} className="flex justify-between items-center px-3 py-2 border-b border-zinc-800/50 last:border-0">
                        <div>
                          <p className="text-xs text-white">{item.description}</p>
                          <p className="text-[9px] text-gray-500">{item.qty} × {Number(item.unitPrice || 0).toFixed(2)} JOD</p>
                        </div>
                        <p className="text-xs font-bold text-white">{Number(item.total || 0).toFixed(2)} JOD</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions */}
              {canModify && (
                <div className="border-t border-zinc-800 pt-4 space-y-2">
                  <div className="flex gap-2">
                    <button onClick={() => handleDownloadPDF(selectedInvoice.id, selectedInvoice.invoice_number)}
                      className="flex-1 py-2.5 bg-zinc-800 text-white rounded-lg hover:bg-zinc-700 transition-colors font-bold text-xs flex items-center justify-center gap-2">
                      <Printer size={14} /> Download PDF
                    </button>
                    {(selectedInvoice.buyer_email || selectedInvoice.orders?.buyer_email) && (
                      <button onClick={() => handleSendEmail(selectedInvoice.id)} disabled={processingId === selectedInvoice.id}
                        className="flex-1 py-2.5 bg-purple-600/10 border border-purple-600/30 text-purple-400 rounded-lg hover:bg-purple-600 hover:text-white transition-colors font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50">
                        <Send size={14} /> {processingId === selectedInvoice.id ? 'Sending...' : 'Send by Email'}
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {selectedInvoice.invoice_status === 'ISSUED' && (
                      <button onClick={() => handleStatusChange(selectedInvoice.id, 'PAID')} disabled={processingId === selectedInvoice.id}
                        className="flex-1 py-2.5 bg-green-600/10 border border-green-600/30 text-green-400 rounded-lg hover:bg-green-600 hover:text-white transition-colors font-bold text-xs disabled:opacity-50">
                        ✓ Mark as Paid
                      </button>
                    )}
                    {selectedInvoice.invoice_status !== 'CANCELLED' && selectedInvoice.invoice_status !== 'VOIDED' && (
                      <button onClick={() => handleStatusChange(selectedInvoice.id, 'VOIDED')} disabled={processingId === selectedInvoice.id}
                        className="flex-1 py-2.5 bg-red-600/10 border border-red-600/30 text-red-400 rounded-lg hover:bg-red-600 hover:text-white transition-colors font-bold text-xs disabled:opacity-50">
                        Void Invoice
                      </button>
                    )}
                    {selectedInvoice.invoice_status === 'CANCELLED' && (
                      <button onClick={() => handleStatusChange(selectedInvoice.id, 'ISSUED')} disabled={processingId === selectedInvoice.id}
                        className="flex-1 py-2.5 bg-blue-600/10 border border-blue-600/30 text-blue-400 rounded-lg hover:bg-blue-600 hover:text-white transition-colors font-bold text-xs disabled:opacity-50">
                        Re-issue
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, icon, danger }: { label: string; value: string | number; icon: React.ReactNode; danger?: boolean }) {
  return (
    <div className={`bg-zinc-900 border rounded-lg p-3 ${danger && Number(value) > 0 ? 'border-red-900/40' : 'border-zinc-800'}`}>
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">{label}</p>
      </div>
      <p className={`text-lg font-black ${danger && Number(value) > 0 ? 'text-red-400' : 'text-white'}`}>{value}</p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9px] text-gray-600 uppercase tracking-wider font-bold">{label}</p>
      <p className="text-sm text-white">{value || '-'}</p>
    </div>
  );
}
