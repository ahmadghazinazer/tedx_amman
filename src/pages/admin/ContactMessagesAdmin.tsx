import React, { useState, useEffect, useRef } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { fetchNetlifyFunction } from '../../utils/api';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Download, Loader2, Search, ChevronDown, ChevronUp, Trash2, RefreshCw } from 'lucide-react';
import { useToast } from '../../components/Toast';

import EventApplicationInbox from '../../components/admin/EventApplicationInbox';

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  ai_response: string;
  status: string;
  created_at: string;
}

const getStatusColor = (status?: string) => {
  switch ((status || 'new').toLowerCase()) {
    case 'resolved':
    case 'replied':
      return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300';
    case 'in_progress':
    case 'pending':
      return 'border-amber-500/25 bg-amber-500/10 text-amber-200';
    case 'spam':
      return 'border-red-500/25 bg-red-500/10 text-red-300';
    default:
      return 'border-sky-500/25 bg-sky-500/10 text-sky-300';
  }
};

export default function ContactMessagesAdmin() {
  const [applicationsOpen,setApplicationsOpen]=useState(false);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const statusPending = useRef(false);
  const [statusSaving,setStatusSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const { showToast } = useToast();
  const { token, user } = useAdminAuth();

  useEffect(() => {
    fetchMessages();
  }, [token]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      if (!token) throw new Error('Sign in required');
      const response = await fetchNetlifyFunction('admin-api/contact-messages', { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error('Request failed');
      setMessages(await response.json());
      setError('');
    } catch { setError('Unable to load contact messages. Displayed data may be out of date.'); }
    finally { setLoading(false); }
  };

  const updateStatus = async (message: ContactMessage,status: string) => {
    if (statusPending.current || status === message.status || user?.role !== 'Super Admin') return;
    statusPending.current = true; setStatusSaving(true);
    try {
      const response = await fetchNetlifyFunction(`admin-api/contact-messages/${message.id}`,{method:'PATCH',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({status,previousStatus:message.status})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update message status');
      setMessages(current => current.map(row => row.id === message.id ? data : row));
      showToast('Message status updated','success');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to update status','error'); }
    finally { statusPending.current = false; setStatusSaving(false); }
  };

  const deleteMessage = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (user?.role !== 'Super Admin') return;
    if (!window.confirm('Are you sure you want to permanently delete this message?')) return;

    setDeletingId(id);
    try {
      const response = await fetchNetlifyFunction(`admin-api/contact-messages/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to delete message');

      setMessages(current => current.filter(m => m.id !== id));
      setSelectedIds(current => { const next = new Set(current); next.delete(id); return next; });
      showToast('Message deleted successfully', 'success');
      if (expandedId === id) setExpandedId(null);
    } catch (error) {
      showToast('Unable to delete message', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(new Set(filteredMessages.map(m => m.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (e: React.ChangeEvent<HTMLInputElement>, id: string) => {
    e.stopPropagation();
    const newSet = new Set(selectedIds);
    if (e.target.checked) {
      newSet.add(id);
    } else {
      newSet.delete(id);
    }
    setSelectedIds(newSet);
  };

  const handleBulkDelete = async () => {
    if (user?.role !== 'Super Admin') return;
    if (selectedIds.size === 0) return;
    if (!window.confirm(`CRITICAL WARNING:\n\nAre you sure you want to permanently delete ${selectedIds.size} messages?`)) return;

    setIsBulkDeleting(true);
    try {
      const response = await fetchNetlifyFunction('admin-api/contact-messages/bulk', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ids: Array.from(selectedIds) })
      });

      if (!response.ok) throw new Error('Failed to delete messages');

      setMessages(current => current.filter(m => !selectedIds.has(m.id)));
      setSelectedIds(new Set());
      showToast(`Successfully deleted ${selectedIds.size} messages`, 'success');
    } catch (err) {
      showToast('Unable to bulk delete messages', 'error');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const exportToExcel = async () => {
    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Contact Messages');

    worksheet.columns = [
      { header: 'ID', key: 'id', width: 36 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Email Address', key: 'email', width: 30 },
      { header: 'Subject', key: 'subject', width: 30 },
      { header: 'Message', key: 'message', width: 50 },
      { header: 'AI Response', key: 'ai_response', width: 50 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Received At', key: 'created_at', width: 25 },
    ];

    worksheet.getRow(1).font = { bold: true };

    filteredMessages.forEach(msg => {
      worksheet.addRow({
        id: msg.id,
        name: msg.name,
        email: msg.email,
        subject: msg.subject,
        message: msg.message,
        ai_response: msg.ai_response,
        status: msg.status,
        created_at: new Date(msg.created_at).toLocaleString(),
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `TEDxAmman_ContactMsgs_${new Date().toISOString().split('T')[0]}.xlsx`;
    anchor.click();
    window.URL.revokeObjectURL(url);
    showToast('Export successful!', 'success');
  };

  const filteredMessages = messages.filter(msg =>
    (msg.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (msg.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    msg.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (msg.message || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 max-w-7xl mx-auto w-full">
      {user?.role==='Super Admin'&&<div className="mb-4 flex gap-3" aria-label="Inbox selection">
        <button type="button" className="ops-button" aria-pressed={!applicationsOpen} onClick={()=>setApplicationsOpen(false)}>Contact messages</button>
        <button type="button" className="ops-button" aria-pressed={applicationsOpen} onClick={()=>setApplicationsOpen(true)}>Applications</button>
      </div>}
      {applicationsOpen&&user?.role==='Super Admin'?<EventApplicationInbox/>:<>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <MessageSquare className="text-ted-red" />
            Contact Messages
          </h1>
          <p className="text-gray-400 mt-2">View messages and automated AI responses.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={loading} onClick={fetchMessages} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-800 text-sm disabled:opacity-50"><RefreshCw size={16} /> Refresh</button>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Search messages..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-ted-red text-white w-64"
            />
          </div>
          {user?.role === 'Super Admin' && selectedIds.size > 0 && (
            <button
              onClick={handleBulkDelete}
              disabled={isBulkDeleting}
              className="flex items-center gap-2 px-3 py-2 bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20 rounded-lg text-sm transition-colors mr-2 disabled:opacity-50"
            >
              {isBulkDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              Delete Selected ({selectedIds.size})
            </button>
          )}
          <button
            onClick={exportToExcel}
            disabled={loading || !!error || filteredMessages.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-sm transition-colors"
          >
            <Download size={16} /> Export Excel
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-950/20 p-4 text-sm text-red-300">{error} Use Refresh to retry.</p>}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-zinc-950 border-b border-zinc-800 text-[10px] uppercase tracking-wider text-gray-500">
                {user?.role === 'Super Admin' && (
                  <th className="p-4 font-medium w-12">
                    <input
                      type="checkbox" aria-label="Select all filtered messages"
                      checked={filteredMessages.length > 0 && selectedIds.size === filteredMessages.length}
                      onChange={handleSelectAll}
                      className="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-ted-red focus:ring-ted-red focus:ring-offset-zinc-950"
                    />
                  </th>
                )}
                <th className="p-4 font-medium">Status</th>
                <th className="p-4 font-medium">From</th>
                <th className="p-4 font-medium">Subject</th>
                <th className="p-4 font-medium">Date</th>
                <th className="p-4 font-medium w-24"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={user?.role === 'Super Admin' ? 6 : 5} className="px-6 py-12 text-center text-gray-400">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-ted-red" />
                    Loading messages...
                  </td>
                </tr>
              ) : filteredMessages.length === 0 ? (
                <tr>
                  <td colSpan={user?.role === 'Super Admin' ? 6 : 5} className="px-6 py-12 text-center text-gray-400">
                    No messages found.
                  </td>
                </tr>
              ) : (
                filteredMessages.map((msg) => (
                  <React.Fragment key={msg.id}>
                    <tr
                      className={`hover:bg-zinc-800/30 transition-colors text-sm cursor-pointer ${expandedId === msg.id ? 'bg-zinc-800/30' : ''}`}
                      onClick={() => setExpandedId(expandedId === msg.id ? null : msg.id)}
                    >
                      {user?.role === 'Super Admin' && (
                        <td className="p-4" onClick={e => e.stopPropagation()}>
                          <input
                            type="checkbox" aria-label={`Select message from ${msg.name}`}
                            checked={selectedIds.has(msg.id)}
                            onChange={(e) => handleSelectOne(e, msg.id)}
                            className="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-ted-red focus:ring-ted-red focus:ring-offset-zinc-950"
                          />
                        </td>
                      )}
                      <td className="p-4" onClick={event => event.stopPropagation()}>
                        {user?.role === 'Super Admin' ? <select aria-label={`Status for message from ${msg.name}`} disabled={loading || !!error || statusSaving || !!deletingId || isBulkDeleting} value={msg.status} onChange={event => void updateStatus(msg,event.target.value)} className="rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-xs">{Array.from(new Set([msg.status,'new','unread','in_progress','resolved','spam'])).map(status => <option key={status} value={status}>{status.replace('_',' ')}</option>)}</select> : <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusColor(msg.status)}`}>
                          {msg.status || 'New'}
                        </span>}
                      </td>
                      <td className="p-4 font-medium">
                        <div>{msg.name}</div>
                        <div className="text-xs text-gray-500">{msg.email}</div>
                      </td>
                      <td className="p-4 font-medium max-w-[200px] truncate">{msg.subject || 'No Subject'}</td>
                      <td className="p-4 text-xs text-gray-400">
                        {new Date(msg.created_at).toLocaleString()}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {user?.role === 'Super Admin' && (
                            <button
                              onClick={(e) => void deleteMessage(e, msg.id)}
                              disabled={deletingId === msg.id}
                              className="text-gray-500 hover:text-red-500 hover:bg-red-500/10 transition-colors p-2 rounded-lg disabled:opacity-50"
                              title="Delete message"
                            >
                              {deletingId === msg.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                            </button>
                          )}
                          <button className="text-gray-400 hover:text-white transition-colors p-2 rounded-lg hover:bg-zinc-700/50">
                            {expandedId === msg.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                    <AnimatePresence>
                      {expandedId === msg.id && (
                        <motion.tr
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="bg-zinc-950/50"
                        >
                          <td colSpan={user?.role === 'Super Admin' ? 6 : 5} className="p-0 border-b border-zinc-800">
                            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="bg-zinc-900 rounded-lg p-5 border border-zinc-800">
                                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">User's Message</h4>
                                <p className="text-gray-300 text-sm whitespace-pre-wrap">{msg.message}</p>
                              </div>
                              <div className="bg-ted-red/5 rounded-lg p-5 border border-ted-red/20">
                                <h4 className="text-xs font-bold text-ted-red uppercase tracking-wider mb-3 flex items-center gap-2">
                                  AI Response Sent
                                </h4>
                                <p className="text-gray-300 text-sm whitespace-pre-wrap">{msg.ai_response || <span className="italic text-gray-500">No automated response recorded.</span>}</p>
                              </div>
                            </div>
                          </td>
                        </motion.tr>
                      )}
                    </AnimatePresence>
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>}
    </div>
  );
}
