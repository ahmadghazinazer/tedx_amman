import { adminFetch } from '../../utils/admin-fetch';
import React, { useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Ticket, Mail, DollarSign, AlertCircle, CheckCircle2, Users, Building2, Upload, X, ShieldAlert } from 'lucide-react';
import { TICKET_TIERS } from '../../config/tickets';

interface DuplicateTicket {
  id: string;
  ticket_number?: string;
  full_name: string;
  email: string;
  ticket_type: string;
  created_at?: string;
}

interface DuplicateConfirmation {
  message: string;
  tickets: DuplicateTicket[];
}

export default function TicketGenerator() {
  const { token, user } = useAdminAuth();

  const [issueType, setIssueType] = useState('gifted');
  const [ticketType, setTicketType] = useState(TICKET_TIERS[0].name);
  const [customPrice, setCustomPrice] = useState('0');
  const [adminNote, setAdminNote] = useState('');
  const [organization, setOrganization] = useState('');

  const [attendees, setAttendees] = useState([{ fullName: '', email: '', phoneNumber: '', age: '', sex: 'Male' }]);
  const [showCsvPaste, setShowCsvPaste] = useState(false);
  const [csvText, setCsvText] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [duplicateConfirmation, setDuplicateConfirmation] = useState<DuplicateConfirmation | null>(null);

  const addAttendee = () => {
    setDuplicateConfirmation(null);
    setAttendees([...attendees, { fullName: '', email: '', phoneNumber: '', age: '', sex: 'Male' }]);
  };

  const removeAttendee = (index: number) => {
    setDuplicateConfirmation(null);
    setAttendees(attendees.filter((_, i) => i !== index));
  };

  const updateAttendee = (index: number, field: string, value: string) => {
    setDuplicateConfirmation(null);
    const updated = [...attendees];
    (updated[index] as any)[field] = value;
    setAttendees(updated);
  };

  const generateTickets = async (overrideDuplicate = false) => {
    const confirmedDuplicateTicketIds = overrideDuplicate
      ? (duplicateConfirmation?.tickets || []).map((ticket) => ticket.id)
      : [];
    setLoading(true);
    setError('');
    setSuccess('');
    setDuplicateConfirmation(null);

    const totalCost = issueType === 'gifted' ? 0 : Number(customPrice);

    try {
      const response = await adminFetch('/.netlify/functions/admin-issue-ticket', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ticketType,
          attendees,
          sendMethod: 'individual',
          baseCost: totalCost,
          totalCost: totalCost,
          issueType,
          paymentStatus: ['gifted', 'complimentary', 'speaker_guest', 'staff_team', 'sponsor_allocation'].includes(issueType)
            ? (totalCost > 0 ? 'PAID' : 'WAIVED')
            : issueType === 'invoice_only' ? 'PENDING'
              : 'PAID',
          adminNote: issueType !== 'invoice_only' ? adminNote : undefined,
          overrideDuplicate,
          confirmedDuplicateTicketIds,
        })
      });

      const rawResponse = await response.text();
      let data: any = {};
      try {
        data = rawResponse ? JSON.parse(rawResponse) : {};
      } catch {
        if (/timeout/i.test(rawResponse)) {
          throw new Error('Email delivery took longer than the local Netlify response window. Check Registrations before trying again because the ticket may already have been issued.');
        }
        throw new Error(rawResponse || 'The ticket service returned an unreadable response.');
      }
      if (response.status === 409 && data.code === 'DUPLICATE_TICKET' && data.requiresConfirmation) {
        setDuplicateConfirmation({
          message: data.error || 'A matching valid ticket already exists.',
          tickets: Array.isArray(data.duplicates) ? data.duplicates : [],
        });
        return;
      }
      if (!response.ok) throw new Error(data.error || 'Failed to issue tickets');

      setSuccess(`Successfully processed ${data.ticketCount || attendees.length} ticket(s)! Order ID: ${data.orderId}`);
      setAttendees([{ fullName: '', email: '', phoneNumber: '', age: '', sex: 'Male' }]);
      setCustomPrice('0');
      setAdminNote('');
      setOrganization('');
      setDuplicateConfirmation(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    await generateTickets(false);
  };

  const parseCsv = () => {
    if (!csvText.trim()) return;
    const lines = csvText.trim().split('\n').filter(l => l.trim());
    const parsed = lines.map(line => {
      const parts = line.split(/[,\t]/).map(p => p.trim());
      return {
        fullName: parts[0] || '',
        email: parts[1] || '',
        phoneNumber: parts[2] || '',
        age: parts[3] || '25',
        sex: (parts[4] || 'Male').charAt(0).toUpperCase() === 'F' ? 'Female' : 'Male',
      };
    }).filter(a => a.fullName && a.email);
    if (parsed.length > 0) {
      setAttendees(parsed);
      setShowCsvPaste(false);
      setCsvText('');
    }
  };

  if (user?.role === 'Read-only Viewer' || user?.role === 'Check-in Scanner') {
    return (
      <div className="flex items-center justify-center h-[60vh] text-red-500 gap-2">
        <AlertCircle /> You do not have permission to issue tickets.
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white">Manual Ticket Generator</h1>
        <p className="text-gray-400 text-sm mt-1">Issue free tickets, custom priced tickets, or generate invoices.</p>
      </div>

      {error && (
        <div className="p-4 bg-red-900/30 border border-red-900 text-red-200 rounded-lg flex items-center gap-2">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {success && (
        <div className="p-4 bg-green-900/30 border border-green-900 text-green-200 rounded-lg flex items-center gap-2">
          <CheckCircle2 size={18} /> {success}
        </div>
      )}

      {duplicateConfirmation && (
        <div className="overflow-hidden rounded-xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 via-zinc-950 to-red-950/30 shadow-2xl shadow-black/40">
          <div className="flex items-start gap-4 border-b border-amber-500/20 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
              <ShieldAlert size={23} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-300">Administrator confirmation required</p>
              <h2 className="mt-1 text-lg font-black text-white">A valid matching ticket already exists</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-300">{duplicateConfirmation.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setDuplicateConfirmation(null)}
              className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-white/5 hover:text-white"
              aria-label="Cancel duplicate override"
            >
              <X size={18} />
            </button>
          </div>

          {duplicateConfirmation.tickets.length > 0 && (
            <div className="space-y-2 px-5 py-4">
              {duplicateConfirmation.tickets.map((existingTicket) => (
                <div key={existingTicket.id} className="grid gap-2 rounded-lg border border-white/5 bg-black/30 p-3 text-xs sm:grid-cols-[1fr_auto]">
                  <div>
                    <p className="font-bold text-white">{existingTicket.full_name}</p>
                    <p className="mt-1 text-zinc-400">{existingTicket.email} · {existingTicket.ticket_type}</p>
                  </div>
                  <div className="font-mono text-zinc-500 sm:text-right">
                    <p>{existingTicket.ticket_number || `TKT-${existingTicket.id.slice(0, 8).toUpperCase()}`}</p>
                    {existingTicket.created_at && <p className="mt-1">Created {new Date(existingTicket.created_at).toLocaleString()}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-white/5 px-5 py-4">
            <p className="mb-4 text-xs leading-5 text-zinc-400">
              Continuing will create and email a separate ticket with a new QR code. Your administrator username, reason, existing ticket ID, and new ticket ID will be permanently recorded in System Logs.
            </p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDuplicateConfirmation(null)}
                disabled={loading}
                className="rounded-lg border border-zinc-700 px-5 py-2.5 text-sm font-bold text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => generateTickets(true)}
                disabled={loading}
                className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-black text-black transition-colors hover:bg-amber-400 disabled:opacity-50"
              >
                {loading ? 'Generating...' : 'Confirm & Generate New Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleGenerate} className="space-y-6">

        {/* Issuance Settings */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <h2 className="text-lg font-bold text-white mb-4 border-b border-zinc-800 pb-2">Issuance Settings</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs text-gray-400 mb-2 uppercase">Action Type</label>
              <div className="space-y-2">
                {[
                  { value: 'gifted', icon: Ticket, label: 'Free / Gifted Ticket', desc: 'Amount = 0 JOD. Tickets sent immediately.' },
                  { value: 'complimentary', icon: Ticket, label: 'Complimentary', desc: 'VIP/media/partner comps. 0 JOD.' },
                  { value: 'speaker_guest', icon: Users, label: 'Speaker Guest', desc: 'Allocated by a speaker. 0 JOD.' },
                  { value: 'staff_team', icon: Users, label: 'Staff / Team', desc: 'Internal staff. 0 JOD.' },
                  { value: 'sponsor_allocation', icon: Building2, label: 'Sponsor Allocation', desc: 'Company/sponsor batch. Tracks org name.' },
                  { value: 'custom_price', icon: DollarSign, label: 'Custom Price Ticket', desc: 'Set a specific price. Tickets sent immediately.' },
                  { value: 'invoice_only', icon: Mail, label: 'Invoice Only', desc: 'Send invoice PDF. NO tickets generated yet.' },
                ].map(opt => (
                  <label key={opt.value} className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-zinc-800/50 transition-colors ${issueType === opt.value ? 'border-ted-red/50 bg-ted-red/5' : 'border-zinc-800'
                    }`}>
                    <input type="radio" name="issueType" checked={issueType === opt.value} onChange={() => { setIssueType(opt.value); setDuplicateConfirmation(null); }} className="text-ted-red focus:ring-ted-red bg-zinc-950 border-zinc-700" />
                    <div>
                      <div className="text-sm font-bold text-white flex items-center gap-2"><opt.icon size={14} /> {opt.label}</div>
                      <div className="text-xs text-gray-500">{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="ticket-tier" className="block text-xs text-gray-400 mb-1 uppercase">Ticket Tier</label>
                <select id="ticket-tier" value={ticketType} onChange={(e) => { setTicketType(e.target.value); setDuplicateConfirmation(null); }} className="w-full bg-zinc-950 border border-zinc-800 rounded p-3 text-white outline-none focus:border-ted-red">
                  {TICKET_TIERS.map(tier => (
                    <option key={tier.name} value={tier.name}>{tier.name} - {tier.price} JOD</option>
                  ))}
                </select>
              </div>

              {['sponsor_allocation'].includes(issueType) && (
                <div>
                  <label htmlFor="ticket-organization" className="block text-xs text-gray-400 mb-1 uppercase">Organization / Company Name</label>
                  <input id="ticket-organization"
                    type="text" required value={organization} onChange={(e) => setOrganization(e.target.value)}
                    placeholder="e.g. Zain Jordan, Orange, USAID"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded p-3 text-white outline-none focus:border-ted-red"
                  />
                </div>
              )}

              {['custom_price', 'invoice_only'].includes(issueType) && (
                <div>
                  <label htmlFor="ticket-custom-price" className="block text-xs text-gray-400 mb-1 uppercase">Total Custom Price (JOD)</label>
                  <input id="ticket-custom-price"
                    type="number" min="0" step="0.01" required value={customPrice} onChange={(e) => setCustomPrice(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded p-3 text-white outline-none focus:border-ted-red font-mono text-lg"
                  />
                </div>
              )}
            </div>
          </div>

          {issueType !== 'invoice_only' && (
            <div className="mt-4 pt-4 border-t border-zinc-800">
              <label htmlFor="ticket-admin-note" className="block text-xs text-ted-red font-bold mb-2 uppercase">Required Admin Note / Reason</label>
              <textarea id="ticket-admin-note"
                required
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="e.g. VIP Guest of Speaker X, Sponsor Allotment..."
                className="w-full bg-zinc-950 border border-red-900/50 rounded p-3 text-white outline-none focus:border-ted-red min-h-[80px]"
              />
            </div>
          )}
        </div>

        {/* Attendees List */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
          <div className="flex justify-between items-center mb-4 border-b border-zinc-800 pb-2">
            <h2 className="text-lg font-bold text-white">Recipient Details <span className="text-xs text-zinc-500 font-normal">({attendees.length} attendee{attendees.length > 1 ? 's' : ''})</span></h2>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowCsvPaste(!showCsvPaste)} className="text-xs bg-zinc-800 hover:bg-zinc-700 text-gray-300 px-3 py-1.5 rounded transition-colors flex items-center gap-1">
                <Upload size={12} /> {showCsvPaste ? 'Close CSV' : 'Paste CSV'}
              </button>
              <button type="button" onClick={addAttendee} className="text-xs bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1.5 rounded transition-colors">
                + Add Attendee
              </button>
            </div>
          </div>

          {/* CSV Paste Area */}
          {showCsvPaste && (
            <div className="mb-4 p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
              <label htmlFor="ticket-csv" className="block text-xs text-gray-400 mb-2 uppercase">Paste CSV Data (Name, Email, Phone, Age, Gender)</label>
              <textarea id="ticket-csv"
                value={csvText}
                onChange={e => setCsvText(e.target.value)}
                placeholder={"Ahmad Al-Nazer,ahmad@example.com,+962790000000,28,Male\nSara Ahmed,sara@example.com,+962791111111,25,Female"}
                rows={5}
                className="w-full bg-zinc-900 border border-zinc-800 rounded p-3 text-white font-mono text-xs outline-none focus:border-ted-red"
              />
              <div className="flex items-center justify-between mt-2">
                <p className="text-[10px] text-gray-500">Comma or tab separated. First two columns (name, email) are required.</p>
                <button type="button" onClick={parseCsv} className="px-4 py-1.5 bg-ted-red text-white text-xs font-bold rounded hover:bg-red-700 transition-colors">
                  Import {csvText.trim().split('\n').filter(l => l.trim()).length} Row(s)
                </button>
              </div>
            </div>
          )}

          <div className="space-y-6">
            {attendees.map((attendee, index) => (
              <div key={index} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4 border border-zinc-800 rounded-lg relative bg-zinc-950/50">
                {attendees.length > 1 && (
                  <button type="button" onClick={() => removeAttendee(index)} className="absolute -top-3 -right-3 bg-ted-red text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shadow-lg hover:scale-110 transition-transform">
                    ×
                  </button>
                )}

                <div className="lg:col-span-2">
                  <label htmlFor={`issue-attendee-name-${index}`} className="block text-xs text-gray-500 mb-1">Full Name<span className="sr-only"> for attendee {index+1}</span></label>
                  <input id={`issue-attendee-name-${index}`} type="text" required value={attendee.fullName} onChange={(e) => updateAttendee(index, 'fullName', e.target.value)} className="w-full bg-[#121212] border border-zinc-800 rounded p-2 text-white outline-none focus:border-ted-red" />
                </div>

                <div className="lg:col-span-2">
                  <label htmlFor={`issue-attendee-email-${index}`} className="block text-xs text-gray-500 mb-1">Email<span className="sr-only"> for attendee {index+1}</span></label>
                  <input id={`issue-attendee-email-${index}`} type="email" required value={attendee.email} onChange={(e) => updateAttendee(index, 'email', e.target.value)} className="w-full bg-[#121212] border border-zinc-800 rounded p-2 text-white outline-none focus:border-ted-red" />
                </div>

                <div className="lg:col-span-2">
                  <label htmlFor={`issue-attendee-phone-${index}`} className="block text-xs text-gray-500 mb-1">Phone Number<span className="sr-only"> for attendee {index+1}</span></label>
                  <input id={`issue-attendee-phone-${index}`} type="tel" required value={attendee.phoneNumber} onChange={(e) => updateAttendee(index, 'phoneNumber', e.target.value)} className="w-full bg-[#121212] border border-zinc-800 rounded p-2 text-white outline-none focus:border-ted-red" />
                </div>

                <div>
                  <label htmlFor={`issue-attendee-age-${index}`} className="block text-xs text-gray-500 mb-1">Age<span className="sr-only"> for attendee {index+1}</span></label>
                  <input id={`issue-attendee-age-${index}`} type="number" required min="12" value={attendee.age} onChange={(e) => updateAttendee(index, 'age', e.target.value)} className="w-full bg-[#121212] border border-zinc-800 rounded p-2 text-white outline-none focus:border-ted-red" />
                </div>

                <div>
                  <label htmlFor={`issue-attendee-gender-${index}`} className="block text-xs text-gray-500 mb-1">Gender<span className="sr-only"> for attendee {index+1}</span></label>
                  <select id={`issue-attendee-gender-${index}`} value={attendee.sex} onChange={(e) => updateAttendee(index, 'sex', e.target.value)} className="w-full bg-[#121212] border border-zinc-800 rounded p-2 text-white outline-none focus:border-ted-red">
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Summary Card */}
        <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400">Issue Summary</p>
            <p className="text-sm text-white font-bold mt-1">
              {attendees.length} × {ticketType}{organization ? ` - ${organization}` : ''}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400">Total Amount</p>
            <p className="text-xl font-black text-ted-red">
              {['gifted', 'complimentary', 'speaker_guest', 'staff_team'].includes(issueType)
                ? '0.00'
                : (Number(customPrice) * attendees.length).toFixed(2)
              } JOD
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-ted-red hover:bg-red-700 text-white font-black py-4 text-lg rounded-xl transition-colors shadow-xl disabled:opacity-50"
        >
          {loading ? 'Processing...' : issueType === 'invoice_only' ? `Generate & Email Invoice (${attendees.length})` : `Generate & Email ${attendees.length} Ticket(s)`}
        </button>

      </form>
    </div>
  );
}
