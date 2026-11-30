import TicketSalesReadiness from './TicketSalesReadiness';
import { adminFetch } from '../../utils/admin-fetch';
import { canAccessAdminRoute } from '../../utils/admin-permissions';
import React, { useEffect, useState, useCallback } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Link } from 'react-router-dom';
import {
  Users, CreditCard, Ticket, ScanLine, AlertCircle,
  DollarSign, QrCode, CheckCircle2, XCircle, RefreshCw,
  Tags, Zap, Gift, Clock
} from 'lucide-react';
import { formatJod } from '../../utils/jod';

const TicketingCharts = React.lazy(() => import('./TicketingCharts'));

export default function TicketingOverview() {
  return <div className="space-y-6"><TicketSalesReadiness/><TicketingReport/></div>;
}

function TicketingReport() {
  const { token, user } = useAdminAuth();
  const [stats, setStats] = useState<any>(null);
  const [reportsOpen, setReportsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchStats = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch statistics');
      const data = await response.json();
      setStats(data);
      setLastUpdated(new Date());
      setError('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchStats(true);
    const interval = setInterval(() => { if (!document.hidden) void fetchStats(false); }, 30000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  if (loading && !stats) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-60 bg-zinc-800 rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-28 bg-zinc-900 border border-zinc-800 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-zinc-900 border border-zinc-800 rounded-xl" />
          <div className="h-80 bg-zinc-900 border border-zinc-800 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="flex items-center justify-center h-full text-red-500 gap-2">
        <AlertCircle /> {error}
        <button onClick={() => fetchStats(true)} className="ml-4 px-4 py-2 bg-zinc-800 rounded-lg text-white text-sm hover:bg-zinc-700">
          Retry
        </button>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Ticketing & revenue</h2>
          <p className="text-gray-400 text-sm mt-1">Payments, capacity and admission. Amounts are in JOD.</p>
          <p className="text-gray-500 text-xs mt-2 flex items-center gap-1.5">
            <Clock size={12} />
            Updates every 30s while visible · Amman time · {lastUpdated.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', timeZone:'Asia/Amman'})}
          </p>
        </div>
        <button
          onClick={() => fetchStats(false)}
          className="flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs text-gray-300 font-medium transition-colors"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-amber-700 bg-amber-950/30 p-3 text-sm text-amber-200">Refresh failed: {error}. Showing the last successful update.</div>}

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        {canAccessAdminRoute(user?.role, '/admin/issue-ticket', user?.pageAccess) && (
        <Link to="/admin/issue-ticket" className="flex items-center gap-1.5 px-3 py-1.5 bg-ted-red/10 border border-ted-red/20 text-ted-red rounded-lg text-xs font-semibold hover:bg-ted-red/20 transition-colors">
          <Zap size={12} /> Issue Ticket
        </Link>
        )}
        {canAccessAdminRoute(user?.role, '/admin/unpaid', user?.pageAccess) && (
        <Link to="/admin/unpaid" className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-900/10 border border-yellow-900/20 text-yellow-400 rounded-lg text-xs font-semibold hover:bg-yellow-900/20 transition-colors">
          <CreditCard size={12} /> Unpaid ({stats.unpaidRegistrations})
        </Link>
        )}
        {canAccessAdminRoute(user?.role, '/admin/scanner', user?.pageAccess) && (
        <Link to="/admin/scanner" className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-900/10 border border-blue-900/20 text-blue-400 rounded-lg text-xs font-semibold hover:bg-blue-900/20 transition-colors">
          <QrCode size={12} /> Open Scanner
        </Link>
        )}
        {canAccessAdminRoute(user?.role, '/admin/promo-codes', user?.pageAccess) && (
        <Link to="/admin/promo-codes" className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-900/10 border border-purple-900/20 text-purple-400 rounded-lg text-xs font-semibold hover:bg-purple-900/20 transition-colors">
          <Tags size={12} /> Promo Codes
        </Link>
        )}
        {canAccessAdminRoute(user?.role, '/admin/sponsor-outreach', user?.pageAccess) && (
        <Link to={canAccessAdminRoute(user?.role,'/admin/sponsorship',user?.pageAccess)?'/admin/sponsorship#outreach':'/admin/sponsor-outreach'} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-900/10 border border-emerald-900/20 text-emerald-400 rounded-lg text-xs font-semibold hover:bg-emerald-900/20 transition-colors">
          <Gift size={12} /> Partnership Outreach
        </Link>
        )}
      </div>

      {/* Primary Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Revenue Card - Prominent */}
        <div className="col-span-2 sm:col-span-1 bg-gradient-to-br from-ted-red/20 to-red-950/30 border border-red-900/40 rounded-xl p-4 sm:p-5">
          <div className="flex justify-between items-start mb-3">
          <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-red-300">Paid Revenue</p>
            <div className="p-1.5 rounded-lg bg-ted-red"><DollarSign size={16} className="text-white" /></div>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white">{formatJod(stats.totalRevenue || 0)} <span className="text-sm font-medium text-red-300">JOD</span></h3>
          <p className="text-[9px] text-red-400/50 mt-1">Excludes waived/gifted tickets</p>
          {stats.totalDiscountGiven > 0 && (
            <p className="text-[10px] text-red-400/70 mt-0.5">-{formatJod(stats.totalDiscountGiven)} JOD in discounts</p>
          )}
        </div>

        <StatCard title="Total Registrations" value={stats.totalRegistrations} icon={<Users size={16} className="text-white" />} />
        <StatCard title="Paid Attendees" value={stats.paidAttendees} icon={<CheckCircle2 size={16} className="text-green-400" />} accent="green" />
        <StatCard title="Waived / Gifted" value={stats.waivedGiftedTickets || 0} icon={<Gift size={16} className="text-purple-400" />} accent="purple" />
      </div>

      {/* Valid & Unpaid row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard title="Valid Attendees" value={stats.validAttendees || 0} icon={<CheckCircle2 size={16} className="text-emerald-400" />} accent="green" />
        <StatCard title="Unpaid" value={stats.unpaidRegistrations} icon={<CreditCard size={16} className="text-yellow-400" />} accent="yellow" />
        <StatCard title="Failed Payments" value={stats.failedPayments} icon={<AlertCircle size={16} className="text-red-400" />} accent="red" />
        <StatCard title="Pending Invoices" value={stats.pendingInvoices} icon={<Clock size={16} className="text-blue-400" />} accent="blue" />
      </div>

      {/* Check-in Progress */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ScanLine size={16} className="text-blue-400" /> Check-in Progress
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">{stats.ticketsScanned} of {stats.validAttendees || stats.paidAttendees} valid attendees checked in</p>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white">
            {stats.scanPercentage}%
          </div>
        </div>
        <div className="w-full h-3 bg-zinc-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-600 to-blue-400 rounded-full transition-all duration-1000"
            style={{ width: `${stats.scanPercentage}%` }}
          />
        </div>
        <div className="flex justify-between mt-2 text-[10px] text-gray-500">
          <span>Scanned: {stats.ticketsScanned}</span>
          <span>Remaining: {stats.ticketsNotScanned}</span>
        </div>
      </div>

      <details onToggle={event => setReportsOpen(event.currentTarget.open)} className="rounded-xl border border-zinc-800 bg-zinc-950/30 p-4 sm:p-5">
        <summary className="cursor-pointer font-semibold text-sm text-white">Detailed ticketing reports</summary>
        <p className="text-xs text-zinc-400 mt-2">Ticket categories, registrations, check-in breakdown and payment methods.</p>
        <div className="space-y-6 mt-5">
      {/* Secondary Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <MiniCard label="Gifted" value={stats.giftedTickets} icon={<Gift size={14} className="text-purple-400" />} />
        <MiniCard label="Sponsor" value={stats.sponsorTickets || 0} icon={<Users size={14} className="text-amber-400" />} />
        <MiniCard label="Speaker Guest" value={stats.speakerGuestTickets || 0} icon={<Ticket size={14} className="text-pink-400" />} />
        <MiniCard label="Staff / Team" value={stats.staffTeamTickets || 0} icon={<Users size={14} className="text-cyan-400" />} />
        <MiniCard label="Promo Uses" value={stats.promoCodeUsage} icon={<Tags size={14} className="text-teal-400" />} />
        <MiniCard label="Cancelled" value={stats.cancelledTickets} icon={<XCircle size={14} className="text-red-400" />} danger />
      </div>

        {reportsOpen && <React.Suspense fallback={<p role="status" className="py-6 text-sm text-zinc-400">Loading charts…</p>}><TicketingCharts stats={stats} /></React.Suspense>}
        </div>
      </details>
    </div>
  );
}

// Sub-components
function StatCard({ title, value, icon, accent }: { title: string, value: number, icon: React.ReactNode, accent?: string }) {
  const accentStyles: Record<string, { border: string; bg: string }> = {
    green: { border: 'border-green-900/30', bg: 'bg-green-950/20' },
    yellow: { border: 'border-yellow-900/30', bg: 'bg-yellow-950/20' },
    purple: { border: 'border-purple-900/30', bg: 'bg-purple-950/20' },
    red: { border: 'border-red-900/30', bg: 'bg-red-950/20' },
    blue: { border: 'border-blue-900/30', bg: 'bg-blue-950/20' },
  };
  const s = accentStyles[accent || ''] || { border: 'border-zinc-800', bg: 'bg-zinc-900' };
  return (
    <div className={`${s.bg} border ${s.border} rounded-xl p-4 sm:p-5`}>
      <div className="flex justify-between items-start mb-3">
        <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gray-400">{title}</p>
        <div className="p-1.5 rounded-lg bg-zinc-800">{icon}</div>
      </div>
      <h3 className="text-xl sm:text-2xl font-black text-white">{(value ?? 0).toLocaleString()}</h3>
    </div>
  );
}

function MiniCard({ label, value, icon, danger }: { label: string, value: number, icon: React.ReactNode, danger?: boolean }) {
  return (
    <div className={`rounded-lg p-3 border ${danger ? 'bg-red-950/20 border-red-900/30' : 'bg-zinc-900 border-zinc-800'}`}>
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">{label}</span>
      </div>
      <span className={`text-lg font-black ${danger && (value ?? 0) > 0 ? 'text-red-400' : 'text-white'}`}>{value ?? 0}</span>
    </div>
  );
}
