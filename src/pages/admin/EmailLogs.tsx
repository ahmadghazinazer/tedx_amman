import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Mail, Search, RefreshCw, AlertCircle, Clock, Filter, ChevronDown, ChevronLeft, ChevronRight, Download, Calendar } from 'lucide-react';
import { fetchNetlifyFunction } from '../../utils/api';
import EmailDeliveryQueue from '../../components/admin/EmailDeliveryQueue';

export default function EmailLogs() {
  const { token } = useAdminAuth();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [knownTypes, setKnownTypes] = useState<string[]>([]);
  const latestRequest = useRef(0);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  // Date filter
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');

  const fetchLogs = useCallback(async (showLoading = true) => {
    const request = ++latestRequest.current;
    if (showLoading) setLoading(true);
    try {
      let endpoint = 'admin-api/email-logs?limit=500';
      if (filterType !== 'ALL') endpoint += `&emailType=${encodeURIComponent(filterType)}`;
      if (search) endpoint += `&recipient=${encodeURIComponent(search)}`;

      const response = await fetchNetlifyFunction(endpoint, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!response.ok) throw new Error('Failed to fetch email logs');
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Invalid email logs response');
      if (request !== latestRequest.current) return;
      setLogs(data); setError(''); setCurrentPage(1);
      setKnownTypes(current => [...new Set([...current,...data.map(log => String(log.email_type))])].sort());
    } catch (err: unknown) { if (request === latestRequest.current) setError(err instanceof Error ? err.message : 'Unable to load email logs'); }
    finally { if (request === latestRequest.current) { setLoading(false); setIsRefreshing(false); } }
  }, [token, filterType, search]);

  useEffect(() => {
    const timer = setTimeout(() => { void fetchLogs(false); }, 300);
    return () => { clearTimeout(timer); latestRequest.current++; };
  }, [fetchLogs]);

  const exportLogs = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Email Logs');
    sheet.columns = [
      { header: 'Recipient', key: 'sent_to', width: 35 },
      { header: 'Email Type', key: 'email_type', width: 25 },
      { header: 'Status', key: 'delivery_status', width: 15 },
      { header: 'Resend Count', key: 'resend_count', width: 12 },
      { header: 'Sent At', key: 'created_at', width: 22 },
    ];
    filteredByDate.forEach(log => {
      sheet.addRow({
        sent_to: log.sent_to,
        email_type: log.email_type,
        delivery_status: log.delivery_status,
        resend_count: log.resend_count || 0,
        created_at: log.created_at ? new Date(log.created_at).toLocaleString() : '',
      });
    });
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TEDxAmman_EmailLogs_${new Date().toISOString().split('T')[0]}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Get unique email types for filter
  const emailTypes = knownTypes;

  const getTypeColor = (type: string) => {
    if (type.includes('TICKET')) return 'text-blue-400 bg-blue-900/20 border-blue-900/30';
    if (type.includes('INVOICE')) return 'text-purple-400 bg-purple-900/20 border-purple-900/30';
    if (type.includes('REMINDER')) return 'text-yellow-400 bg-yellow-900/20 border-yellow-900/30';
    if (type.includes('RESEND')) return 'text-orange-400 bg-orange-900/20 border-orange-900/30';
    if (type.includes('ALERT')) return 'text-red-400 bg-red-900/20 border-red-900/30';
    if (type.includes('BROADCAST')) return 'text-green-400 bg-green-900/20 border-green-900/30';
    return 'text-gray-400 bg-zinc-800 border-zinc-700';
  };

  const getStatusColor = (status: string) => {
    if (status === 'SENT') return 'text-green-400';
    if (status === 'FAILED') return 'text-red-400';
    if (status === 'PENDING') return 'text-yellow-400';
    return 'text-gray-400';
  };

  // Date filtering + pagination
  const filteredByDate = useMemo(() => {
    return logs.filter(l => {
      if (filterDateFrom) {
        const d = l.created_at ? new Date(l.created_at).toLocaleDateString('en-CA', {timeZone:'Asia/Amman'}) : '';
        if (d < filterDateFrom) return false;
      }
      if (filterDateTo) {
        const d = l.created_at ? new Date(l.created_at).toLocaleDateString('en-CA', {timeZone:'Asia/Amman'}) : '';
        if (d > filterDateTo) return false;
      }
      return true;
    });
  }, [logs, filterDateFrom, filterDateTo]);

  const totalPages = Math.max(1, Math.ceil(filteredByDate.length / itemsPerPage));
  const paginatedLogs = filteredByDate.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-48 bg-zinc-800 rounded-lg" />
      <div className="h-12 bg-zinc-900 border border-zinc-800 rounded-xl" />
      <div className="h-96 bg-zinc-900 border border-zinc-800 rounded-xl" />
    </div>
  );

  return (
    <div className="space-y-5">
      <EmailDeliveryQueue />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Mail size={22} className="text-blue-400" /> Email Logs
          </h1>
          <p className="text-gray-500 text-xs mt-1">{logs.length} email records · Latest 500 matching records · Date filters use Amman time</p>
          <p className="text-gray-600 text-[10px] mt-1">Resend from the originating module so the actual message is rebuilt, delivered, and tracked.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setIsRefreshing(true); fetchLogs(false); }} disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={exportLogs} disabled={!!error || !filteredByDate.length}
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Total Sent</p>
          <p className="text-lg font-black text-white">{logs.filter(l => l.delivery_status === 'SENT').length}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Resends</p>
          <p className="text-lg font-black text-orange-400">{logs.filter(l => l.email_type?.startsWith('RESEND')).length}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Unique Recipients</p>
          <p className="text-lg font-black text-blue-400">{new Set(logs.map(l => l.sent_to)).size}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Email Types</p>
          <p className="text-lg font-black text-purple-400">{emailTypes.length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 flex flex-col sm:flex-row gap-2">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
          <input type="text" placeholder="Search by recipient email..." value={search} onChange={(e) => setSearch(e.target.value)}
            aria-label="Search email recipients"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-white text-xs focus:border-ted-red outline-none" />
        </div>
        <select aria-label="Email type" value={filterType} onChange={(e) => setFilterType(e.target.value)}
          className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-xs focus:border-ted-red outline-none">
          <option value="ALL">All Types</option>
          {emailTypes.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
        </select>
        <input type="date" aria-label="Emails from date" value={filterDateFrom} onChange={(e) => { setFilterDateFrom(e.target.value); setCurrentPage(1); }} placeholder="From"
          className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-white text-xs focus:border-ted-red outline-none w-32" />
        <input type="date" aria-label="Emails to date" value={filterDateTo} onChange={(e) => { setFilterDateTo(e.target.value); setCurrentPage(1); }} placeholder="To"
          className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-2 text-white text-xs focus:border-ted-red outline-none w-32" />
      </div>

      {/* Email Logs Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-950 border-b border-zinc-800 text-[10px] uppercase tracking-wider text-gray-500">
              <th className="p-3 font-medium">Recipient</th>
              <th className="p-3 font-medium">Type</th>
              <th className="p-3 font-medium">Details</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 font-medium">Resends</th>
              <th className="p-3 font-medium">Sent At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50">
            {paginatedLogs.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-gray-500 text-sm">No email logs found.</td></tr>
            ) : (
              paginatedLogs.map((log) => (
                <tr key={log.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="p-3">
                    <p className="text-white text-xs font-medium">{log.sent_to}</p>
                  </td>
                  <td className="p-3">
                    <span className={`inline-flex px-1.5 py-0.5 text-[9px] font-bold rounded border ${getTypeColor(log.email_type)}`}>
                      {log.email_type?.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-col gap-1 text-[11px]">
                      {log.admin_users?.username && (
                        <span className="text-gray-400">Sent by: <strong className="text-white">{log.admin_users.username}</strong></span>
                      )}
                      {log.metadata?.sponsorName && (
                        <span className="text-gray-400">Sponsor: <strong className="text-blue-400">{log.metadata.sponsorName}</strong></span>
                      )}
                      {log.metadata?.industry && (
                        <span className="text-gray-400">Industry: {log.metadata.industry}</span>
                      )}
                      {log.metadata?.testMode && (
                        <span className="text-orange-400 font-bold">[TEST MODE]</span>
                      )}
                      {!log.admin_users?.username && !log.metadata && (
                        <span className="text-gray-600">-</span>
                      )}
                    </div>
                  </td>
                  <td className="p-3">
                    <span className={`text-xs font-bold ${getStatusColor(log.delivery_status)}`}>
                      {log.delivery_status}
                    </span>
                  </td>
                  <td className="p-3">
                    {(log.resend_count || 0) > 0 ? (
                      <span className="text-orange-400 text-xs font-bold">{log.resend_count}×</span>
                    ) : (
                      <span className="text-gray-600 text-xs">-</span>
                    )}
                  </td>
                  <td className="p-3 text-xs text-gray-400">
                    {log.created_at ? new Date(log.created_at).toLocaleString() : '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-500">
            Showing {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filteredByDate.length)} of {filteredByDate.length}
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}
              className="p-1.5 text-gray-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors disabled:opacity-30">
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let pageNum: number;
              if (totalPages <= 5) { pageNum = i + 1; }
              else if (currentPage <= 3) { pageNum = i + 1; }
              else if (currentPage >= totalPages - 2) { pageNum = totalPages - 4 + i; }
              else { pageNum = currentPage - 2 + i; }
              return (
                <button key={pageNum} onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 text-xs font-bold rounded-lg transition-colors ${currentPage === pageNum ? 'bg-ted-red text-white' : 'text-gray-400 hover:text-white hover:bg-zinc-800'}`}>
                  {pageNum}
                </button>
              );
            })}
            <button onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages}
              className="p-1.5 text-gray-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors disabled:opacity-30">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
