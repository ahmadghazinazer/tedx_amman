import { adminFetch } from '../../utils/admin-fetch';
import React, { useEffect, useState, useCallback } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Download, Search, AlertCircle, CheckCircle2, XCircle, RefreshCw, ChevronDown, Eye, ScanLine, Check, Send, Trash2 } from 'lucide-react';
import { TICKET_TIERS } from '../../config/tickets';
import { useToast } from '../../components/Toast';
import OrderDetailDrawer from './OrderDetailDrawer';

export default function Registrations() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal State
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [isEditingMode, setIsEditingMode] = useState(false);
  const [editFormData, setEditFormData] = useState({ fullName: '', email: '', phoneNumber: '' });

  // Filters
  const [search, setSearch] = useState('');
  const [filterPayment, setFilterPayment] = useState('ALL');
  const [filterScanned, setFilterScanned] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterType, setFilterType] = useState('ALL');
  const [filterIssueType, setFilterIssueType] = useState('ALL');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkActionLoading, setIsBulkActionLoading] = useState(false);

  // Order Detail Drawer
  const [drawerTicketId, setDrawerTicketId] = useState<string | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const fetchRegistrations = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      setError('');
      const response = await adminFetch('/.netlify/functions/admin-api/registrations', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch registrations');
      const data = await response.json();
      setRegistrations(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [token]);

  useEffect(() => { fetchRegistrations(); }, [fetchRegistrations]);

  const refreshData = () => { setIsRefreshing(true); fetchRegistrations(false); };

  const filteredData = registrations.filter(reg => {
    const q = search.toLowerCase();
    const searchMatch = !q ||
      (reg.full_name?.toLowerCase() || '').includes(q) ||
      (reg.email?.toLowerCase() || '').includes(q) ||
      (reg.ticket_number?.toLowerCase() || '').includes(q) ||
      (reg.phone_number?.toLowerCase() || '').includes(q) ||
      (reg.organization?.toLowerCase() || '').includes(q) ||
      (reg.job_title?.toLowerCase() || '').includes(q) ||
      (reg.notes?.toLowerCase() || '').includes(q) ||
      (reg.order_id?.toLowerCase() || '').includes(q) ||
      (reg.orders?.id?.toLowerCase() || '').includes(q);

    const paymentMatch = filterPayment === 'ALL' ||
      (filterPayment === 'PAID' && reg.orders?.payment_status === 'PAID') ||
      (filterPayment === 'WAIVED' && (reg.orders?.payment_status === 'WAIVED' || reg.payment_status === 'WAIVED' || reg.issue_type === 'gifted')) ||
      (filterPayment === 'UNPAID' && !['PAID', 'WAIVED'].includes(reg.orders?.payment_status) && reg.issue_type !== 'gifted') ||
      (filterPayment === 'FAILED' && reg.orders?.payment_status === 'FAILED') ||
      (filterPayment === 'REFUNDED' && reg.orders?.payment_status === 'REFUNDED');

    const scanMatch = filterScanned === 'ALL' ||
      (filterScanned === 'SCANNED' && reg.scan_status === 'SCANNED') ||
      (filterScanned === 'NOT_SCANNED' && reg.scan_status !== 'SCANNED');

    const statusMatch = filterStatus === 'ALL' ||
      (filterStatus === 'VALID' && reg.status === 'VALID') ||
      (filterStatus === 'CANCELLED' && reg.status === 'CANCELLED');

    const typeMatch = filterType === 'ALL' || reg.ticket_type === filterType;

    const issueMatch = filterIssueType === 'ALL' || reg.issue_type === filterIssueType;

    let dateMatch = true;
    if (filterDateFrom && reg.created_at) {
      dateMatch = new Date(reg.created_at) >= new Date(filterDateFrom);
    }
    if (dateMatch && filterDateTo && reg.created_at) {
      const toDate = new Date(filterDateTo);
      toDate.setHours(23, 59, 59, 999);
      dateMatch = new Date(reg.created_at) <= toDate;
    }

    return searchMatch && paymentMatch && scanMatch && statusMatch && typeMatch && issueMatch && dateMatch;
  });

  useEffect(() => { setCurrentPage(1); }, [search, filterPayment, filterScanned, filterStatus, filterType, filterIssueType, filterDateFrom, filterDateTo]);

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const paginatedData = filteredData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Summary stats for current filter
  const summaryStats = {
    total: filteredData.length,
    paid: filteredData.filter(r => r.orders?.payment_status === 'PAID').length,
    waived: filteredData.filter(r => r.orders?.payment_status === 'WAIVED' || r.payment_status === 'WAIVED' || r.issue_type === 'gifted').length,
    unpaid: filteredData.filter(r => {
      const ps = r.orders?.payment_status || r.payment_status;
      return ps !== 'PAID' && ps !== 'WAIVED' && r.issue_type !== 'gifted';
    }).length,
    scanned: filteredData.filter(r => r.scan_status === 'SCANNED').length,
    revenue: filteredData.filter(r => r.orders?.payment_status === 'PAID').reduce((sum: number, r: any) => sum + (Number(r.orders?.net_amount) || 0), 0),
  };

  const getTicketSourceLabel = (reg: any) => {
    if (reg.order_id?.startsWith('ORD-INV-') || reg.orders?.payment_method === 'invitation' || reg.admin_note?.includes('Secure invitation RSVP')) return 'SECURE INVITATION RSVP';
    if (reg.issue_type === 'gifted') return 'GIFTED BY ADMIN';
    if (reg.issue_type === 'custom_price') return 'CUSTOM PRICED BY ADMIN';
    if (reg.issue_type === 'invoice_only') return 'INVOICE GENERATED BY ADMIN';
    if (reg.issue_type === 'ONLINE_PURCHASE' || reg.issue_type === 'online') {
      if (reg.orders?.promo_codes?.code || (reg.orders?.discount_amount > 0)) {
        return `DISCOUNTED ONLINE (${reg.orders?.promo_codes?.code || 'Code Applied'})`;
      }
      return 'PURCHASED ONLINE';
    }
    return reg.issue_type?.replace(/_/g, ' ').toUpperCase() || 'UNKNOWN';
  };

  const formatAdminDate = (value?: string | null) => value
    ? new Date(value).toLocaleString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman',
    })
    : 'Not recorded';

  const doExport = async (preset: string) => {
    const ExcelJS = (await import('exceljs')).default;
    setShowExportMenu(false);
    try {
      await adminFetch('/.netlify/functions/admin-api/log-export', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
    } catch (e) { console.error('Failed to log export', e); }

    let dataToExport = filteredData;
    if (preset === 'paid') dataToExport = filteredData.filter(r => r.orders?.payment_status === 'PAID');
    else if (preset === 'unpaid') dataToExport = filteredData.filter(r => r.orders?.payment_status !== 'PAID');
    else if (preset === 'scanned') dataToExport = filteredData.filter(r => r.scan_status === 'SCANNED');
    else if (preset === 'not_scanned') dataToExport = filteredData.filter(r => r.status === 'VALID' && r.scan_status !== 'SCANNED');
    else if (preset === 'gifted_manual') dataToExport = filteredData.filter(r => r.issue_type === 'gifted' || r.issue_type === 'manual' || r.issue_type === 'custom_price');

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Registrations');
    sheet.columns = [
      { header: 'Ticket Number', key: 'ticket_number', width: 20 },
      { header: 'Full Name', key: 'full_name', width: 30 },
      { header: 'Email', key: 'email', width: 35 },
      { header: 'Phone', key: 'phone_number', width: 20 },
      { header: 'Age', key: 'age', width: 8 },
      { header: 'Gender', key: 'sex', width: 10 },
      { header: 'Organization', key: 'organization', width: 30 },
      { header: 'Job Title', key: 'job_title', width: 30 },
      { header: 'Attendee Notes', key: 'attendee_notes', width: 45 },
      { header: 'Ticket Type', key: 'ticket_type', width: 25 },
      { header: 'Issue Type', key: 'issue_type', width: 20 },
      { header: 'Ticket Source', key: 'ticket_source', width: 35 },
      { header: 'Payment Status', key: 'payment_status', width: 15 },
      { header: 'Payment Method', key: 'payment_method', width: 15 },
      { header: 'Base Cost', key: 'base_cost', width: 12 },
      { header: 'Discount', key: 'discount', width: 12 },
      { header: 'Service Charge', key: 'service_charge', width: 12 },
      { header: 'Net Amount', key: 'net_amount', width: 12 },
      { header: 'Promo Code', key: 'promo_code', width: 15 },
      { header: 'Order ID', key: 'order_id', width: 20 },
      { header: 'Ticket Status', key: 'status', width: 12 },
      { header: 'Scanned?', key: 'scan_status', width: 12 },
      { header: 'Scan Date', key: 'scanned_at', width: 22 },
      { header: 'Admin Note', key: 'admin_note', width: 30 },
      { header: 'Created By Admin', key: 'created_by', width: 20 },
      { header: 'Registration Date', key: 'created_at', width: 22 },
    ];

    dataToExport.forEach(reg => {
      sheet.addRow({
        ticket_number: reg.ticket_number || reg.id,
        full_name: reg.full_name,
        email: reg.email,
        phone_number: reg.phone_number,
        age: reg.age,
        sex: reg.sex,
        organization: reg.organization || '',
        job_title: reg.job_title || '',
        attendee_notes: reg.notes || '',
        ticket_type: reg.ticket_type,
        issue_type: reg.issue_type,
        ticket_source: getTicketSourceLabel(reg),
        payment_status: reg.orders?.payment_status || 'UNKNOWN',
        payment_method: reg.orders?.payment_method || '',
        base_cost: reg.orders?.base_cost || 0,
        discount: reg.orders?.discount_amount || 0,
        service_charge: reg.orders?.service_charge || 0,
        net_amount: reg.orders?.net_amount || 0,
        promo_code: reg.orders?.promo_codes?.code || 'None',
        order_id: reg.order_id || reg.orders?.id || '',
        status: reg.status,
        scan_status: reg.scan_status,
        scanned_at: reg.scanned_at ? new Date(reg.scanned_at).toLocaleString() : '',
        admin_note: reg.admin_note || reg.orders?.admin_note || '',
        created_by: reg.created_by_admin?.username || '',
        created_at: reg.created_at ? new Date(reg.created_at).toLocaleString() : '',
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const presetLabel = preset === 'all' ? 'All' : preset.replace('_', '-').toUpperCase();
    a.download = `TEDxAmman_${presetLabel}_${new Date().toISOString().split('T')[0]}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleTicketAction = async (action: string) => {
    if ((action === 'deactivate' || action === 'reactivate') && !actionReason.trim()) {
      showToast('Please provide a mandatory reason for this action.', 'warning');
      return;
    }
    if (!window.confirm(`Are you sure you want to ${action} this ticket?`)) return;

    setIsActionLoading(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-ticket-actions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: selectedTicket.id, action, reason: actionReason })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Action failed');

      showToast(data.message, 'success');
      if (action === 'deactivate') {
        setSelectedTicket({ ...selectedTicket, status: 'CANCELLED' });
        setRegistrations(registrations.map(r => r.id === selectedTicket.id ? { ...r, status: 'CANCELLED' } : r));
      } else if (action === 'reactivate') {
        setSelectedTicket({ ...selectedTicket, status: 'VALID' });
        setRegistrations(registrations.map(r => r.id === selectedTicket.id ? { ...r, status: 'VALID' } : r));
      }
      setActionReason('');
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setIsActionLoading(false); }
  };

  const handleDeleteTicket = async () => {
    if (!actionReason.trim()) {
      showToast('Please provide a mandatory reason for this deletion.', 'warning');
      return;
    }
    if (!window.confirm(`Are you sure you want to PERMANENTLY DELETE this ticket for ${selectedTicket.full_name}? This action cannot be undone.`)) return;

    setIsActionLoading(true);
    try {
      const response = await adminFetch(`/.netlify/functions/admin-api/registrations/${selectedTicket.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Deletion failed');

      showToast('Ticket permanently deleted', 'success');
      setRegistrations(registrations.filter(r => r.id !== selectedTicket.id));
      setSelectedTicket(null);
      setActionReason('');
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setIsActionLoading(false); }
  };

  const handleEditSubmit = async () => {
    if (!editFormData.fullName.trim() || !editFormData.email.trim()) { showToast('Name and Email are required', 'warning'); return; }
    setIsActionLoading(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-edit-ticket', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: selectedTicket.id, fullName: editFormData.fullName, email: editFormData.email, phoneNumber: editFormData.phoneNumber })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to update ticket');
      showToast('Ticket updated successfully!', 'success');
      const updatedTicket = { ...selectedTicket, full_name: editFormData.fullName, email: editFormData.email, phone_number: editFormData.phoneNumber };
      setSelectedTicket(updatedTicket);
      setRegistrations(registrations.map(r => r.id === selectedTicket.id ? updatedTicket : r));
      setIsEditingMode(false);
    } catch (err: any) { showToast(err.message, 'error'); }
    finally { setIsActionLoading(false); }
  };

  // Bulk Actions
  const bulkExportSelected = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const selected = registrations.filter(r => selectedIds.has(r.id));
    if (selected.length === 0) return;
    // Reuse export logic with only selected data
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Selected Registrations');
    sheet.columns = [
      { header: 'Ticket Number', key: 'ticket_number', width: 20 },
      { header: 'Full Name', key: 'full_name', width: 30 },
      { header: 'Email', key: 'email', width: 35 },
      { header: 'Phone', key: 'phone_number', width: 20 },
      { header: 'Organization', key: 'organization', width: 30 },
      { header: 'Job Title', key: 'job_title', width: 30 },
      { header: 'Attendee Notes', key: 'attendee_notes', width: 45 },
      { header: 'Ticket Type', key: 'ticket_type', width: 25 },
      { header: 'Payment Status', key: 'payment_status', width: 15 },
      { header: 'Net Amount', key: 'net_amount', width: 12 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Scan Status', key: 'scan_status', width: 12 },
      { header: 'Source', key: 'source', width: 35 },
    ];
    selected.forEach(reg => {
      sheet.addRow({
        ticket_number: reg.ticket_number || reg.id,
        full_name: reg.full_name, email: reg.email, phone_number: reg.phone_number,
        organization: reg.organization || '', job_title: reg.job_title || '', attendee_notes: reg.notes || '',
        ticket_type: reg.ticket_type, payment_status: reg.orders?.payment_status || 'UNKNOWN',
        net_amount: reg.orders?.net_amount || 0, status: reg.status, scan_status: reg.scan_status,
        source: getTicketSourceLabel(reg),
      });
    });
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `TEDxAmman_Selected_${selected.length}_${new Date().toISOString().split('T')[0]}.xlsx`;
    a.click(); window.URL.revokeObjectURL(url);
  };

  const bulkResendEmails = async () => {
    const selected = registrations.filter(r => selectedIds.has(r.id) && r.status === 'VALID');
    if (selected.length === 0) { showToast('No valid tickets selected.', 'warning'); return; }
    if (!window.confirm(`Resend ticket emails to ${selected.length} attendees?`)) return;

    setIsBulkActionLoading(true);
    let successCount = 0;
    let failCount = 0;

    for (const reg of selected) {
      try {
        const response = await adminFetch('/.netlify/functions/admin-ticket-actions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticketId: reg.id, action: 'resend_email', reason: 'Bulk resend' })
        });
        if (response.ok) successCount++;
        else failCount++;
      } catch { failCount++; }
    }

    setIsBulkActionLoading(false);
    showToast(`Bulk resend complete: ${successCount} sent, ${failCount} failed.`, failCount > 0 ? 'warning' : 'success');
    setSelectedIds(new Set());
  };

  const bulkCancelTickets = async () => {
    const selected = registrations.filter(r => selectedIds.has(r.id) && r.status === 'VALID');
    if (selected.length === 0) { showToast('No valid tickets selected.', 'warning'); return; }
    const reason = window.prompt(`Cancelling ${selected.length} tickets. Enter reason:`);
    if (!reason?.trim()) { showToast('Reason is required.', 'warning'); return; }
    if (!window.confirm(`CONFIRM: Cancel ${selected.length} tickets? This action is logged.`)) return;

    setIsBulkActionLoading(true);
    let successCount = 0;
    let failCount = 0;

    for (const reg of selected) {
      try {
        const response = await adminFetch('/.netlify/functions/admin-ticket-actions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticketId: reg.id, action: 'deactivate', reason })
        });
        if (response.ok) {
          successCount++;
          setRegistrations(prev => prev.map(r => r.id === reg.id ? { ...r, status: 'CANCELLED' } : r));
        } else failCount++;
      } catch { failCount++; }
    }

    setIsBulkActionLoading(false);
    showToast(`Bulk cancel complete: ${successCount} cancelled, ${failCount} failed.`, failCount > 0 ? 'warning' : 'success');
    setSelectedIds(new Set());
  };

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-60 bg-zinc-800 rounded-lg" />
      <div className="h-12 bg-zinc-900 border border-zinc-800 rounded-xl" />
      <div className="h-96 bg-zinc-900 border border-zinc-800 rounded-xl" />
    </div>
  );
  if (error) return <div className="text-red-500"><AlertCircle className="inline mr-2" />{error}</div>;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white">Registrations</h1>
          <p className="text-gray-500 text-xs mt-1">Manage all tickets and attendees</p>
        </div>
        <div className="flex gap-2">
          <button onClick={refreshData} disabled={isRefreshing}
            className="flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} /> Refresh
          </button>

          {selectedIds.size > 0 && (
            <button onClick={() => window.print()}
              className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition-colors hide-on-print">
              <ScanLine size={14} /> Print {selectedIds.size} Badges
            </button>
          )}

          <div className="relative hide-on-print">
            <button onClick={() => setShowExportMenu(!showExportMenu)}
              className="flex items-center gap-2 px-3 py-2 bg-green-700 hover:bg-green-600 text-white text-xs font-bold rounded-lg transition-colors">
              <Download size={14} /> Export <ChevronDown size={12} />
            </button>
            {showExportMenu && (
              <div className="absolute right-0 top-full mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-50 py-1 min-w-[180px]">
                {[
                  { key: 'all', label: 'All (Current Filter)' },
                  { key: 'paid', label: 'Paid Only' },
                  { key: 'unpaid', label: 'Unpaid Only' },
                  { key: 'scanned', label: 'Scanned Only' },
                  { key: 'not_scanned', label: 'Not Scanned' },
                  { key: 'gifted_manual', label: 'Gifted / Manual' },
                ].map(opt => (
                  <button key={opt.key} onClick={() => doExport(opt.key)}
                    className="w-full text-left px-4 py-2 text-xs text-gray-300 hover:bg-zinc-800 hover:text-white transition-colors">
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Summary Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Showing</p>
          <p className="text-lg font-black text-white">{summaryStats.total}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Paid</p>
          <p className="text-lg font-black text-green-400">{summaryStats.paid}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Waived / Gifted</p>
          <p className="text-lg font-black text-purple-400">{summaryStats.waived}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Unpaid</p>
          <p className="text-lg font-black text-red-400">{summaryStats.unpaid}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Scanned</p>
          <p className="text-lg font-black text-blue-400">{summaryStats.scanned}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Revenue (paid only)</p>
          <p className="text-lg font-black text-ted-red">{summaryStats.revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })} <span className="text-xs font-normal text-gray-500">JOD</span></p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-2">
        <div className="col-span-2 sm:col-span-3 lg:col-span-2 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
          <input type="text" placeholder="Search name, email, phone, ticket #, order ID" value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-white text-xs focus:border-ted-red outline-none" />
        </div>
        <select value={filterPayment} onChange={(e) => setFilterPayment(e.target.value)} className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-ted-red outline-none">
          <option value="ALL">All Payments</option><option value="PAID">Paid</option><option value="WAIVED">Waived / Gifted</option><option value="UNPAID">Unpaid</option><option value="FAILED">Failed</option><option value="REFUNDED">Refunded</option>
        </select>
        <select value={filterScanned} onChange={(e) => setFilterScanned(e.target.value)} className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-ted-red outline-none">
          <option value="ALL">All Scan</option><option value="SCANNED">Scanned</option><option value="NOT_SCANNED">Not Scanned</option>
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-ted-red outline-none">
          <option value="ALL">All Status</option><option value="VALID">Valid</option><option value="CANCELLED">Cancelled</option>
        </select>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-ted-red outline-none">
          <option value="ALL">All Types</option>
          {TICKET_TIERS.map(tier => (<option key={tier.name} value={tier.name}>{tier.name}</option>))}
        </select>
        <select value={filterIssueType} onChange={(e) => setFilterIssueType(e.target.value)} className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-ted-red outline-none">
          <option value="ALL">All Sources</option>
          <option value="online">Online Purchase</option>
          <option value="ONLINE_PURCHASE">Online (Legacy)</option>
          <option value="gifted">Gifted</option>
          <option value="complimentary">Complimentary / Invitation</option>
          <option value="manual">Manual</option>
          <option value="custom_price">Custom Price</option>
          <option value="invoice_only">Invoice Only</option>
        </select>
        <div className="flex gap-1">
          <input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-white text-xs focus:border-ted-red outline-none" title="From date" />
          <input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-white text-xs focus:border-ted-red outline-none" title="To date" />
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="bg-ted-red/10 border border-ted-red/30 rounded-xl p-3 flex flex-col sm:flex-row items-center justify-between gap-3 animate-in">
          <div className="flex items-center gap-2">
            <Check size={14} className="text-ted-red" />
            <span className="text-sm font-bold text-white">{selectedIds.size} selected</span>
            <button onClick={() => setSelectedIds(new Set())} className="text-[10px] text-gray-400 hover:text-white underline ml-2">Clear</button>
            <button onClick={() => { const allIds = new Set(filteredData.map(r => r.id)); setSelectedIds(allIds); }}
              className="text-[10px] text-ted-red hover:text-red-300 underline">Select All {filteredData.length}</button>
          </div>
          <div className="flex gap-2">
            <button onClick={() => bulkExportSelected()} className="flex items-center gap-1 px-3 py-1.5 bg-green-700 hover:bg-green-600 text-white text-[10px] font-bold rounded-lg transition-colors">
              <Download size={12} /> Export Selected
            </button>
            {user?.role === 'Super Admin' && (
              <button onClick={() => bulkResendEmails()} disabled={isBulkActionLoading}
                className="flex items-center gap-1 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50">
                <Send size={12} /> {isBulkActionLoading ? 'Sending...' : 'Resend Emails'}
              </button>
            )}
            {user?.role === 'Super Admin' && (
              <button onClick={() => bulkCancelTickets()} disabled={isBulkActionLoading}
                className="flex items-center gap-1 px-3 py-1.5 bg-red-700 hover:bg-red-600 text-white text-[10px] font-bold rounded-lg transition-colors disabled:opacity-50">
                <Trash2 size={12} /> {isBulkActionLoading ? 'Processing...' : 'Cancel Tickets'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-950 border-b border-zinc-800 text-[10px] uppercase tracking-wider text-gray-500">
              <th className="p-3 w-8">
                <input type="checkbox" checked={paginatedData.length > 0 && paginatedData.every(r => selectedIds.has(r.id))}
                  onChange={(e) => {
                    const newSet = new Set(selectedIds);
                    paginatedData.forEach(r => e.target.checked ? newSet.add(r.id) : newSet.delete(r.id));
                    setSelectedIds(newSet);
                  }}
                  className="rounded border-zinc-600 bg-zinc-800 text-ted-red focus:ring-ted-red" />
              </th>
              <th className="p-3 font-medium">Attendee</th>
              <th className="p-3 font-medium">Ticket / Type</th>
              <th className="p-3 font-medium">Payment</th>
              <th className="p-3 font-medium">Issued / Delivery</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 font-medium">Scan</th>
              <th className="p-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50">
            {filteredData.length === 0 ? (
              <tr><td colSpan={8} className="p-8 text-center text-gray-500 text-sm">No registrations found.</td></tr>
            ) : (
              paginatedData.map((reg) => (
                <tr key={reg.id} className={`hover:bg-zinc-800/30 transition-colors ${selectedIds.has(reg.id) ? 'bg-ted-red/5' : ''}`}>
                  <td className="p-3 w-8">
                    <input type="checkbox" checked={selectedIds.has(reg.id)}
                      onChange={(e) => {
                        const newSet = new Set(selectedIds);
                        if (e.target.checked) newSet.add(reg.id); else newSet.delete(reg.id);
                        setSelectedIds(newSet);
                      }}
                      className="rounded border-zinc-600 bg-zinc-800 text-ted-red focus:ring-ted-red" />
                  </td>
                  <td className="p-3">
                    <p className="text-white font-semibold text-sm">{reg.full_name}</p>
                    <p className="text-gray-500 text-[11px]">{reg.email}</p>
                    {(reg.organization || reg.job_title) && (
                      <p className="mt-1 max-w-[260px] text-[10px] leading-relaxed text-zinc-400">
                        {[reg.organization, reg.job_title].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {(reg.order_id?.startsWith('ORD-INV-') || reg.orders?.payment_method === 'invitation') && !reg.organization && !reg.job_title && (
                      <p className="mt-1 text-[9px] italic text-zinc-600">Professional details not provided</p>
                    )}
                    {reg.notes && <p className="mt-1 inline-flex rounded border border-zinc-700 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-zinc-400">Attendee note saved</p>}
                    {reg.invitation_identity_edited && (
                      <p className="mt-1 inline-flex rounded border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-red-300">Invited identity changed</p>
                    )}
                  </td>
                  <td className="p-3">
                    <p className="text-gray-300 text-xs font-mono">{reg.ticket_number || reg.id.split('-')[0]}</p>
                    <p className="text-ted-red text-[10px] font-bold">{reg.ticket_type}</p>
                    <p className="text-gray-600 text-[9px] font-bold tracking-wider mt-0.5">{getTicketSourceLabel(reg)}</p>
                  </td>
                  <td className="p-3">
                    {reg.orders?.payment_status === 'PAID' ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-green-500/10 text-green-500 text-[9px] font-bold rounded uppercase"><CheckCircle2 size={10} /> Paid</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-red-500/10 text-red-400 text-[9px] font-bold rounded uppercase"><XCircle size={10} /> {reg.orders?.payment_status || 'UNPAID'}</span>
                    )}
                    <p className="text-gray-500 text-[10px] mt-0.5">{reg.orders?.net_amount || 0} JOD</p>
                  </td>
                  <td className="p-3 min-w-[155px]">
                    <p className="text-gray-300 text-[10px] font-semibold">{formatAdminDate(reg.created_at)}</p>
                    <p className="text-gray-600 text-[9px] mt-1">
                      {reg.created_by_admin?.username ? `By ${reg.created_by_admin.username}` : 'Automated issuance'}
                    </p>
                    {reg.emailed_at ? (
                      <p className="text-emerald-400 text-[9px] font-bold mt-1">EMAIL SENT · {formatAdminDate(reg.emailed_at)}</p>
                    ) : (
                      <p className="text-amber-400 text-[9px] font-bold mt-1">EMAIL TIME NOT RECORDED</p>
                    )}
                  </td>
                  <td className="p-3">
                    <span className={`inline-flex px-1.5 py-0.5 text-[9px] font-bold rounded uppercase ${reg.status === 'VALID' ? 'bg-green-900/20 text-green-400' : 'bg-red-900/20 text-red-400'}`}>
                      {reg.status}
                    </span>
                  </td>
                  <td className="p-3">
                    {reg.scan_status === 'SCANNED' ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-blue-500/10 text-blue-400 text-[9px] font-bold rounded uppercase"><ScanLine size={10} /> In</span>
                    ) : (
                      <span className="text-[9px] text-gray-600">-</span>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <button onClick={() => setDrawerTicketId(reg.id)}
                      className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-gray-300 hover:text-white rounded-lg transition-colors" title="View Full Details">
                      <Eye size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-xl p-3">
          <span className="text-xs text-gray-500">
            {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filteredData.length)} of {filteredData.length}
          </span>
          <div className="flex gap-1">
            <button onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}
              className="px-3 py-1.5 bg-zinc-800 text-white rounded text-xs hover:bg-zinc-700 disabled:opacity-40">Prev</button>
            <div className="flex items-center px-3 text-xs font-bold text-white">{currentPage} / {totalPages}</div>
            <button onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}
              className="px-3 py-1.5 bg-zinc-800 text-white rounded text-xs hover:bg-zinc-700 disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      {/* ====== TICKET DETAIL MODAL ====== */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setSelectedTicket(null)}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="flex justify-between items-center p-5 border-b border-zinc-800 sticky top-0 bg-zinc-900 z-10">
              <div>
                <h3 className="text-lg font-bold text-white">{selectedTicket.full_name}</h3>
                <p className="text-xs text-gray-500">{selectedTicket.ticket_number || selectedTicket.id}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-1 text-[10px] font-bold rounded uppercase ${selectedTicket.status === 'VALID' ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400'}`}>
                  {selectedTicket.status}
                </span>
                <button onClick={() => setSelectedTicket(null)} className="p-1 text-gray-500 hover:text-white"><XCircle size={20} /></button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {/* Attendee Info */}
              <section>
                <div className="flex justify-between items-center mb-3">
                  <h4 className="text-xs font-bold text-ted-red uppercase tracking-wider">Attendee Information</h4>
                  {user?.role !== 'Check-in Scanner' && user?.role !== 'Read-only Viewer' && (
                    <button onClick={() => setIsEditingMode(!isEditingMode)} className="text-[10px] text-blue-400 hover:text-blue-300 underline">
                      {isEditingMode ? 'Cancel' : 'Edit'}
                    </button>
                  )}
                </div>
                {isEditingMode ? (
                  <div className="space-y-2 bg-zinc-800/50 border border-zinc-700 p-3 rounded-lg">
                    <div>
                      <label className="text-[10px] text-gray-500 uppercase mb-0.5 block">Full Name</label>
                      <input type="text" value={editFormData.fullName} onChange={(e) => setEditFormData({ ...editFormData, fullName: e.target.value })} className="w-full bg-black border border-zinc-700 rounded p-2 text-white text-sm" />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-500 uppercase mb-0.5 block">Email</label>
                      <input type="email" value={editFormData.email} onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })} className="w-full bg-black border border-zinc-700 rounded p-2 text-white text-sm" />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-500 uppercase mb-0.5 block">Phone</label>
                      <input type="text" value={editFormData.phoneNumber} onChange={(e) => setEditFormData({ ...editFormData, phoneNumber: e.target.value })} className="w-full bg-black border border-zinc-700 rounded p-2 text-white text-sm" />
                    </div>
                    <button onClick={handleEditSubmit} disabled={isActionLoading}
                      className="w-full mt-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded text-xs transition-colors disabled:opacity-50">
                      {isActionLoading ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <InfoRow label="Full Name" value={selectedTicket.full_name} />
                    <InfoRow label="Email" value={selectedTicket.email} />
                    <InfoRow label="Phone" value={selectedTicket.phone_number} />
                    <InfoRow label="Age" value={selectedTicket.age} />
                    <InfoRow label="Gender" value={selectedTicket.sex} />
                    <InfoRow label="Registered" value={selectedTicket.created_at ? new Date(selectedTicket.created_at).toLocaleString() : 'N/A'} />
                  </div>
                )}
              </section>

              {/* Ticket Details */}
              <section>
                <h4 className="text-xs font-bold text-ted-red uppercase tracking-wider mb-3">Ticket Details</h4>
                <div className="grid grid-cols-2 gap-3">
                  <InfoRow label="Ticket Type" value={selectedTicket.ticket_type} highlight />
                  <InfoRow label="Source" value={getTicketSourceLabel(selectedTicket)} />
                  <InfoRow label="Order ID" value={selectedTicket.order_id || selectedTicket.orders?.id || 'N/A'} mono />
                  <InfoRow label="Ticket Number" value={selectedTicket.ticket_number || selectedTicket.id.split('-')[0]} mono />
                  {selectedTicket.admin_note && <div className="col-span-2"><InfoRow label="Admin Note" value={selectedTicket.admin_note} /></div>}
                  {selectedTicket.created_by_admin?.username && <InfoRow label="Created By Admin" value={selectedTicket.created_by_admin.username} />}
                </div>
              </section>

              {/* Financial Details */}
              <section>
                <h4 className="text-xs font-bold text-ted-red uppercase tracking-wider mb-3">Financial Details</h4>
                <div className="grid grid-cols-2 gap-3">
                  <InfoRow label="Payment Status" value={selectedTicket.orders?.payment_status || 'UNKNOWN'} badge={selectedTicket.orders?.payment_status === 'PAID' ? 'green' : 'red'} />
                  <InfoRow label="Payment Method" value={selectedTicket.orders?.payment_method?.replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) || 'N/A'} />
                  <InfoRow label="Base Cost" value={`${selectedTicket.orders?.base_cost || 0} JOD`} />
                  <InfoRow label="Discount" value={`-${selectedTicket.orders?.discount_amount || 0} JOD`} />
                  <InfoRow label="Service Charge" value={`+${selectedTicket.orders?.service_charge || 0} JOD`} />
                  <InfoRow label="Net Amount" value={`${selectedTicket.orders?.net_amount || 0} JOD`} highlight />
                  {selectedTicket.orders?.promo_codes?.code && (
                    <InfoRow label="Promo Code" value={`${selectedTicket.orders.promo_codes.code} (${selectedTicket.orders.promo_codes.discount_type}: ${selectedTicket.orders.promo_codes.discount_value})`} />
                  )}
                  {selectedTicket.orders?.paid_at && (
                    <InfoRow label="Paid At" value={new Date(selectedTicket.orders.paid_at).toLocaleString()} />
                  )}
                  {selectedTicket.orders?.invoice_status && selectedTicket.orders.invoice_status !== 'NONE' && (
                    <InfoRow label="Invoice Status" value={selectedTicket.orders.invoice_status} />
                  )}
                </div>
              </section>

              {/* Check-in Info */}
              {selectedTicket.scan_status === 'SCANNED' && (
                <section className="bg-blue-900/10 border border-blue-900/20 rounded-lg p-3">
                  <h4 className="text-[10px] text-blue-400 uppercase tracking-wider font-bold mb-2">Check-In Details</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <InfoRow label="Scanned At" value={selectedTicket.scanned_at ? new Date(selectedTicket.scanned_at).toLocaleString() : 'Unknown'} />
                    <InfoRow label="Scanned By" value={selectedTicket.scanned_by_admin?.username || selectedTicket.scanned_by_admin_id || 'Not recorded'} />
                  </div>
                </section>
              )}

              {/* Cancellation Info */}
              {selectedTicket.status === 'CANCELLED' && (
                <section className="bg-red-900/10 border border-red-900/20 rounded-lg p-3">
                  <h4 className="text-[10px] text-red-400 uppercase tracking-wider font-bold mb-2">Cancellation Details</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <InfoRow label="Cancelled At" value={selectedTicket.cancelled_at ? new Date(selectedTicket.cancelled_at).toLocaleString() : 'Unknown'} />
                    <InfoRow label="Cancelled By" value={selectedTicket.cancelled_by_admin?.username || selectedTicket.cancelled_by_admin_id || 'Not recorded'} />
                  </div>
                </section>
              )}

              {/* Super Admin Controls */}
              {user?.role === 'Super Admin' && (
                <section className="border-t border-zinc-800 pt-5">
                  <h4 className="text-xs font-bold text-ted-red mb-3 uppercase tracking-wider flex items-center gap-2">
                    <AlertCircle size={14} /> Super Admin Controls
                  </h4>
                  <textarea value={actionReason} onChange={(e) => setActionReason(e.target.value)}
                    placeholder="Mandatory reason for deactivation/reactivation..."
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-white text-xs mb-3 focus:border-ted-red outline-none min-h-[60px]" />
                  <div className="flex flex-col gap-2">
                    {selectedTicket.status !== 'CANCELLED' ? (
                      <button onClick={() => handleTicketAction('deactivate')} disabled={isActionLoading}
                        className="w-full py-2.5 bg-red-600/10 border border-red-600/30 text-red-400 rounded-lg hover:bg-red-600 hover:text-white transition-colors font-bold text-xs disabled:opacity-50">
                        {isActionLoading ? 'Processing...' : 'Deactivate Ticket'}
                      </button>
                    ) : (
                      <button onClick={() => handleTicketAction('reactivate')} disabled={isActionLoading}
                        className="w-full py-2.5 bg-green-600/10 border border-green-600/30 text-green-400 rounded-lg hover:bg-green-600 hover:text-white transition-colors font-bold text-xs disabled:opacity-50">
                        {isActionLoading ? 'Processing...' : 'Reactivate Ticket'}
                      </button>
                    )}
                    <button onClick={() => handleTicketAction('resend_email')} disabled={isActionLoading}
                      className="w-full py-2.5 bg-blue-600/10 border border-blue-600/30 text-blue-400 rounded-lg hover:bg-blue-600 hover:text-white transition-colors font-bold text-xs disabled:opacity-50">
                      {isActionLoading ? 'Processing...' : 'Resend Ticket Email (PDF)'}
                    </button>
                    <button onClick={handleDeleteTicket} disabled={isActionLoading}
                      className="w-full py-2.5 mt-2 bg-red-900/20 border border-red-900/50 text-red-500 rounded-lg hover:bg-red-800 hover:text-white transition-colors font-bold text-xs disabled:opacity-50 flex items-center justify-center gap-2">
                      <Trash2 size={14} /> {isActionLoading ? 'Processing...' : 'Permanently Delete'}
                    </button>
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====== ORDER DETAIL DRAWER (New) ====== */}
      {drawerTicketId && (
        <OrderDetailDrawer
          ticketId={drawerTicketId}
          onClose={() => setDrawerTicketId(null)}
          onRefresh={refreshData}
        />
      )}

      {/* Print Badges Container */}
      <div className="show-on-print hidden badge-print-container">
        {registrations.filter(r => selectedIds.has(r.id)).map((reg, index) => (
          <div key={reg.id} className="badge-page">
            <div className="badge-card">
              <div className="badge-header">
                <h1 style={{ color: '#e62b1e', margin: 0, fontSize: '24px', fontWeight: '900', letterSpacing: '-1px' }}>TEDx<span style={{ color: '#000', fontWeight: '300' }}>Amman</span></h1>
              </div>
              <div className="badge-body">
                <h2 className="badge-name">{reg.full_name}</h2>
                {reg.job_title && <p className="badge-title">{reg.job_title}</p>}
                {reg.organization && <p className="badge-org">{reg.organization}</p>}
                <div className="badge-qr">
                  <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${reg.ticket_number}`} alt="QR Code" width="120" height="120" />
                </div>
              </div>
              <div className="badge-footer">
                <span className="badge-tier">{reg.ticket_type}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden; }
          .hide-on-print { display: none !important; }
          .show-on-print, .show-on-print * { visibility: visible; }
          .show-on-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            display: block !important;
          }

          @page { margin: 0; size: 4in 3in landscape; }

          .badge-page {
            width: 4in;
            height: 3in;
            page-break-after: always;
            box-sizing: border-box;
            padding: 0.25in;
            display: flex;
            align-items: center;
            justify-content: center;
            background: white;
          }

          .badge-card {
            width: 100%;
            height: 100%;
            border: 2px solid #000;
            border-radius: 8px;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            font-family: 'Inter', sans-serif;
          }

          .badge-header {
            padding: 10px;
            text-align: center;
            border-bottom: 2px solid #000;
          }

          .badge-body {
            flex: 1;
            padding: 15px;
            text-align: center;
            position: relative;
          }

          .badge-name {
            font-size: 20px;
            font-weight: 900;
            margin: 0 0 5px 0;
            text-transform: uppercase;
            color: #000;
          }

          .badge-title, .badge-org {
            font-size: 12px;
            margin: 0;
            color: #444;
          }

          .badge-qr {
            margin-top: 10px;
            display: flex;
            justify-content: center;
          }

          .badge-footer {
            background: #e62b1e;
            color: white;
            padding: 8px;
            text-align: center;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 14px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>
    </div>
  );
}

// Info row sub-component for the detail modal
function InfoRow({ label, value, highlight, mono, badge }: { label: string, value: string | number, highlight?: boolean, mono?: boolean, badge?: string }) {
  return (
    <div>
      <p className="text-[9px] text-gray-600 uppercase tracking-wider font-bold">{label}</p>
      {badge ? (
        <span className={`inline-flex px-1.5 py-0.5 text-xs font-bold rounded ${badge === 'green' ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400'}`}>{value}</span>
      ) : (
        <p className={`text-sm ${highlight ? 'text-ted-red font-bold' : 'text-white'} ${mono ? 'font-mono text-xs' : ''}`}>{value || '-'}</p>
      )}
    </div>
  );
}
