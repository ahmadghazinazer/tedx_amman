import { adminFetch } from '../../utils/admin-fetch';
import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { AlertCircle, History, RefreshCw, Search, Download, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Filter, X, Trash2, Loader2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useToast } from '../../components/Toast';

const ACTION_COLORS: Record<string, string> = {
  LOGIN: 'bg-blue-900/20 text-blue-400 border-blue-900/30',
  FAILED_LOGIN: 'bg-red-900/20 text-red-400 border-red-900/30',
  CANCEL_TICKET: 'bg-red-900/20 text-red-400 border-red-900/30',
  VOID_TICKET: 'bg-red-900/20 text-red-400 border-red-900/30',
  MARK_PAID: 'bg-emerald-900/20 text-emerald-400 border-emerald-900/30',
  MARK_WAIVED: 'bg-purple-900/20 text-purple-400 border-purple-900/30',
  CREATE_INVOICE: 'bg-indigo-900/20 text-indigo-400 border-indigo-900/30',
  SEND_INVOICE: 'bg-cyan-900/20 text-cyan-400 border-cyan-900/30',
  UPDATE_INVOICE: 'bg-amber-900/20 text-amber-400 border-amber-900/30',
  CREATE_PROMO: 'bg-teal-900/20 text-teal-400 border-teal-900/30',
  DELETE_PROMO: 'bg-orange-900/20 text-orange-400 border-orange-900/30',
  ISSUE_TICKET: 'bg-green-900/20 text-green-400 border-green-900/30',
  EDIT_TICKET: 'bg-yellow-900/20 text-yellow-400 border-yellow-900/30',
  BROADCAST_EMAIL: 'bg-pink-900/20 text-pink-400 border-pink-900/30',
  UPDATE_INVENTORY: 'bg-violet-900/20 text-violet-400 border-violet-900/30',
  RESEND_EMAIL: 'bg-sky-900/20 text-sky-400 border-sky-900/30',
};

const DEFAULT_ACTION_COLOR = 'bg-zinc-800 text-gray-300 border-zinc-700';

interface AuditLogRecord {
  id: string;
  action: string;
  reason?: string | null;
  entity_id?: string | null;
  admin_note?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  created_at: string;
  old_value_json?: string | null;
  new_value_json?: string | null;
  admin_users?: { username: string } | null;
}

export default function AuditLogs() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Filters
  const [filterAction, setFilterAction] = useState('ALL');
  const [filterAdmin, setFilterAdmin] = useState('ALL');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  // Expansion
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/audit-logs', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch audit logs');
      const data = await response.json();
      setLogs(data || []);
      setError('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch audit logs');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const deleteLog = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (user?.role !== 'Super Admin') return;
    if (!window.confirm("CRITICAL WARNING:\n\nAre you sure you want to PERMANENTLY DELETE this audit log? This will remove the historical record of an admin action.\n\nThis deletion will itself be logged and an immediate alert will be sent to the security team. Proceed?")) return;

    setDeletingId(id);
    try {
      const response = await adminFetch(`/.netlify/functions/admin-api/audit-logs/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to delete audit log');

      showToast('Log deleted. Security team has been notified.', 'success');
      setLogs(current => current.filter(l => l.id !== id));
      if (expandedId === id) setExpandedId(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete audit log', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  // Derived data
  const actionTypes = useMemo(() => [...new Set(logs.map(l => l.action).filter(Boolean))].sort(), [logs]);
  const adminNames = useMemo(() => [...new Set(logs.map(l => l.admin_users?.username).filter(Boolean))].sort(), [logs]);

  // Filtering
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // Text search
      if (search) {
        const s = search.toLowerCase();
        const matchesSearch =
          (log.action?.toLowerCase() || '').includes(s) ||
          (log.reason?.toLowerCase() || '').includes(s) ||
          (log.admin_users?.username?.toLowerCase() || '').includes(s) ||
          (log.entity_id?.toLowerCase() || '').includes(s) ||
          (log.admin_note?.toLowerCase() || '').includes(s);
        if (!matchesSearch) return false;
      }
      // Action filter
      if (filterAction !== 'ALL' && log.action !== filterAction) return false;
      // Admin filter
      if (filterAdmin !== 'ALL' && log.admin_users?.username !== filterAdmin) return false;
      // Date range
      if (filterDateFrom) {
        const logDate = new Date(log.created_at).toISOString().split('T')[0];
        if (logDate < filterDateFrom) return false;
      }
      if (filterDateTo) {
        const logDate = new Date(log.created_at).toISOString().split('T')[0];
        if (logDate > filterDateTo) return false;
      }
      return true;
    });
  }, [logs, search, filterAction, filterAdmin, filterDateFrom, filterDateTo]);

  // Pagination
  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);
  const paginatedLogs = filteredLogs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Reset page when filters change
  useEffect(() => { setCurrentPage(1); }, [search, filterAction, filterAdmin, filterDateFrom, filterDateTo]);

  if (user?.role !== 'Super Admin') {
    return <Navigate to="/admin" replace />;
  }

  const getActionColor = (action: string) => ACTION_COLORS[action] || DEFAULT_ACTION_COLOR;

  const clearFilters = () => {
    setSearch('');
    setFilterAction('ALL');
    setFilterAdmin('ALL');
    setFilterDateFrom('');
    setFilterDateTo('');
  };

  const hasActiveFilters = search || filterAction !== 'ALL' || filterAdmin !== 'ALL' || filterDateFrom || filterDateTo;

  // Export
  const exportLogs = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Audit Logs');
    sheet.columns = [
      { header: 'Timestamp', key: 'timestamp', width: 22 },
      { header: 'Admin', key: 'admin', width: 18 },
      { header: 'Action', key: 'action', width: 22 },
      { header: 'Entity ID', key: 'entity_id', width: 38 },
      { header: 'Reason', key: 'reason', width: 50 },
      { header: 'Note', key: 'note', width: 30 },
      { header: 'IP Address', key: 'ip', width: 18 },
    ];
    filteredLogs.forEach(log => {
      sheet.addRow({
        timestamp: log.created_at ? new Date(log.created_at).toLocaleString() : '',
        admin: log.admin_users?.username || 'System',
        action: log.action || '',
        entity_id: log.entity_id || '',
        reason: log.reason || '',
        note: log.admin_note || '',
        ip: log.ip_address || '',
      });
    });
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TEDxAmman_AuditLogs_${new Date().toISOString().split('T')[0]}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Loading skeleton
  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="h-8 w-52 bg-zinc-800 rounded-lg" />
        <div className="h-9 w-24 bg-zinc-800 rounded-lg" />
      </div>
      <div className="h-12 bg-zinc-900 border border-zinc-800 rounded-xl" />
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-1">
        {[...Array(10)].map((_, i) => (
          <div key={i} className="h-12 border-b border-zinc-800/50 flex items-center gap-4 px-4">
            <div className="h-3 w-28 bg-zinc-800 rounded" />
            <div className="h-3 w-16 bg-zinc-800 rounded" />
            <div className="h-5 w-24 bg-zinc-800 rounded-full" />
            <div className="flex-1" />
            <div className="h-3 w-40 bg-zinc-800 rounded" />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <History size={22} className="text-ted-red" /> System Audit Logs
          </h1>
          <p className="text-gray-500 text-xs mt-1">
            Audit history · {filteredLogs.length} of the latest 500 records{hasActiveFilters ? ' (filtered)' : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setIsRefreshing(true); fetchLogs(); }} disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={exportLogs}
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
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Total Actions</p>
          <p className="text-lg font-black text-white">{logs.length}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Logins</p>
          <p className="text-lg font-black text-blue-400">{logs.filter(l => l.action === 'LOGIN').length}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Failed Logins</p>
          <p className="text-lg font-black text-red-400">{logs.filter(l => l.action === 'FAILED_LOGIN').length}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">Unique Admins</p>
          <p className="text-lg font-black text-purple-400">{adminNames.length}</p>
        </div>
      </div>

      {/* Search + Filter Toggle */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={14} />
            <input type="text" placeholder="Search action, reason, admin, entity ID, or note..."
              value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-white text-xs focus:border-ted-red outline-none" />
          </div>
          <button onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-colors ${showFilters ? 'bg-ted-red/10 border-ted-red/30 text-ted-red' : 'bg-zinc-800 border-zinc-700 text-gray-400 hover:text-white'}`}>
            <Filter size={14} /> Filters {hasActiveFilters && <span className="w-1.5 h-1.5 rounded-full bg-ted-red" />}
          </button>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="flex items-center gap-1 px-3 py-2 text-xs text-gray-500 hover:text-white transition-colors">
              <X size={12} /> Clear
            </button>
          )}
        </div>

        {/* Expandable Filters */}
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-zinc-800">
            <div>
              <label className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1 block">Action Type</label>
              <select value={filterAction} onChange={(e) => setFilterAction(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs focus:border-ted-red outline-none">
                <option value="ALL">All Actions</option>
                {actionTypes.map(a => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1 block">Admin</label>
              <select value={filterAdmin} onChange={(e) => setFilterAdmin(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs focus:border-ted-red outline-none">
                <option value="ALL">All Admins</option>
                {adminNames.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1 block">From Date</label>
              <input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs focus:border-ted-red outline-none" />
            </div>
            <div>
              <label className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1 block">To Date</label>
              <input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs focus:border-ted-red outline-none" />
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-950 border-b border-zinc-800 text-[10px] uppercase tracking-wider text-gray-500">
              <th className="p-3 font-medium w-[160px]">Timestamp</th>
              <th className="p-3 font-medium">Admin</th>
              <th className="p-3 font-medium">Action</th>
              <th className="p-3 font-medium">Target ID</th>
              <th className="p-3 font-medium">Reason / Details</th>
              <th className="p-3 font-medium w-[100px]">IP Address</th>
              <th className="p-3 font-medium w-[40px]"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50">
            {paginatedLogs.length === 0 ? (
              <tr><td colSpan={7} className="p-8 text-center text-gray-500 text-sm">No logs found matching your filters.</td></tr>
            ) : (
              paginatedLogs.map((log) => (
                <React.Fragment key={log.id}>
                  <tr className="hover:bg-zinc-800/30 transition-colors text-sm cursor-pointer" onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}>
                    <td className="p-3 text-gray-400 text-xs whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="p-3">
                      <span className="text-white font-bold text-xs">{log.admin_users?.username || 'System'}</span>
                    </td>
                    <td className="p-3">
                      <span className={`inline-flex px-2 py-0.5 text-[9px] font-bold rounded-full border ${getActionColor(log.action)}`}>
                        {log.action?.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="p-3 text-gray-400 font-mono text-[10px]">
                      {log.entity_id ? log.entity_id.split('-')[0] + '…' : '-'}
                    </td>
                    <td className="p-3 text-gray-300 text-xs max-w-[300px] truncate" title={log.reason || undefined}>
                      {log.reason}
                      {log.admin_note && <span className="text-gray-600 ml-1">· {log.admin_note}</span>}
                    </td>
                    <td className="p-3 text-gray-600 text-[10px] font-mono">
                      {log.ip_address?.substring(0, 15)}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        {(log.old_value_json || log.new_value_json) && (
                          expandedId === log.id ? <ChevronUp size={14} className="text-gray-500" /> : <ChevronDown size={14} className="text-gray-500" />
                        )}
                        {user?.role === 'Super Admin' && (
                          <button
                            onClick={(e) => deleteLog(log.id, e)}
                            disabled={deletingId === log.id}
                            className="text-gray-500 hover:text-red-500 hover:bg-red-500/10 transition-colors p-1.5 rounded-lg disabled:opacity-50"
                            title="Permanently Delete Log"
                          >
                            {deletingId === log.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {/* Expanded detail row */}
                  {expandedId === log.id && (log.old_value_json || log.new_value_json) && (
                    <tr className="bg-zinc-950/50">
                      <td colSpan={7} className="p-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          {log.old_value_json && (
                            <div>
                              <p className="text-[9px] text-red-400 uppercase tracking-wider font-bold mb-1">Previous Value</p>
                              <pre className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-gray-400 overflow-x-auto max-h-32 text-[10px]">
                                {JSON.stringify(JSON.parse(log.old_value_json), null, 2)}
                              </pre>
                            </div>
                          )}
                          {log.new_value_json && (
                            <div>
                              <p className="text-[9px] text-green-400 uppercase tracking-wider font-bold mb-1">New Value</p>
                              <pre className="bg-zinc-900 border border-zinc-800 rounded-lg p-2 text-gray-400 overflow-x-auto max-h-32 text-[10px]">
                                {JSON.stringify(JSON.parse(log.new_value_json), null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                        <div className="mt-2 text-[10px] text-gray-600">
                          Full Entity ID: <span className="font-mono text-gray-500">{log.entity_id || '-'}</span>
                          {log.user_agent && <span className="ml-3">UA: {log.user_agent.substring(0, 60)}…</span>}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-500">
            Showing {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filteredLogs.length)} of {filteredLogs.length}
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}
              className="p-1.5 text-gray-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              let pageNum: number;
              if (totalPages <= 7) {
                pageNum = i + 1;
              } else if (currentPage <= 4) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 3) {
                pageNum = totalPages - 6 + i;
              } else {
                pageNum = currentPage - 3 + i;
              }
              return (
                <button key={pageNum} onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 text-xs font-bold rounded-lg transition-colors ${currentPage === pageNum ? 'bg-ted-red text-white' : 'text-gray-400 hover:text-white hover:bg-zinc-800'}`}>
                  {pageNum}
                </button>
              );
            })}
            <button onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages}
              className="p-1.5 text-gray-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
