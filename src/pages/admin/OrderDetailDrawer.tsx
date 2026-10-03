import { adminFetch } from '../../utils/admin-fetch';
import React, { useEffect, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import {
  X, User, Ticket, CreditCard, Mail, ScanLine, Clock, AlertCircle,
  CheckCircle2, Gift, XCircle, Send, Edit3, Ban, FileText, QrCode,
  ChevronDown, DollarSign, Tags, MapPin, Calendar, Shield
} from 'lucide-react';

interface OrderDetailDrawerProps {
  ticketId: string | null;
  onClose: () => void;
  onRefresh: () => void;
}

const ISSUE_TYPE_LABELS: Record<string, string> = {
  'purchased': 'Online Purchase',
  'ONLINE_PURCHASE': 'Online Purchase',
  'online': 'Online Purchase',
  'gifted': 'Gifted by Admin',
  'manual': 'Manual Issue',
  'custom_price': 'Custom Price',
  'complimentary': 'Complimentary',
  'invoice_only': 'Invoice Only',
  'speaker_guest': 'Speaker Guest',
  'staff_team': 'Staff / Team',
  'sponsor_allocation': 'Sponsor Allocation',
};

const PAYMENT_STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  'PAID': { bg: 'bg-emerald-500/15', text: 'text-emerald-400' },
  'WAIVED': { bg: 'bg-purple-500/15', text: 'text-purple-400' },
  'UNPAID': { bg: 'bg-yellow-500/15', text: 'text-yellow-400' },
  'PENDING': { bg: 'bg-blue-500/15', text: 'text-blue-400' },
  'FAILED': { bg: 'bg-red-500/15', text: 'text-red-400' },
  'REFUNDED': { bg: 'bg-orange-500/15', text: 'text-orange-400' },
  'CANCELLED': { bg: 'bg-gray-500/15', text: 'text-gray-400' },
};

const TIMELINE_ICONS: Record<string, any> = {
  'ticket': Ticket,
  'payment': CreditCard,
  'gift': Gift,
  'promo': Tags,
  'email': Mail,
  'scan': ScanLine,
  'cancel': XCircle,
  'admin': Shield,
};

const TIMELINE_COLORS: Record<string, string> = {
  'success': 'border-emerald-500 bg-emerald-500/10',
  'error': 'border-red-500 bg-red-500/10',
  'info': 'border-blue-500 bg-blue-500/10',
};

const formatDateTime = (dt: string | null | undefined) => {
  if (!dt) return '-';
  return new Date(dt).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman'
  });
};

export default function OrderDetailDrawer({ ticketId, onClose, onRefresh }: OrderDetailDrawerProps) {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'details' | 'timeline' | 'actions'>('details');

  // Action states
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [actionNote, setActionNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentReference, setPaymentReference] = useState('');

  useEffect(() => {
    if (!ticketId) return;
    setLoading(true);
    setError('');
    setActiveTab('details');

    adminFetch(`/.netlify/functions/admin-api/ticket-detail/${ticketId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(res => {
        if (!res.ok) throw new Error('Failed to load ticket');
        return res.json();
      })
      .then(d => { setData(d); setLoading(false); })
      .catch(err => { setError(err.message); setLoading(false); });
  }, [ticketId, token]);

  if (!ticketId) return null;

  const ticket = data?.ticket;
  const timeline = data?.timeline || [];
  const invoice = data?.invoice;

  const handleAction = async (action: string, payload: any = {}) => {
    setIsActionLoading(true);
    try {
      let url = '';
      let method = 'PUT';
      let body: any = {};

      if (action === 'mark_paid' || action === 'mark_waived' || action === 'mark_failed') {
        url = '/.netlify/functions/admin-api/payment-status';
        body = {
          orderId: ticket.order_id,
          newStatus: action === 'mark_paid' ? 'PAID' : action === 'mark_waived' ? 'WAIVED' : 'FAILED',
          adminNote: actionNote,
          paymentMethod: paymentMethod || undefined,
          paymentReference: paymentReference || undefined,
        };
      } else if (action === 'cancel') {
        url = '/.netlify/functions/admin-ticket-actions';
        method = 'POST';
        body = { action: 'deactivate', ticketId: ticket.id, reason: actionNote || 'Cancelled by admin' };
      } else if (action === 'resend') {
        url = '/.netlify/functions/admin-ticket-actions';
        method = 'POST';
        body = { action: 'resend_email', ticketId: ticket.id };
      }

      const res = await adminFetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Action failed');
      }

      showToast(`Action "${action}" completed successfully`, 'success');
      setActionNote('');
      setPaymentMethod('');
      setPaymentReference('');
      onRefresh();

      // Reload ticket detail
      const refreshRes = await adminFetch(`/.netlify/functions/admin-api/ticket-detail/${ticketId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (refreshRes.ok) setData(await refreshRes.json());
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  const getGateAssignment = (type: string) => {
    const t = (type || '').toLowerCase();
    if (t.includes('networking') || t.includes('dinner') || t.includes('orchestra') || t.includes('vip')) return 'VIP Entrance';
    return 'Main Gate';
  };

  const paymentStatusStyle = PAYMENT_STATUS_STYLES[ticket?.orders?.payment_status || ticket?.payment_status || ''] || PAYMENT_STATUS_STYLES['UNPAID'];
  const isInvitationRsvp = Boolean(
    ticket?.order_id?.startsWith('ORD-INV-')
    || ticket?.orders?.payment_method === 'invitation'
    || ticket?.admin_note?.includes('Secure invitation RSVP')
  );

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-full max-w-[640px] bg-zinc-900 border-l border-zinc-800 z-50 flex flex-col shadow-2xl animate-slideIn">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/80 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
              <Ticket className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                {loading ? 'Loading...' : ticket?.full_name || 'Ticket Details'}
              </h2>
              {ticket && (
                <p className="text-xs text-zinc-400 font-mono">
                  {ticket.ticket_number || `TKT-${ticket.id?.split('-')[0]?.toUpperCase()}`}
                </p>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg transition-colors">
            <X className="w-5 h-5 text-zinc-400" />
          </button>
        </div>

        {/* Loading / Error */}
        {loading && (
          <div className="flex-1 flex items-center justify-center">
            <div className="animate-spin w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full" />
          </div>
        )}

        {error && (
          <div className="flex-1 flex items-center justify-center text-red-400 gap-2">
            <AlertCircle className="w-5 h-5" /> {error}
          </div>
        )}

        {/* Content */}
        {ticket && !loading && (
          <>
            {/* Status Bar */}
            <div className="px-6 py-3 border-b border-zinc-800 flex items-center gap-2 shrink-0 bg-zinc-900/50">
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${paymentStatusStyle.bg} ${paymentStatusStyle.text} border border-current/20`}>
                {ticket.orders?.payment_status || ticket.payment_status || 'UNKNOWN'}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${ticket.status === 'VALID' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'} border border-current/20`}>
                {ticket.status}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${ticket.scan_status === 'SCANNED' ? 'bg-blue-500/15 text-blue-400' : 'bg-zinc-700/50 text-zinc-400'} border border-current/20`}>
                {ticket.scan_status === 'SCANNED' ? '✓ Scanned' : 'Not Scanned'}
              </span>
              <span className="ml-auto px-3 py-1 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-300">
                {ISSUE_TYPE_LABELS[ticket.issue_type] || ticket.issue_type || 'Unknown'}
              </span>
            </div>

            {/* Tabs */}
            <div className="px-6 py-2 border-b border-zinc-800 flex gap-1 shrink-0">
              {(['details', 'timeline', 'actions'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === tab
                      ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                >
                  {tab === 'details' ? '📋 Details' : tab === 'timeline' ? '📅 Timeline' : '⚡ Actions'}
                </button>
              ))}
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {/* DETAILS TAB */}
              {activeTab === 'details' && (
                <>
                  {/* Attendee Info */}
                  <InfoCard title="Attendee Information" icon={<User className="w-4 h-4" />}>
                    {ticket.invitation_identity_edited && (
                      <div className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs leading-relaxed text-red-200">
                        <b className="block uppercase tracking-wider text-red-300">Identity changed during invitation RSVP</b>
                        <span className="mt-2 block">Originally invited: {ticket.invitation_assigned_name || 'Not assigned'} · {ticket.invitation_assigned_email || 'Not assigned'}</span>
                        <span className="block">Ticket submitted as: {ticket.full_name} · {ticket.email}</span>
                      </div>
                    )}
                    <InfoRow label="Full Name" value={ticket.full_name} />
                    <InfoRow label="Email" value={ticket.email} />
                    <InfoRow label="Phone" value={ticket.phone_number} />
                    <InfoRow label="Age" value={ticket.age} />
                    <InfoRow label="Gender" value={ticket.sex} />
                    {!isInvitationRsvp && ticket.organization && <InfoRow label="Organization" value={ticket.organization} />}
                    {!isInvitationRsvp && ticket.job_title && <InfoRow label="Job Title" value={ticket.job_title} />}
                  </InfoCard>

                  {isInvitationRsvp && (
                    <InfoCard title="Invitation RSVP Information" icon={<FileText className="w-4 h-4" />}>
                      <InfoRow label="Organization" value={ticket.organization || 'Not provided'} />
                      <InfoRow label="Job Title / Position" value={ticket.job_title || 'Not provided'} />
                      <div className="mt-3 border-t border-zinc-700/60 pt-3">
                        <p className="text-xs text-zinc-500">Additional Notes</p>
                        <p className={`mt-2 whitespace-pre-wrap text-sm leading-relaxed ${ticket.notes ? 'text-zinc-200' : 'italic text-zinc-600'}`}>
                          {ticket.notes || 'Not provided'}
                        </p>
                      </div>
                      <p className="mt-3 border-t border-zinc-700/60 pt-3 text-[10px] leading-relaxed text-zinc-600">
                        Saved permanently from the attendee’s secure invitation RSVP.
                      </p>
                    </InfoCard>
                  )}

                  {/* Ticket Info */}
                  <InfoCard title="Ticket Information" icon={<Ticket className="w-4 h-4" />}>
                    <InfoRow label="Ticket Type" value={ticket.ticket_type} highlight />
                    <InfoRow label="Ticket Number" value={ticket.ticket_number || `TKT-${ticket.id?.split('-')[0]?.toUpperCase()}`} mono />
                    <InfoRow label="Status" value={ticket.status} badge={ticket.status === 'VALID' ? 'green' : 'red'} />
                    <InfoRow label="Issue Type" value={ISSUE_TYPE_LABELS[ticket.issue_type] || ticket.issue_type} />
                    <InfoRow label="Gate" value={getGateAssignment(ticket.ticket_type)} highlight />
                    <InfoRow label="Created" value={formatDateTime(ticket.created_at)} />
                    <InfoRow label="Email Delivered" value={ticket.emailed_at ? formatDateTime(ticket.emailed_at) : 'Not recorded'} badge={ticket.emailed_at ? 'green' : 'yellow'} />
                    {ticket.created_by_admin?.username && (
                      <InfoRow label="Created By" value={ticket.created_by_admin.username} />
                    )}
                    <InfoRow label="Scan Status" value={ticket.scan_status === 'SCANNED' ? `Scanned at ${formatDateTime(ticket.scanned_at)}` : 'Not Scanned'} />
                    {ticket.scanned_by_admin?.username && (
                      <InfoRow label="Scanned By" value={ticket.scanned_by_admin.username} />
                    )}
                  </InfoCard>

                  {/* Payment Info */}
                  <InfoCard title="Payment & Order" icon={<CreditCard className="w-4 h-4" />}>
                    <InfoRow label="Order ID" value={ticket.order_id || ticket.orders?.id} mono />
                    <InfoRow label="Order Created" value={formatDateTime(ticket.orders?.created_at)} />
                    <InfoRow label="Buyer" value={ticket.orders?.buyer_name || ticket.full_name} />
                    <InfoRow label="Buyer Email" value={ticket.orders?.buyer_email || ticket.email} />
                    <InfoRow label="Buyer Phone" value={ticket.orders?.buyer_phone || ticket.phone_number || '-'} />
                    <InfoRow label="Payment Status" value={ticket.orders?.payment_status || ticket.payment_status} badge={
                      (ticket.orders?.payment_status || ticket.payment_status) === 'PAID' ? 'green' :
                        (ticket.orders?.payment_status || ticket.payment_status) === 'WAIVED' ? 'purple' :
                          'yellow'
                    } />
                    <InfoRow label="Payment Method" value={ticket.orders?.payment_method || '-'} />
                    <InfoRow label="Original Price" value={`${ticket.price_original || ticket.orders?.base_cost || 0} JOD`} />
                    {(ticket.orders?.discount_amount || 0) > 0 && (
                      <InfoRow label="Discount" value={`- ${ticket.orders.discount_amount} JOD`} className="text-red-400" />
                    )}
                    {(ticket.orders?.service_charge || 0) > 0 && (
                      <InfoRow label="Service Charge" value={`+ ${ticket.orders.service_charge} JOD`} />
                    )}
                    <InfoRow label="Final Amount" value={`${ticket.final_amount || ticket.orders?.net_amount || 0} JOD`} highlight />
                    {ticket.orders?.promo_codes?.code && (
                      <InfoRow label="Promo Code" value={`${ticket.orders.promo_codes.code} (${ticket.orders.promo_codes.discount_type === 'percentage' ? ticket.orders.promo_codes.discount_value + '%' : ticket.orders.promo_codes.discount_value + ' JOD'})`} />
                    )}
                    {ticket.orders?.payment_reference && (
                      <InfoRow label="Payment Ref" value={ticket.orders.payment_reference} mono />
                    )}
                    {ticket.orders?.paid_at && (
                      <InfoRow label="Paid At" value={formatDateTime(ticket.orders.paid_at)} />
                    )}
                  </InfoCard>

                  {/* Invoice Info */}
                  {invoice && (
                    <InfoCard title="Invoice" icon={<FileText className="w-4 h-4" />}>
                      <InfoRow label="Invoice #" value={invoice.invoice_number} mono />
                      <InfoRow label="Amount" value={`${invoice.amount} ${invoice.currency}`} />
                      <InfoRow label="Status" value={invoice.invoice_status} badge={invoice.invoice_status === 'PAID' ? 'green' : 'yellow'} />
                      <InfoRow label="Generated" value={formatDateTime(invoice.generated_at)} />
                    </InfoCard>
                  )}

                  {/* Admin Notes */}
                  {(ticket.admin_note || ticket.orders?.admin_note || (!isInvitationRsvp && ticket.notes)) && (
                    <InfoCard title="Notes" icon={<Edit3 className="w-4 h-4" />}>
                      {ticket.admin_note && <p className="text-sm text-zinc-300">{ticket.admin_note}</p>}
                      {ticket.orders?.admin_note && <p className="text-sm text-zinc-400 mt-1">Order note: {ticket.orders.admin_note}</p>}
                      {!isInvitationRsvp && ticket.notes && <p className="text-sm text-zinc-400 mt-1">{ticket.notes}</p>}
                    </InfoCard>
                  )}

                  {/* Ticket ID */}
                  <div className="text-xs text-zinc-600 font-mono break-all pt-2">
                    Ticket ID: {ticket.id}
                  </div>
                </>
              )}

              {/* TIMELINE TAB */}
              {activeTab === 'timeline' && (
                <div className="space-y-0">
                  {timeline.length === 0 ? (
                    <div className="text-center py-12 text-zinc-500">
                      <Clock className="w-8 h-8 mx-auto mb-3 opacity-50" />
                      <p>No timeline events found</p>
                    </div>
                  ) : (
                    <div className="relative">
                      {/* Vertical line */}
                      <div className="absolute left-5 top-2 bottom-2 w-px bg-zinc-700" />

                      {timeline.map((evt: any, i: number) => {
                        const IconComponent = TIMELINE_ICONS[evt.icon] || Clock;
                        const colorClass = TIMELINE_COLORS[evt.type] || TIMELINE_COLORS.info;

                        return (
                          <div key={i} className="relative flex gap-4 pb-6 last:pb-0">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 ${colorClass} z-10`}>
                              <IconComponent className="w-4 h-4" />
                            </div>
                            <div className="pt-1 min-w-0">
                              <p className="text-sm font-semibold text-white">{evt.title}</p>
                              <p className="text-xs text-zinc-400 mt-0.5">{evt.description}</p>
                              <p className="text-xs text-zinc-600 mt-1 font-mono">{formatDateTime(evt.time)}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ACTIONS TAB */}
              {activeTab === 'actions' && (
                <div className="space-y-4">
                  {/* Quick Actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleAction('resend')}
                      disabled={isActionLoading}
                      className="flex items-center gap-2 p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400 text-sm font-medium hover:bg-blue-500/20 transition-colors disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" /> Resend Ticket
                    </button>
                    <button
                      onClick={() => {
                        if (confirm('Cancel this ticket? This cannot be undone easily.')) {
                          handleAction('cancel', { reason: actionNote || 'Cancelled by admin' });
                        }
                      }}
                      disabled={isActionLoading || ticket.status === 'CANCELLED'}
                      className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm font-medium hover:bg-red-500/20 transition-colors disabled:opacity-50"
                    >
                      <Ban className="w-4 h-4" /> Cancel Ticket
                    </button>
                  </div>

                  {/* Payment Actions */}
                  <InfoCard title="Payment Actions" icon={<DollarSign className="w-4 h-4" />}>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Payment Method</label>
                        <select
                          value={paymentMethod}
                          onChange={e => setPaymentMethod(e.target.value)}
                          className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:border-red-500 outline-none"
                        >
                          <option value="">Select method...</option>
                          <option value="credit_card">Online Card</option>
                          <option value="bank_transfer">Bank Transfer</option>
                          <option value="cash">Cash</option>
                          <option value="manual_admin">Manual Admin Payment</option>
                          <option value="waived">Waived / Gifted</option>
                          <option value="sponsor_allocation">Sponsor Allocation</option>
                          <option value="speaker_guest">Speaker Guest</option>
                          <option value="staff_team">Staff / Team</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Payment Reference</label>
                        <input
                          type="text"
                          value={paymentReference}
                          onChange={e => setPaymentReference(e.target.value)}
                          placeholder="e.g., bank transfer ref, receipt #"
                          className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-red-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-xs text-zinc-500 mb-1 block">Admin Note (required)</label>
                        <textarea
                          value={actionNote}
                          onChange={e => setActionNote(e.target.value)}
                          placeholder="Reason for this action..."
                          rows={2}
                          className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-red-500 outline-none resize-none"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          onClick={() => {
                            if (!actionNote.trim()) { showToast('Admin note is required', 'warning'); return; }
                            handleAction('mark_paid');
                          }}
                          disabled={isActionLoading}
                          className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400 text-xs font-bold hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
                        >
                          ✓ Mark Paid
                        </button>
                        <button
                          onClick={() => {
                            if (!actionNote.trim()) { showToast('Admin note is required', 'warning'); return; }
                            handleAction('mark_waived');
                          }}
                          disabled={isActionLoading}
                          className="p-2 bg-purple-500/10 border border-purple-500/20 rounded-lg text-purple-400 text-xs font-bold hover:bg-purple-500/20 transition-colors disabled:opacity-50"
                        >
                          🎁 Mark Waived
                        </button>
                        <button
                          onClick={() => {
                            if (!actionNote.trim()) { showToast('Admin note is required', 'warning'); return; }
                            handleAction('mark_failed');
                          }}
                          disabled={isActionLoading}
                          className="p-2 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-xs font-bold hover:bg-red-500/20 transition-colors disabled:opacity-50"
                        >
                          ✗ Mark Failed
                        </button>
                      </div>
                    </div>
                  </InfoCard>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slideIn {
          animation: slideIn 0.3s ease-out;
        }
      `}</style>
    </>
  );
}

// Reusable sub-components
function InfoCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-zinc-700/50 bg-zinc-800/30">
        <span className="text-red-400">{icon}</span>
        <h3 className="text-sm font-semibold text-zinc-200">{title}</h3>
      </div>
      <div className="px-4 py-3 space-y-2">{children}</div>
    </div>
  );
}

function InfoRow({ label, value, highlight, mono, badge, className }: {
  label: string;
  value: any;
  highlight?: boolean;
  mono?: boolean;
  badge?: 'green' | 'red' | 'yellow' | 'purple' | 'blue';
  className?: string;
}) {
  const badgeStyles: Record<string, string> = {
    green: 'bg-emerald-500/15 text-emerald-400',
    red: 'bg-red-500/15 text-red-400',
    yellow: 'bg-yellow-500/15 text-yellow-400',
    purple: 'bg-purple-500/15 text-purple-400',
    blue: 'bg-blue-500/15 text-blue-400',
  };

  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs text-zinc-500">{label}</span>
      {badge ? (
        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${badgeStyles[badge]}`}>
          {value ?? '-'}
        </span>
      ) : (
        <span className={`text-sm ${highlight ? 'text-white font-semibold' : 'text-zinc-300'} ${mono ? 'font-mono text-xs' : ''} ${className || ''}`}>
          {value ?? '-'}
        </span>
      )}
    </div>
  );
}
