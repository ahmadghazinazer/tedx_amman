import { formatJod, jodFils } from '../../utils/jod';
import { adminFetch } from '../../utils/admin-fetch';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import './InvoiceManagement.css';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import { getConferenceYear, useSiteSettings } from '../../context/SiteSettingsContext';
import { TICKET_TIERS } from '../../config/tickets';
import {
  FileText, Search, RefreshCw, AlertCircle, Download, Plus, XCircle,
  Send, Printer, CheckCircle2, Clock, DollarSign, User,
  Calendar, Tag, Trash2, ChevronRight, X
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
  const [lastLoaded, setLastLoaded] = useState<Date | null>(null);
  const currentRead = useRef<AbortController | null>(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedInvoice = invoices.find(invoice => invoice.id === selectedId);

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
    currentRead.current?.abort();
    const controller = new AbortController();
    currentRead.current = controller;
    if (showLoading) {
      setLoading(true);
      setLastLoaded(null);
      setInvoices([]);
      setError('');
    } else {
      setIsRefreshing(true);
    }
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/invoices', {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Invoice data is unavailable.');
      const records = await response.json();
      if (!Array.isArray(records)) throw new Error('Invoice data is unavailable.');
      if (controller.signal.aborted) return;
      setInvoices(records);
      setSelectedId(id => records.some(record => record.id === id) ? id : null);
      setLastLoaded(new Date());
      setError('');
    } catch {
      if (!controller.signal.aborted) setError('Invoice data could not be refreshed.');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [token]);

  useEffect(() => {
    void fetchInvoices();
    return () => currentRead.current?.abort();
  }, [fetchInvoices]);

  // Line item helpers
  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    const updated = [...lineItems];
    (updated[index] as any)[field] = value;
    if (field === 'qty' || field === 'unitPrice') {
      updated[index].total = Number(updated[index].qty) * jodFils(updated[index].unitPrice) / 1000;
    }
    setLineItems(updated);
  };

  const addLineItem = () => setLineItems([...lineItems, { ...EMPTY_LINE_ITEM }]);
  const removeLineItem = (index: number) => {
    if (lineItems.length === 1) return;
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const subtotal = lineItems.reduce((sum, item) => sum + jodFils(item.total), 0) / 1000;
  const totalAmount = (jodFils(subtotal) - jodFils(createForm.discountAmount)) / 1000;

  // Auto-fill line items from ticket type selection
  const handleTicketTypeChange = (typeName: string) => {
    setCreateForm({ ...createForm, ticketType: typeName });
    const tier = TICKET_TIERS.find(t => t.name === typeName);
    if (tier) {
      const newItem: LineItem = {
        description: `${tier.name} - TEDxAmman ${conferenceYear}`,
        qty: createForm.ticketQty || 1,
        unitPrice: tier.price,
        total: jodFils(tier.price) * (createForm.ticketQty || 1) / 1000
      };
      setLineItems([newItem]);
    }
  };

  const handleTicketQtyChange = (qty: number) => {
    setCreateForm({ ...createForm, ticketQty: qty });
    if (lineItems.length === 1 && lineItems[0].unitPrice > 0) {
      const updated = [...lineItems];
      updated[0].qty = qty;
      updated[0].total = qty * jodFils(updated[0].unitPrice) / 1000;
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
      setInvoices(rows => rows.map(invoice => invoice.id === id ? { ...invoice, invoice_status: newStatus } : invoice));
      await fetchInvoices(false);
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
      { header: 'Amount (JOD)', key: 'amount', width: 12 },
      { header: 'Status', key: 'invoice_status', width: 12 },
      { header: 'Due Date', key: 'due_date', width: 15 },
      { header: 'Sent', key: 'sent_at', width: 18 },
      { header: 'Created', key: 'generated_at', width: 18 },
    ];
    sheet.getColumn('amount').numFmt = '#,##0.000';
    filtered.forEach(inv => sheet.addRow({
      invoice_number: inv.invoice_number,
      buyer_name: inv.buyer_name || inv.orders?.buyer_name || '',
      company_name: inv.company_name || '',
      buyer_email: inv.buyer_email || inv.orders?.buyer_email || '',
      amount: Number(inv.amount),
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
    totalAmount: filtered.reduce((sum, i) => sum + jodFils(i.amount || 0), 0) / 1000,
    paidAmount: filtered.filter(i => i.invoice_status === 'PAID').reduce((sum: number, i: any) => sum + jodFils(i.amount || 0), 0) / 1000,
  };

  const hasFilters = search !== '' || filterStatus !== 'ALL';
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
    <div role="status" className="space-y-4 motion-safe:animate-pulse">
      <p className="text-sm text-zinc-300">Loading invoices…</p>
      <div className="h-8 w-48 bg-zinc-800 rounded-lg" />
      <div className="h-12 bg-zinc-900 border border-zinc-800 rounded-xl" />
      <div className="h-96 bg-zinc-900 border border-zinc-800 rounded-xl" />
    </div>
  );

  return (
    <div className="invoice-workspace space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <FileText size={22} className="text-purple-400" /> Invoice Management
          </h1>
          {lastLoaded && <p className="text-zinc-400 text-xs mt-1" aria-live="polite">
            {hasFilters ? `${filtered.length} of ${invoices.length} invoices` : `${invoices.length} invoice${invoices.length === 1 ? '' : 's'}`}
          </p>}
        </div>
        <div className="invoice-toolbar flex flex-wrap gap-2">
          {canModify && (
            <button onClick={event => { event.currentTarget.focus({ preventScroll: true }); resetForm(); setShowCreate(true); }}
              className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white text-xs font-bold rounded-lg transition-all shadow-lg shadow-purple-900/20">
              <Plus size={14} /> Create Invoice
            </button>
          )}
          <button onClick={() => void fetchInvoices(false)} disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={exportInvoices} disabled={!lastLoaded || filtered.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 bg-green-700 hover:bg-green-600 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
            <Download size={14} /> Export
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="invoice-warning">
          <AlertCircle size={18} aria-hidden="true" />
          <div><strong>{lastLoaded ? error : 'Unable to load invoices.'}</strong>
            <p>{lastLoaded
              ? `Showing the last successful update at ${lastLoaded.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`
              : 'Use Refresh to load the invoice list and financial totals.'}</p>
          </div>
        </div>
      )}

      {lastLoaded && <>
      {/* Summary Stats */}
      <div className="invoice-summary grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <SummaryCard label="Total Invoices" value={summaryStats.total} icon={<FileText size={14} className="text-purple-400" />} />
        <SummaryCard label="Issued / Pending" value={summaryStats.issued} icon={<Clock size={14} className="text-blue-400" />} />
        <SummaryCard label="Paid" value={summaryStats.paid} icon={<CheckCircle2 size={14} className="text-green-400" />} />
        <SummaryCard label="Overdue" value={summaryStats.overdue} icon={<AlertCircle size={14} className="text-red-400" />} danger />
        <SummaryCard label="Total Billed" value={`${formatJod(summaryStats.totalAmount)} JOD`} icon={<DollarSign size={14} className="text-ted-red" />} />
        <SummaryCard label="Collected" value={`${formatJod(summaryStats.paidAmount)} JOD`} icon={<DollarSign size={14} className="text-green-400" />} />
      </div>

      {/* Search */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 flex flex-col sm:flex-row gap-2">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
          <input type="search" aria-label="Search invoices" placeholder="Search by invoice #, buyer, company, email..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-white text-xs focus:border-purple-500 outline-none" />
        </div>
        <select aria-label="Invoice status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-purple-500 outline-none">
          <option value="ALL">All Statuses</option>
          <option value="ISSUED">Issued</option>
          <option value="PAID">Paid</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="VOIDED">Voided</option>
        </select>
      </div>

      {/* Invoice Table */}
      {filtered.length === 0 ? (
        <div className="invoice-empty">
          <FileText size={26} aria-hidden="true" />
          <p>{hasFilters ? 'No matching invoices' : 'No invoices yet'}</p>
          {hasFilters
            ? <button type="button" onClick={() => { setSearch(''); setFilterStatus('ALL'); }}>Clear filters</button>
            : canModify && <span>Use Create Invoice to add your first invoice.</span>}
        </div>
      ) : <div className="invoice-list bg-zinc-900 border border-zinc-800 rounded-xl overflow-x-auto">
        <table role="table" aria-label="Invoices" className="w-full text-left border-collapse">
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
            {filtered.map((inv) => {
                const isOverdue = inv.invoice_status === 'ISSUED' && inv.due_date && new Date(inv.due_date) < new Date();
                return (
                  <tr key={inv.id} className="invoice-row hover:bg-zinc-800/30 transition-colors cursor-pointer"
                    onClick={event => {
                      if ((event.target as HTMLElement).closest('button')) return;
                      event.currentTarget.querySelector('button')?.focus({ preventScroll: true });
                      setSelectedId(inv.id);
                    }}>
                    <td className="invoice-reference p-3">
                      <button type="button" className="invoice-detail-link" aria-haspopup="dialog"
                        aria-label={`View invoice ${inv.invoice_number}`} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setSelectedId(inv.id); }}>
                        {inv.invoice_number}<ChevronRight size={14} aria-hidden="true" />
                      </button>
                      <p className="text-[9px] text-gray-600 mt-0.5">{new Date(inv.generated_at).toLocaleDateString()}</p>
                    </td>
                    <td className="invoice-buyer p-3">
                      <p className="text-white text-xs font-medium">{inv.company_name || inv.buyer_name || inv.orders?.buyer_name || 'N/A'}</p>
                      {inv.company_name && inv.buyer_name && <p className="text-gray-500 text-[10px]">{inv.buyer_name}</p>}
                      <p className="text-gray-600 text-[10px]">{inv.buyer_email || inv.orders?.buyer_email || ''}</p>
                    </td>
                    <td className="invoice-amount p-3">
                      <p className="text-white text-sm font-bold">{formatJod(inv.amount)} <span className="text-[9px] text-gray-500">JOD</span></p>
                      {Number(inv.discount_amount) > 0 && (
                        <p className="text-[9px] text-red-400">-{formatJod(inv.discount_amount)} discount</p>
                      )}
                    </td>
                    <td className="invoice-status p-3">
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
              })}
          </tbody>
        </table>
      </div>}
      </>}

      {/* =================== CREATE INVOICE MODAL =================== */}
      {showCreate && (
        <InvoiceDialog titleId="invoice-editor-title" wide busy={isCreating} close={() => setShowCreate(false)}>
            {/* Modal Header */}
            <div className="invoice-dialog-heading flex items-center justify-between p-5 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center">
                  <FileText size={18} className="text-white" />
                </div>
                <div>
                  <h2 id="invoice-editor-title" tabIndex={-1} className="text-lg font-black text-white">Create Invoice</h2>
                  <p className="text-[10px] text-gray-500">Generate a new TEDxAmman invoice</p>
                </div>
              </div>
              <button disabled={isCreating} aria-label="Close invoice editor" onClick={() => setShowCreate(false)} className="p-2 text-gray-500 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-5">
              {/* Buyer Info */}
              <div>
                <h3 className="text-xs font-bold text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <User size={12} /> Bill To
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="invoice-buyer-name" className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Full Name *</label>
                    <input id="invoice-buyer-name" type="text" required value={createForm.buyerName} onChange={(e) => setCreateForm({ ...createForm, buyerName: e.target.value })}
                      placeholder="Ahmad Al-Nazer"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                  </div>
                  <div>
                    <label htmlFor="invoice-buyer-email" className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Email</label>
                    <input id="invoice-buyer-email" type="email" value={createForm.buyerEmail} onChange={(e) => setCreateForm({ ...createForm, buyerEmail: e.target.value })}
                      placeholder="ahmad@company.com"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                  </div>
                  <div>
                    <label htmlFor="invoice-buyer-phone" className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Phone</label>
                    <input id="invoice-buyer-phone" type="tel" value={createForm.buyerPhone} onChange={(e) => setCreateForm({ ...createForm, buyerPhone: e.target.value })}
                      placeholder="+962 7XX XXX XXX"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                  </div>
                  <div>
                    <label htmlFor="invoice-company-name" className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Company / Organization</label>
                    <input id="invoice-company-name" type="text" value={createForm.companyName} onChange={(e) => setCreateForm({ ...createForm, companyName: e.target.value })}
                      placeholder="Acme Corporation"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                  </div>
                </div>
                <div className="mt-3">
                  <label htmlFor="invoice-company-address" className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Billing Address</label>
                  <input id="invoice-company-address" type="text" value={createForm.companyAddress} onChange={(e) => setCreateForm({ ...createForm, companyAddress: e.target.value })}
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
                      {tier.name} - {formatJod(tier.price)} JOD
                    </button>
                  ))}
                </div>
                {createForm.ticketType && (
                  <div className="mt-2 flex items-center gap-2">
                    <label htmlFor="invoice-ticket-qty" className="text-[10px] text-gray-500 font-bold">QTY:</label>
                    <input id="invoice-ticket-qty" type="number" min="1" value={createForm.ticketQty} onChange={(e) => handleTicketQtyChange(parseInt(e.target.value) || 1)}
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
                      <input type="text" aria-label={`Line ${index + 1} description`} required={item.total > 0} value={item.description} onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                        placeholder="Item description..."
                        className="col-span-5 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-purple-500 outline-none" />
                      <input type="number" min="1" aria-label={`Line ${index + 1} quantity`} value={item.qty} onChange={(e) => updateLineItem(index, 'qty', parseInt(e.target.value) || 0)}
                        className="col-span-2 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-white text-xs text-center focus:border-purple-500 outline-none" />
                      <input type="number" step="0.001" min="0" aria-label={`Line ${index + 1} unit price in JOD`} value={item.unitPrice || ''} onChange={(e) => updateLineItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                        placeholder="0.000"
                        className="col-span-2 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-white text-xs text-right focus:border-purple-500 outline-none" />
                      <div className="col-span-2 text-right text-white text-xs font-bold pr-1">
                        {formatJod(item.total)}
                      </div>
                      <button type="button" aria-label={`Remove line ${index + 1}`} onClick={() => removeLineItem(index)} disabled={lineItems.length === 1}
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
                    <span className="text-white font-bold">{formatJod(subtotal)} JOD</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 shrink-0">Discount</span>
                    <input type="number" step="0.001" min="0" aria-label="Discount amount in JOD" value={createForm.discountAmount || ''} onChange={(e) => setCreateForm({ ...createForm, discountAmount: parseFloat(e.target.value) || 0 })}
                      placeholder="0.000"
                      className="w-24 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-red-400 text-right focus:border-purple-500 outline-none" />
                    <input type="text" aria-label="Discount reason" value={createForm.discountDescription} onChange={(e) => setCreateForm({ ...createForm, discountDescription: e.target.value })}
                      placeholder="Discount reason (optional)"
                      className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-gray-300 focus:border-purple-500 outline-none" />
                  </div>
                  <div className="border-t border-zinc-800 pt-2 mt-2 flex justify-between">
                    <span className="text-sm font-bold text-white">Total Due</span>
                    <span className="text-lg font-black text-ted-red">{formatJod(totalAmount)} <span className="text-xs">JOD</span></span>
                  </div>
                </div>
              </div>

              {/* Notes + Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="invoice-due-date" className="text-[10px] text-gray-500 font-bold uppercase block mb-1 flex items-center gap-1">
                    <Calendar size={10} /> Due Date
                  </label>
                  <input id="invoice-due-date" type="date" value={createForm.dueDate} onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none" />
                </div>
                <div>
                  <label htmlFor="invoice-notes" className="text-[10px] text-gray-500 font-bold uppercase block mb-1">Notes / Comments</label>
                  <textarea id="invoice-notes" value={createForm.notes} onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                    placeholder="Thank you notes, special terms, internal comments..."
                    rows={2}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white text-xs focus:border-purple-500 outline-none resize-none" />
                </div>
              </div>

              {/* Payment Instructions */}
              <div>
                <label htmlFor="invoice-payment-instructions" className="text-[10px] text-gray-500 font-bold uppercase block mb-1 flex items-center gap-1">
                  <DollarSign size={10} /> Payment Instructions <span className="text-gray-600 normal-case">(printed on invoice PDF)</span>
                </label>
                <textarea id="invoice-payment-instructions" value={createForm.paymentInstructions} onChange={(e) => setCreateForm({ ...createForm, paymentInstructions: e.target.value })}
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
                    <><FileText size={14} /> Create Invoice - {formatJod(totalAmount)} JOD</>
                  )}
                </button>
                <button type="button" disabled={isCreating} onClick={() => setShowCreate(false)}
                  className="px-6 py-3 bg-zinc-800 text-gray-300 font-bold text-sm rounded-xl hover:bg-zinc-700 transition-colors">
                  Cancel
                </button>
              </div>
            </form>
        </InvoiceDialog>
      )}

      {/* =================== INVOICE DETAIL DRAWER =================== */}
      {selectedInvoice && (
        <InvoiceDialog titleId="invoice-detail-title" close={() => setSelectedId(null)}>
            {/* Header */}
            <div className="invoice-dialog-heading p-5 border-b border-zinc-800">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[9px] text-purple-400 uppercase tracking-wider font-bold">Invoice</p>
                  <h2 id="invoice-detail-title" tabIndex={-1} className="text-xl font-black text-white font-mono">{selectedInvoice.invoice_number}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 text-[10px] font-bold rounded-full border ${getStatusColor(selectedInvoice.invoice_status)}`}>
                    {selectedInvoice.invoice_status}
                  </span>
                  <button aria-label="Close invoice details" onClick={() => setSelectedId(null)} className="p-1.5 text-gray-500 hover:text-white hover:bg-zinc-800 rounded-lg">
                    <XCircle size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Amount Card */}
              <div className="bg-gradient-to-br from-purple-900/20 to-purple-950/30 border border-purple-900/30 rounded-xl p-4 text-center">
                <p className="text-[10px] text-purple-300 uppercase font-bold">Invoice amount</p>
                <p className="text-3xl font-black text-white mt-1">{formatJod(selectedInvoice.amount)} <span className="text-lg text-purple-300">JOD</span></p>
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
                  <InfoRow label="Discount" value={`-${formatJod(selectedInvoice.discount_amount)} JOD ${selectedInvoice.discount_description ? `(${selectedInvoice.discount_description})` : ''}`} />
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
                          <p className="text-[9px] text-gray-500">{item.qty} × {formatJod(item.unitPrice || 0)} JOD</p>
                        </div>
                        <p className="text-xs font-bold text-white">{formatJod(item.total || 0)} JOD</p>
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
        </InvoiceDialog>
      )}
    </div>
  );
}

function InvoiceDialog({ titleId, close, wide, busy, children }: {
  titleId: string; close: () => void; wide?: boolean; busy?: boolean; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('[tabindex="-1"]')?.focus({ preventScroll: true });
    return () => {
      dialog?.close();
      opener?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog ref={ref} className={`invoice-dialog ${wide ? 'invoice-dialog-wide' : ''}`} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) close(); }}
      onClick={event => { if (!busy && event.target === event.currentTarget) close(); }}>
      <div>{children}</div>
    </dialog>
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
    <div className="min-w-0 break-words">
      <p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">{label}</p>
      <p className="text-sm text-white">{value || '-'}</p>
    </div>
  );
}
