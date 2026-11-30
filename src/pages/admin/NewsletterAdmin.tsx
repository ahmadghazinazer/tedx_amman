import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Newspaper, Download, Loader2, Copy, Send, Search,
  Check, Mail, Eye, EyeOff, X, Users, AlertCircle, CheckCircle2, RefreshCw
} from 'lucide-react';
import { useToast } from '../../components/Toast';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { fetchNetlifyFunction } from '../../utils/api';
import { broadcastRequestKey,completeBroadcastRequest } from '../../utils/broadcast-request';
import EmailPreview from '../../components/admin/EmailPreview';
import EmailDeliveryQueue from '../../components/admin/EmailDeliveryQueue';

interface Subscriber {
  id: string;
  email: string;
  status: string;
  subscribed_at?: string;
  created_at?: string;
}

export default function NewsletterAdmin() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'subscribed' | 'unsubscribed'>('ALL');
  const [copied, setCopied] = useState(false);

  // Broadcast Modal State
  const [isBroadcastOpen, setIsBroadcastOpen] = useState(false);
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastPreview, setBroadcastPreview] = useState(false);
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastTestSending, setBroadcastTestSending] = useState(false);
  const [broadcastTestEmail, setBroadcastTestEmail] = useState('');
  const [broadcastStatus, setBroadcastStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { showToast } = useToast();
  const { token } = useAdminAuth();

  useEffect(() => {
    fetchSubscribers();
  }, [token]);

  const fetchSubscribers = async () => {
    setLoading(true);

    try {
      if (!token) throw new Error('Please sign in again.');
      const response = await fetchNetlifyFunction('admin-api/newsletter-subscribers', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to load subscribers.');
      setSubscribers(await response.json());
      setError('');
    } catch {
      setError('Unable to load subscribers. Displayed data may be out of date.');
    } finally { setLoading(false); }
  };

  const activeSubscribers = useMemo(() => {
    return subscribers.filter(s => s.status === 'active' || s.status === 'subscribed');
  }, [subscribers]);

  const filteredSubscribers = useMemo(() => {
    return subscribers.filter(sub => {
      const matchesSearch = sub.email.toLowerCase().includes(searchTerm.toLowerCase());
      const isSubscribed = sub.status === 'active' || sub.status === 'subscribed';
      const matchesStatus =
        statusFilter === 'ALL' ? true :
        statusFilter === 'active' || statusFilter === 'subscribed' ? isSubscribed :
        sub.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [subscribers, searchTerm, statusFilter]);

  // Extraction: Copy All Emails to Clipboard
  const handleCopyEmails = async () => {
    const emails = activeSubscribers.map(s => s.email).join(', ');
    if (!emails) {
      showToast('No active subscriber emails to copy.', 'info');
      return;
    }
    try { await navigator.clipboard.writeText(emails); }
    catch { showToast('Clipboard access was denied. Use CSV or Excel export instead.', 'error'); return; }
    setCopied(true);
    showToast(`Copied ${activeSubscribers.length} email addresses to clipboard!`, 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  // Extraction: Export to Excel (.xlsx)
  const exportToExcel = async () => {
    if (subscribers.length === 0) return;
    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Subscribers');

    worksheet.columns = [
      { header: 'ID', key: 'id', width: 36 },
      { header: 'Email Address', key: 'email', width: 32 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Subscribed Date', key: 'created_at', width: 24 },
    ];

    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEB0028' }, // TED Red
    };

    filteredSubscribers.forEach(sub => {
      worksheet.addRow({
        id: sub.id,
        email: sub.email,
        status: sub.status,
        created_at: new Date(sub.subscribed_at || sub.created_at || '').toLocaleString(),
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `TEDxAmman_Newsletter_Subscribers_${new Date().toISOString().split('T')[0]}.xlsx`;
    anchor.click();
    window.URL.revokeObjectURL(url);
    showToast(`Exported ${filteredSubscribers.length} subscribers to Excel.`, 'success');
  };

  // Extraction: Export to CSV (.csv)
  const exportToCsv = () => {
    if (subscribers.length === 0) return;
    const headers = ['ID', 'Email Address', 'Status', 'Subscribed Date'];
    const csvCell = (value: string) => {
      const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = filteredSubscribers.map(s => {
      const date = new Date(s.subscribed_at || s.created_at || '');
      return [s.id, s.email, s.status, Number.isNaN(date.getTime()) ? '' : date.toISOString()].map(csvCell);
    });
    const csvContent = [headers.map(csvCell).join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `TEDxAmman_Newsletter_Subscribers_${new Date().toISOString().split('T')[0]}.csv`;
    anchor.click();
    window.URL.revokeObjectURL(url);
    showToast(`Exported ${filteredSubscribers.length} subscribers to CSV.`, 'success');
  };

  // Broadcast: Send to all newsletter subscribers
  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastSubject.trim() || !broadcastMessage.trim()) {
      setBroadcastStatus({ type: 'error', text: 'Subject and message body are required.' });
      return;
    }

    const confirmMsg = `You are about to broadcast this email to ${activeSubscribers.length} active newsletter subscribers. This cannot be undone. Proceed?`;
    if (!window.confirm(confirmMsg)) return;

    setBroadcastSending(true);
    setBroadcastStatus(null);

    try {
      const response = await fetchNetlifyFunction('admin-broadcast', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subject: broadcastSubject,
          message: broadcastMessage,
          audience: 'NEWSLETTER',
          requestKey: await broadcastRequestKey(broadcastSubject,broadcastMessage,'NEWSLETTER'),
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send broadcast');

      completeBroadcastRequest();
      setBroadcastStatus({ type: 'success', text: `Broadcast queued for ${data.count} subscribers. Follow progress in Email Logs.` });
      showToast(`Broadcast queued for ${data.count} subscribers. See Email Logs for progress.`, 'success');
      setBroadcastSubject('');
      setBroadcastMessage('');
      setTimeout(() => {
        setIsBroadcastOpen(false);
        setBroadcastStatus(null);
      }, 2500);
    } catch (err: any) {
      setBroadcastStatus({ type: 'error', text: err.message || 'An error occurred' });
    } finally {
      setBroadcastSending(false);
    }
  };

  // Broadcast: Send Test Email
  const handleSendTestBroadcast = async () => {
    if (!broadcastSubject.trim() || !broadcastMessage.trim()) {
      setBroadcastStatus({ type: 'error', text: 'Subject and message are required for test send.' });
      return;
    }

    const targetEmail = broadcastTestEmail.trim();
    if (!targetEmail) {
      setBroadcastStatus({ type: 'error', text: 'Enter the email address that should receive the test.' });
      return;
    }
    setBroadcastTestSending(true);
    setBroadcastStatus(null);

    try {
      const response = await fetchNetlifyFunction('admin-broadcast', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subject: broadcastSubject,
          message: broadcastMessage,
          audience: 'NEWSLETTER',
          testMode: true,
          testEmail: targetEmail,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send test email');

      setBroadcastStatus({ type: 'success', text: `Test email successfully sent to ${targetEmail}!` });
      showToast(`Test email sent to ${targetEmail}`, 'success');
    } catch (err: any) {
      setBroadcastStatus({ type: 'error', text: err.message || 'Failed to send test email' });
    } finally {
      setBroadcastTestSending(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Newspaper className="text-ted-red" />
            Newsletter Subscribers
          </h1>
          <p className="text-gray-400 mt-2">
            Manage, extract subscribers, and broadcast branded email updates.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={loading} onClick={fetchSubscribers} className="bg-zinc-800 text-white px-3.5 py-2 rounded-lg flex items-center gap-2 text-sm disabled:opacity-50"><RefreshCw size={16} /> Refresh</button>
          {/* Copy All Emails */}
          <button
            onClick={handleCopyEmails}
            disabled={loading || !!error || activeSubscribers.length === 0}
            className="bg-zinc-800 hover:bg-zinc-700 text-white px-3.5 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 text-sm disabled:opacity-50"
            title="Copy all active subscriber emails as comma-separated list"
          >
            {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
            {copied ? 'Copied!' : 'Copy Emails'}
          </button>

          {/* Export CSV */}
          <button
            onClick={exportToCsv}
            disabled={loading || !!error || filteredSubscribers.length === 0}
            className="bg-zinc-800 hover:bg-zinc-700 text-white px-3.5 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 text-sm disabled:opacity-50"
          >
            <Download size={16} />
            CSV
          </button>

          {/* Export Excel */}
          <button
            onClick={exportToExcel}
            disabled={loading || !!error || filteredSubscribers.length === 0}
            className="bg-zinc-800 hover:bg-zinc-700 text-white px-3.5 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 text-sm disabled:opacity-50"
          >
            <Download size={16} />
            Excel
          </button>

          {/* Send Broadcast */}
          <button
            onClick={() => setIsBroadcastOpen(true)}
            disabled={loading || !!error || activeSubscribers.length === 0}
            className="bg-ted-red hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold transition-all shadow-lg shadow-ted-red/20 flex items-center gap-2 text-sm disabled:opacity-50"
          >
            <Send size={16} />
            Send Broadcast ({activeSubscribers.length})
          </button>
        </div>
      </div>

      {/* Stats and Search Controls */}
      {error && <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-950/20 p-4 text-sm text-red-300">{error} Use Refresh to retry.</p>}
      <div className="mb-6"><EmailDeliveryQueue /></div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Subscribers</div>
            <div className="text-2xl font-black text-white mt-1">{subscribers.length}</div>
          </div>
          <Users className="text-gray-500" size={28} />
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">Active Subscribed</div>
            <div className="text-2xl font-black text-green-400 mt-1">{activeSubscribers.length}</div>
          </div>
          <CheckCircle2 className="text-green-500" size={28} />
        </div>

        {/* Search Input */}
        <div className="md:col-span-2 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
            <input
              type="text"
              placeholder="Search by email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ted-red/50 text-white placeholder-gray-500"
            />
          </div>

          <select
            aria-label="Subscription status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-zinc-900 border border-zinc-800 text-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ted-red/50"
          >
            <option value="ALL">All Status</option>
            <option value="subscribed">Subscribed</option>
            <option value="unsubscribed">Unsubscribed</option>
          </select>
        </div>
      </div>

      {/* Subscribers Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-zinc-950 text-gray-400 text-xs uppercase tracking-wider border-b border-zinc-800">
                <th className="px-6 py-4 font-medium w-16 text-center">#</th>
                <th className="px-6 py-4 font-medium">Email Address</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Subscribed At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-16 text-center text-gray-400">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-ted-red" />
                    Loading subscribers...
                  </td>
                </tr>
              ) : filteredSubscribers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-16 text-center text-gray-400">
                    No subscribers found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredSubscribers.map((sub, index) => (
                  <motion.tr
                    key={sub.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="hover:bg-zinc-800/50 transition-colors"
                  >
                    <td className="px-6 py-4 text-center text-gray-500 text-sm font-mono">{index + 1}</td>
                    <td className="px-6 py-4 font-medium text-white">{sub.email}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                        sub.status === 'subscribed' || sub.status === 'active'
                          ? 'bg-green-500/10 text-green-400 border-green-500/20'
                          : 'bg-zinc-800 text-gray-400 border-zinc-700'
                      }`}>
                        {sub.status === 'active' ? 'Active' : sub.status === 'subscribed' ? 'Subscribed' : sub.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-400">
                      {sub.subscribed_at || sub.created_at ? new Date(sub.subscribed_at || sub.created_at || '').toLocaleString() : 'N/A'}
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Broadcast Composer Modal */}
      <AnimatePresence>
        {isBroadcastOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-ted-red/10 rounded-xl text-ted-red border border-ted-red/20">
                    <Send size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Broadcast to Newsletter Subscribers</h2>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Recipients: <span className="text-green-400 font-bold">{activeSubscribers.length}</span> active subscribers
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsBroadcastOpen(false)}
                  className="text-gray-400 hover:text-white p-2 rounded-lg hover:bg-zinc-800 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Status Alert */}
              {broadcastStatus && (
                <div className={`mx-6 mt-6 p-4 rounded-xl flex items-start gap-3 text-sm ${
                  broadcastStatus.type === 'success'
                    ? 'bg-green-950/40 text-green-300 border border-green-800'
                    : 'bg-red-950/40 text-red-300 border border-red-800'
                }`}>
                  {broadcastStatus.type === 'success' ? (
                    <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  )}
                  <span>{broadcastStatus.text}</span>
                </div>
              )}

              {/* Form Content */}
              <form onSubmit={handleSendBroadcast} className="p-6 space-y-5 flex-1">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                    Subject Line
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Exclusive Update: TEDxAmman 2027 Theme Revealed"
                    value={broadcastSubject}
                    onChange={(e) => setBroadcastSubject(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-ted-red/50"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                      Message Content (HTML or formatted text)
                    </label>
                    <button
                      type="button"
                      onClick={() => setBroadcastPreview(!broadcastPreview)}
                      className="text-xs text-ted-red hover:underline flex items-center gap-1 font-medium"
                    >
                      {broadcastPreview ? <EyeOff size={14} /> : <Eye size={14} />}
                      {broadcastPreview ? 'Edit Content' : 'Preview Email'}
                    </button>
                  </div>

                  {broadcastPreview ? (
                    <EmailPreview subject={broadcastSubject} message={broadcastMessage} />
                  ) : (
                    <textarea
                      required
                      rows={8}
                      placeholder="Write your announcement or update here... Press enter for line breaks."
                      value={broadcastMessage}
                      onChange={(e) => setBroadcastMessage(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-white text-sm focus:outline-none focus:ring-2 focus:ring-ted-red/50 leading-relaxed font-sans"
                    />
                  )}
                </div>

                {/* Test Email Section */}
                <div className="p-4 bg-zinc-950 rounded-xl border border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-xs text-gray-400">
                    Want to test first? Send a sample email to yourself.
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <input
                      type="email"
                      placeholder="Your email address"
                      value={broadcastTestEmail}
                      onChange={(e) => setBroadcastTestEmail(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-600 w-full sm:w-48"
                    />
                    <button
                      type="button"
                      onClick={handleSendTestBroadcast}
                      disabled={broadcastTestSending || !broadcastSubject || !broadcastMessage}
                      className="bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {broadcastTestSending ? 'Sending...' : 'Send Test'}
                    </button>
                  </div>
                </div>

                {/* Modal Actions */}
                <div className="pt-4 border-t border-zinc-800 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsBroadcastOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-zinc-800 text-gray-400 hover:text-white text-sm font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={broadcastSending || activeSubscribers.length === 0}
                    className="bg-ted-red hover:bg-red-700 text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-ted-red/20 flex items-center gap-2 text-sm disabled:opacity-50"
                  >
                    {broadcastSending ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Broadcasting to {activeSubscribers.length}...
                      </>
                    ) : (
                      <>
                        <Send size={16} />
                        Broadcast to {activeSubscribers.length} Subscribers
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
