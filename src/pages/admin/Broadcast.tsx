import React, { useState, useEffect } from 'react';
import EmailDeliveryQueue from '../../components/admin/EmailDeliveryQueue';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Send, Users, AlertCircle, Loader2, CheckCircle2, Type, Hash, ShieldAlert, Eye, EyeOff, TestTube2 } from 'lucide-react';
import RichTextEditor from '../../components/admin/RichTextEditor';
import { TICKET_TIERS } from '../../config/tickets';
import { Navigate } from 'react-router-dom';
import { fetchNetlifyFunction } from '../../utils/api';
import { broadcastRequestKey,completeBroadcastRequest } from '../../utils/broadcast-request';
import EmailPreview from '../../components/admin/EmailPreview';

export default function Broadcast() {
  const { token, user } = useAdminAuth();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('audience') || 'ALL';
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [audienceInfo, setAudienceInfo] = useState<{
    audience: string; count: number; organizers: Array<{ name: string; email: string }>;
  } | null>(null);
  const [failedAudience, setFailedAudience] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);
  const currentInfo = audienceInfo?.audience === audience ? audienceInfo : null;
  const recipientCount = currentInfo?.count ?? null;
  const organizers = currentInfo?.organizers ?? [];
  const loadingCount = !currentInfo && failedAudience !== audience;
  const [testEmail, setTestEmail] = useState('');
  const [organizerDeliveryMode, setOrganizerDeliveryMode] = useState<'group' | 'individual'>('group');
  const [selectedOrganizerEmail, setSelectedOrganizerEmail] = useState('');
  const canBroadcast = ['Super Admin','Communications Lead'].includes(user?.role || '');
  const isLocalDevelopment = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  useEffect(() => {
    if (!canBroadcast) return;
    const controller = new AbortController();
    setAudienceInfo(null);
    setFailedAudience('');
    void (async () => {
      try {
        const response = await fetchNetlifyFunction(`admin-broadcast?audience=${encodeURIComponent(audience)}&countOnly=true${audience === 'ORGANIZERS_VERIFIED' ? '&list=true' : ''}`, {
          headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Number.isSafeInteger(data.count) || data.count < 0) throw new Error();
        if (controller.signal.aborted) return;
        const list: Array<{name: string; email: string}> = Array.isArray(data.organizers) ? data.organizers : [];
        setAudienceInfo({ audience, count: data.count, organizers: list });
        setSelectedOrganizerEmail(current => list.some(person => person.email === current) ? current : '');
      } catch {
        if (!controller.signal.aborted) setFailedAudience(audience);
      }
    })();
    return () => controller.abort();
  }, [audience, canBroadcast, token, refreshCount]);

  if (!canBroadcast) {
    return <Navigate to="/admin" replace />;
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentInfo || currentInfo.count < 1 || isLoading) return;
    if (!subject.trim() || !message.trim()) {
      setStatus({ type: 'error', text: 'Subject and message are required.' });
      return;
    }
    if (audience === 'ORGANIZERS_VERIFIED' && organizerDeliveryMode === 'individual' && !organizers.some(person => person.email === selectedOrganizerEmail)) {
      setStatus({ type: 'error', text: 'Select the organizer who should receive this individual email.' });
      return;
    }

    const effectiveCount = audience === 'ORGANIZERS_VERIFIED' && organizerDeliveryMode === 'individual' ? 1 : recipientCount;
    const confirmMsg = effectiveCount !== null
      ? `You are about to send this email to ${effectiveCount} recipient${effectiveCount === 1 ? '' : 's'}. This cannot be undone. Proceed?`
      : 'Are you absolutely sure you want to broadcast this email? This cannot be undone.';

    if (!window.confirm(confirmMsg)) return;

    setIsLoading(true);
    setStatus(null);

    try {
      const response = await fetchNetlifyFunction('admin-broadcast', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject, message, audience, expectedRecipientCount: effectiveCount,
          deliveryMode: audience === 'ORGANIZERS_VERIFIED' ? organizerDeliveryMode : undefined,
          recipientEmail: organizerDeliveryMode === 'individual' ? selectedOrganizerEmail : undefined,
          requestKey: await broadcastRequestKey(subject,message,`${audience}:${organizerDeliveryMode}:${selectedOrganizerEmail}`),
        })
      });

      const data = await response.json();
      if (!response.ok) {
        if (data.code === 'AUDIENCE_CHANGED') {
          setAudienceInfo(null);
          setRefreshCount(value => value + 1);
        }
        throw new Error(data.error || 'Failed to send broadcast');
      }

      completeBroadcastRequest();
      setStatus({
        type: 'success',
        text: isLocalDevelopment
          ? `Email queued for ${data.count} recipient${data.count === 1 ? '' : 's'}. Netlify Dev does not run scheduled functions automatically; invoke the local email-dispatch function to deliver the queue.`
          : `Email queued for ${data.count} recipient${data.count === 1 ? '' : 's'}. Follow delivery progress in Email Logs.`,
      });
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus({ type: 'error', text: err instanceof Error ? err.message : 'Unable to send this announcement.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendTest = async () => {
    if (!subject.trim() || !message.trim()) {
      setStatus({ type: 'error', text: 'Subject and message are required for test send.' });
      return;
    }

    const targetEmail = testEmail.trim();
    if (!targetEmail) {
      setStatus({ type: 'error', text: 'Enter the email address that should receive the test.' });
      return;
    }

    setIsSendingTest(true);
    setStatus(null);

    try {
      const response = await fetchNetlifyFunction('admin-broadcast', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          message,
          audience,
          deliveryMode: audience === 'ORGANIZERS_VERIFIED' ? organizerDeliveryMode : undefined,
          recipientEmail: organizerDeliveryMode === 'individual' ? selectedOrganizerEmail : undefined,
          testMode: true,
          testEmail: targetEmail,
        })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send test');

      setStatus({ type: 'success', text: `Test email sent to ${targetEmail}` });
    } catch (err) {
      setStatus({ type: 'error', text: err instanceof Error ? err.message : 'Unable to send this announcement.' });
    } finally {
      setIsSendingTest(false);
    }
  };

  const wordCount = message.trim().split(/\s+/).filter(Boolean).length;
  const charCount = message.length;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <EmailDeliveryQueue />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Send className="text-ted-red" /> Email Broadcast
          </h1>
          <p className="text-gray-400 text-sm mt-1">Send audited announcements to ticket holders, subscribers, or verified TEDxAmman organizers.</p>
        </div>

        {/* Recipient Count Badge */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg">
            <Users size={14} className="text-blue-400" />
            <span className="text-xs text-gray-400">Recipients:</span>
            {loadingCount ? (
              <span className="text-xs text-gray-500 animate-pulse">…</span>
            ) : (
              <span className="text-sm font-black text-white">{recipientCount ?? 'Unavailable'}</span>
            )}
          </div>
          {failedAudience === audience && <button type="button" className="text-xs underline" onClick={() => setRefreshCount(value => value + 1)}>Retry recipient count</button>}
          <button
            onClick={() => setShowPreview(!showPreview)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border transition-colors ${showPreview ? 'bg-ted-red/10 border-ted-red/30 text-ted-red' : 'bg-zinc-800 border-zinc-700 text-gray-400 hover:text-white'}`}
          >
            {showPreview ? <EyeOff size={14} /> : <Eye size={14} />}
            {showPreview ? 'Hide Preview' : 'Preview'}
          </button>
        </div>
      </div>

      {status && (
        <div className={`p-4 rounded-lg flex items-start gap-3 ${status.type === 'success' ? 'bg-green-900/20 text-green-400 border border-green-900/50' : 'bg-red-900/20 text-red-400 border border-red-900/50'}`}>
          {status.type === 'success' ? <CheckCircle2 className="mt-0.5 shrink-0" size={18} /> : <AlertCircle className="mt-0.5 shrink-0" size={18} />}
          <p>{status.text}</p>
        </div>
      )}

      {isLocalDevelopment && (
        <div className="rounded-lg border border-blue-900/50 bg-blue-950/20 p-4 text-sm leading-6 text-blue-200">
          <strong>Local delivery:</strong> Netlify Dev can queue this broadcast, but it does not run scheduled functions automatically. After the broadcast is queued, run <code className="rounded bg-black/40 px-1.5 py-1 text-xs text-blue-100">npx netlify functions:invoke email-dispatch --port 8888</code>. The queue intentionally releases up to three messages per minute.
        </div>
      )}

      <div className={`grid ${showPreview ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'} gap-6`}>
        {/* Compose Form */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <form onSubmit={handleSend} className="space-y-5">
            <div>
              <label htmlFor="broadcast-audience" className="block text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Audience Segment</label>
              <select
                id="broadcast-audience"
                disabled={isLoading}
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 text-white focus:border-ted-red outline-none"
              >
                <optgroup label="General Audiences">
                  <option value="ALL">All Valid Ticket Holders</option>
                  <option value="NEWSLETTER">All Newsletter Subscribers</option>
                  <option value="ORGANIZERS_VERIFIED">Verified TEDxAmman 2027 Organizers</option>
                </optgroup>
                <optgroup label="By Ticket Type">
                  {TICKET_TIERS.map(tier => (
                    <option key={tier.name} value={`tier:${tier.name}`}>Only {tier.name}</option>
                  ))}
                </optgroup>
                <optgroup label="By Payment Status">
                  <option value="payment:PAID">Paid Attendees Only</option>
                  <option value="payment:WAIVED">Waived / Gifted Only</option>
                  <option value="payment:UNPAID">Unpaid Only (reminders)</option>
                </optgroup>
                <optgroup label="By Check-In">
                  <option value="scan:SCANNED">Already Scanned / Checked In</option>
                  <option value="scan:NOT_SCANNED">Not Yet Checked In</option>
                </optgroup>
                <optgroup label="By Issue Type">
                  <option value="issue:sponsor_allocation">Sponsor Allocations</option>
                  <option value="issue:speaker_guest">Speaker Guests</option>
                  <option value="issue:staff_team">Staff / Team</option>
                  <option value="issue:gifted">Gifted Tickets</option>
                </optgroup>
              </select>
              <p className="text-xs text-gray-500 mt-2">Verified organizer announcements default to one privacy-safe team email. Other audiences continue to receive separate queued messages.</p>
            </div>

            {audience === 'ORGANIZERS_VERIFIED' && (
              <div className="rounded-xl border border-zinc-800 bg-black/20 p-4">
                <label className="block text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Organizer delivery</label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button type="button" onClick={() => setOrganizerDeliveryMode('group')} className={`rounded-lg border p-3 text-left ${organizerDeliveryMode === 'group' ? 'border-ted-red bg-ted-red/10 text-white' : 'border-zinc-700 text-gray-400'}`}><span className="block text-sm font-bold">One team email</span><span className="mt-1 block text-xs leading-5">One message greeting the full organizing team. Addresses remain private.</span></button>
                  <button type="button" onClick={() => setOrganizerDeliveryMode('individual')} className={`rounded-lg border p-3 text-left ${organizerDeliveryMode === 'individual' ? 'border-ted-red bg-ted-red/10 text-white' : 'border-zinc-700 text-gray-400'}`}><span className="block text-sm font-bold">One organizer</span><span className="mt-1 block text-xs leading-5">A private email beginning with the selected organizer's name.</span></button>
                </div>
                {organizerDeliveryMode === 'individual' && <label className="mt-4 block text-sm font-semibold text-gray-300">Organizer<select value={selectedOrganizerEmail} onChange={event => setSelectedOrganizerEmail(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-white outline-none focus:border-ted-red"><option value="">Choose an organizer…</option>{organizers.map(person => <option key={person.email} value={person.email}>{person.name} — {person.email}</option>)}</select></label>}
                <p className="mt-3 text-xs leading-5 text-gray-500">The team mode sends one message with verified organizers in BCC and the required management addresses copied. The individual mode sends only to the selected organizer and automatically adds “Dear {organizerDeliveryMode === 'individual' ? (organizers.find(person => person.email === selectedOrganizerEmail)?.name || 'Organizer') : 'TEDxAmman 2027 Organizing Team'},”.</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Subject Line</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Important Update Regarding TEDxAmman Parking"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 text-white focus:border-ted-red outline-none"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-bold text-gray-400 uppercase tracking-wider">Message Body</label>
                <div className="flex items-center gap-3 text-[10px] text-gray-600">
                  <span className="flex items-center gap-1"><Type size={10} /> {wordCount} words</span>
                  <span className="flex items-center gap-1"><Hash size={10} /> {charCount} chars</span>
                </div>
              </div>
              <div className="react-quill-dark">
                <RichTextEditor value={message} onChange={setMessage} />
              </div>
              <style>{`
                .react-quill-dark .ql-toolbar { border-color: #27272a; border-radius: 0.5rem 0.5rem 0 0; }
                .react-quill-dark .ql-container { border-color: #27272a; border-radius: 0 0 0.5rem 0.5rem; min-height: 250px; font-family: inherit; font-size: 1rem; }
                .react-quill-dark .ql-editor { min-height: 250px; }
                .react-quill-dark .ql-stroke { stroke: #a1a1aa; }
                .react-quill-dark .ql-fill { fill: #a1a1aa; }
                .react-quill-dark .ql-picker { color: #a1a1aa; }
                .react-quill-dark .ql-picker-options { background-color: #18181b; border-color: #27272a; }
                .react-quill-dark .ql-active .ql-stroke { stroke: #e62b1e !important; }
                .react-quill-dark .ql-active .ql-fill { fill: #e62b1e !important; }
                .react-quill-dark .ql-active { color: #e62b1e !important; }
              `}</style>
            </div>

            {/* Test Send Section */}
            <div className="border-t border-zinc-800 pt-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3">
                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Test Email Address</label>
                  <input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="Enter your test mailbox"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white text-sm focus:border-ted-red outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendTest}
                  disabled={isSendingTest || !subject.trim() || !message.trim()}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white text-sm font-bold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <TestTube2 size={16} />
                  {isSendingTest ? 'Sending…' : 'Send Test'}
                </button>
              </div>
              <p className="text-[10px] text-gray-600 mt-1.5">Sends a preview email to the specified address. Does not affect recipients.</p>
            </div>

            {/* Send Button */}
            <button
              type="submit"
              disabled={isLoading || !recipientCount || (audience === 'ORGANIZERS_VERIFIED' && organizerDeliveryMode === 'individual' && !selectedOrganizerEmail)}
              className="w-full flex justify-center items-center gap-2 bg-ted-red hover:bg-red-700 text-white font-bold py-4 rounded-lg transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Sending Broadcast...' : (
                <>
                  <Send size={20} />
                  {audience === 'ORGANIZERS_VERIFIED' && organizerDeliveryMode === 'individual' ? 'Send to Selected Organizer' : `Send Broadcast${recipientCount !== null ? ` to ${recipientCount} Recipients` : ' Now'}`}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Live Preview Panel */}
        {showPreview && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-2">
              <Eye size={14} className="text-ted-red" />
              <span className="text-xs font-bold text-white">Email Preview</span>
              <span className="text-[9px] text-gray-500 ml-auto">Actual email template</span>
            </div>
            <EmailPreview subject={subject} message={message} audience={audience} deliveryMode={organizerDeliveryMode} recipientEmail={selectedOrganizerEmail} />
          </div>
        )}
      </div>
    </div>
  );
}
