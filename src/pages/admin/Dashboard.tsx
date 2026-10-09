import OperationsOverview from '../../components/admin/OperationsOverview';
import { adminFetch } from '../../utils/admin-fetch';
import { canAccessAdminRoute } from '../../utils/admin-permissions';
import React, { useEffect, useState, useCallback } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Link } from 'react-router-dom';
import {
  Users, CreditCard, Ticket, ScanLine, TrendingUp, AlertCircle,
  DollarSign, QrCode, CheckCircle2, XCircle, RefreshCw,
  BarChart3, Tags, ArrowUpRight, Zap, Gift, Clock
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from 'recharts';

const CHART_COLORS = ['#e62b1e', '#eeeeef', '#993830', '#a1a1aa', '#67332f', '#53535b'];

export default function Dashboard() {
  const { token, user } = useAdminAuth();
  const [stats, setStats] = useState<any>(null);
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

  // Prepare chart data
  const revenueByTypeData = Object.entries(stats.revenueByTicketType || {}).map(([name, val]: any) => ({
    name: name.length > 16 ? name.substring(0, 16) + '…' : name,
    fullName: name,
    revenue: Math.round(val.revenue),
    count: val.count
  }));

  // Ticket value issued (face value of all valid tickets, including gifted)
  const ticketValueData = Object.entries(stats.ticketValueByType || {}).map(([name, val]: any) => ({
    name: name.length > 16 ? name.substring(0, 16) + '…' : name,
    fullName: name,
    revenue: Math.round(val.value),
    count: val.count
  }));

  const revenueByMethodData = Object.entries(stats.revenueByPaymentMethod || {}).map(([name, val]: any) => ({
    name: name.replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
    revenue: Math.round(val.revenue),
    count: val.count
  }));

  const dailyData = Object.entries(stats.dailyRegistrations || {}).map(([date, count]: any) => ({
    date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    registrations: count
  }));

  const typeBreakdownData = Object.entries(stats.ticketTypeBreakdown || {}).map(([name, val]: any, idx) => ({
    name: name.length > 20 ? name.substring(0, 20) + '…' : name,
    fullName: name,
    ...val,
    color: CHART_COLORS[idx % CHART_COLORS.length]
  }));

  const scanPieData = [
    { name: 'Scanned', value: stats.ticketsScanned || 0, color: '#22c55e' },
    { name: 'Not Scanned', value: stats.ticketsNotScanned || 0, color: '#374151' },
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-3 shadow-xl">
        <p className="text-xs text-gray-400 mb-1">{label || payload[0]?.name}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} className="text-sm font-bold text-white">
            {p.name === 'revenue' ? `${p.value.toLocaleString()} JOD` : p.value.toLocaleString()}
          </p>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white">
            {new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}, <span className="text-ted-red">{user?.username || 'Admin'}</span>
          </h1>
          <p className="text-gray-400 text-sm mt-1">Here is what is happening with TEDxAmman today.</p>
          <p className="text-gray-500 text-xs mt-2 flex items-center gap-1.5">
            <Clock size={12} />
            Auto-refreshes every 30s · Updated {lastUpdated.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', second:'2-digit'})}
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

      <OperationsOverview />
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
        <Link to="/admin/sponsor-outreach" className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-900/10 border border-emerald-900/20 text-emerald-400 rounded-lg text-xs font-semibold hover:bg-emerald-900/20 transition-colors">
          <Gift size={12} /> Sponsor Outreach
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
          <h3 className="text-xl sm:text-2xl font-black text-white">{stats.totalRevenue?.toLocaleString(undefined, {minimumFractionDigits: 2})} <span className="text-sm font-medium text-red-300">JOD</span></h3>
          <p className="text-[9px] text-red-400/50 mt-1">Excludes waived/gifted tickets</p>
          {stats.totalDiscountGiven > 0 && (
            <p className="text-[10px] text-red-400/70 mt-0.5">-{stats.totalDiscountGiven.toFixed(2)} JOD in discounts</p>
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

      {/* Secondary Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <MiniCard label="Gifted" value={stats.giftedTickets} icon={<Gift size={14} className="text-purple-400" />} />
        <MiniCard label="Sponsor" value={stats.sponsorTickets || 0} icon={<Users size={14} className="text-amber-400" />} />
        <MiniCard label="Speaker Guest" value={stats.speakerGuestTickets || 0} icon={<Ticket size={14} className="text-pink-400" />} />
        <MiniCard label="Staff / Team" value={stats.staffTeamTickets || 0} icon={<Users size={14} className="text-cyan-400" />} />
        <MiniCard label="Promo Uses" value={stats.promoCodeUsage} icon={<Tags size={14} className="text-teal-400" />} />
        <MiniCard label="Cancelled" value={stats.cancelledTickets} icon={<XCircle size={14} className="text-red-400" />} danger />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue / Ticket Value by Type */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-5">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <BarChart3 size={16} className="text-ted-red" />
            {revenueByTypeData.length > 0 ? 'Paid Revenue by Type' : 'Ticket Value Issued by Type'}
          </h3>
          {(revenueByTypeData.length > 0 || ticketValueData.length > 0) ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueByTypeData.length > 0 ? revenueByTypeData : ticketValueData} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="revenue" fill={revenueByTypeData.length > 0 ? '#22c55e' : '#6b7280'} radius={[4, 4, 0, 0]} maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-gray-500 text-sm">No revenue data yet</div>
          )}
          {revenueByTypeData.length === 0 && ticketValueData.length > 0 && (
            <p className="text-[10px] text-zinc-500 text-center mt-2">Showing face value of issued tickets (no paid revenue yet)</p>
          )}
        </div>

        {/* Daily Registration Trend */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-5">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <TrendingUp size={16} className="text-blue-400" /> Registrations (Last 14 Days)
          </h3>
          {dailyData.some(d => d.registrations > 0) ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={dailyData} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
                <defs>
                  <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="registrations" stroke="#3b82f6" fill="url(#regGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-gray-500 text-sm">No registrations in the last 14 days</div>
          )}
        </div>
      </div>

      {/* Ticket Type Performance + Check-in Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ticket Type Performance Table */}
        <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-5">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <BarChart3 size={16} className="text-purple-400" /> Ticket Type Performance
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] text-gray-500 uppercase tracking-wider border-b border-zinc-800">
                  <th className="text-left pb-3 pr-4">Type</th>
                  <th className="text-right pb-3 px-2">Total</th>
                  <th className="text-right pb-3 px-2">Valid</th>
                  <th className="text-right pb-3 px-2">Scanned</th>
                  <th className="text-right pb-3 px-2">Cancelled</th>
                  <th className="text-right pb-3 pl-2">Check-in %</th>
                </tr>
              </thead>
              <tbody>
                {typeBreakdownData.map((row: any, i: number) => (
                  <tr key={i} className="border-b border-zinc-800/50 last:border-0">
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
                        <span className="text-white font-medium text-xs" title={row.fullName}>{row.name}</span>
                      </div>
                    </td>
                    <td className="text-right text-gray-300 px-2">{row.total}</td>
                    <td className="text-right text-green-400 px-2">{row.valid}</td>
                    <td className="text-right text-blue-400 px-2">{row.scanned}</td>
                    <td className="text-right text-red-400 px-2">{row.cancelled}</td>
                    <td className="text-right font-bold text-white pl-2">
                      {row.valid > 0 ? Math.round((row.scanned / row.valid) * 100) : 0}%
                    </td>
                  </tr>
                ))}
                {typeBreakdownData.length === 0 && (
                  <tr><td colSpan={6} className="text-center py-8 text-gray-500 text-xs">No ticket data yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Check-in Donut */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <QrCode size={16} className="text-green-400" /> Check-in Status
          </h3>
          {stats.validAttendees > 0 ? (
            <div className="relative">
              <ResponsiveContainer width={180} height={180}>
                <PieChart>
                  <Pie
                    data={scanPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    dataKey="value"
                    startAngle={90}
                    endAngle={-270}
                    strokeWidth={0}
                  >
                    {scanPieData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black text-white">{stats.scanPercentage}%</span>
                <span className="text-[10px] text-gray-500">checked in</span>
              </div>
            </div>
          ) : (
            <div className="h-[180px] flex items-center justify-center text-gray-500 text-sm">No data</div>
          )}
          <div className="flex items-center gap-4 mt-3 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
              <span className="text-gray-400">Scanned ({stats.ticketsScanned})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-gray-700" />
              <span className="text-gray-400">Remaining ({stats.ticketsNotScanned})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Revenue by Payment Method */}
      {revenueByMethodData.length > 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-5">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <CreditCard size={16} className="text-green-400" /> Revenue by Payment Method
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {revenueByMethodData.map((item, i) => (
              <div key={i} className="bg-zinc-800/50 rounded-lg p-3 border border-zinc-700/50">
                <p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">{item.name}</p>
                <p className="text-lg font-black text-white mt-1">{item.revenue.toLocaleString()} <span className="text-xs font-normal text-gray-500">JOD</span></p>
                <p className="text-[10px] text-gray-500 mt-0.5">{item.count} orders</p>
              </div>
            ))}
          </div>
        </div>
      )}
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
