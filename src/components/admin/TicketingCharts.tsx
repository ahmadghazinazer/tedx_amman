import { CreditCard, TrendingUp, BarChart3, QrCode } from 'lucide-react';
import { formatJod } from '../../utils/jod';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell } from 'recharts';

const CHART_COLORS = ['#e62b1e', '#eeeeef', '#993830', '#a1a1aa', '#67332f', '#53535b'];

export default function TicketingCharts({ stats }: {stats: any}) {
  // Prepare chart data
  const revenueByTypeData = Object.entries(stats.revenueByTicketType || {}).map(([name, val]: any) => ({
    name: name.length > 16 ? name.substring(0, 16) + '…' : name,
    fullName: name,
    revenue: Number(val.revenue),
    count: val.count
  }));

  // Ticket value issued (face value of all valid tickets, including gifted)
  const ticketValueData = Object.entries(stats.ticketValueByType || {}).map(([name, val]: any) => ({
    name: name.length > 16 ? name.substring(0, 16) + '…' : name,
    fullName: name,
    revenue: Number(val.value),
    count: val.count
  }));

  const revenueByMethodData = Object.entries(stats.revenueByPaymentMethod || {}).map(([name, val]: any) => ({
    name: name.replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
    revenue: Number(val.revenue),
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
            {p.name === 'revenue' ? `${formatJod(p.value)} JOD` : p.value.toLocaleString()}
          </p>
        ))}
      </div>
    );
  };

  return (<>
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
                <p className="text-lg font-black text-white mt-1">{formatJod(item.revenue)} <span className="text-xs font-normal text-gray-500">JOD</span></p>
                <p className="text-[10px] text-gray-500 mt-0.5">{item.count} orders</p>
              </div>
            ))}
          </div>
        </div>
      )}
  </>);
}
