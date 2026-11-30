import { adminFetch } from '../../utils/admin-fetch';
import React, { useEffect, useState, useCallback } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import { TICKET_TIERS } from '../../config/tickets';
import {
  Package, RefreshCw, Edit3, Save, X,
  CheckCircle2, Eye, EyeOff, TrendingUp, Users, DollarSign, Ticket
} from 'lucide-react';

interface TicketType {
  name: string;
  price: number;
  capacity: number;
  sold: number;
  gifted: number;
  reserved: number;
  scanned: number;
  revenue: number;
  remaining: number;
  visibility: string;
  status: string;
}

export default function TicketInventory() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [inventory, setInventory] = useState<TicketType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingType, setEditingType] = useState<string | null>(null);
  const [editCapacity, setEditCapacity] = useState('');
  const [editVisibility, setEditVisibility] = useState('public');
  const [editStatus, setEditStatus] = useState('active');
  const [saving, setSaving] = useState(false);

  const fetchInventory = useCallback(async () => {
    setError('');
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/ticket-inventory', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || 'Failed to fetch inventory');
      setInventory(data);
    } catch (err: any) {
      setError(err.message || 'Live inventory could not be loaded. Refresh before changing capacities.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchInventory(); }, [fetchInventory]);

  const parsedCapacity = Number(editCapacity);
  const validCapacity = /^\d+$/.test(editCapacity.trim()) && Number.isSafeInteger(parsedCapacity);

  const handleSaveCapacity = async (typeName: string) => {
    if (!validCapacity || saving || error) return;
    setSaving(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/ticket-inventory', {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticket_type: typeName,
          total_capacity: parsedCapacity,
          visibility: editVisibility,
          status: editStatus,
        })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Failed to update');
      showToast('Capacity updated successfully', 'success');
      setEditingType(null);
      await fetchInventory();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: TicketType) => {
    setEditingType(item.name);
    setEditCapacity(String(item.capacity));
    setEditVisibility(item.visibility);
    setEditStatus(item.status);
  };

  const canModify = user?.role === 'Super Admin' && !error;

  // Summary totals
  const totals = inventory.reduce((acc, item) => ({
    capacity: acc.capacity + item.capacity,
    sold: acc.sold + item.sold,
    gifted: acc.gifted + item.gifted,
    scanned: acc.scanned + item.scanned,
    revenue: acc.revenue + item.revenue,
    remaining: acc.remaining + item.remaining,
  }), { capacity: 0, sold: 0, gifted: 0, scanned: 0, revenue: 0, remaining: 0 });

  const uncappedCount = inventory.filter(item => item.capacity === 0).length;
  const limitedCapacity = uncappedCount > 0 && totals.capacity > 0;

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 bg-zinc-800 rounded-lg" />
        <div className="h-64 bg-zinc-900 border border-zinc-800 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && <div role="alert" className="rounded-xl border border-red-800 bg-red-950/30 p-4 text-sm text-red-300">{error} <button type="button" onClick={() => void fetchInventory()} className="ml-3 underline">Retry inventory</button></div>}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Package className="text-ted-red" /> Ticket Inventory
          </h1>
          <p className="text-gray-500 text-xs mt-1">Track capacity, sales, and availability for each ticket type</p>
        </div>
        <button onClick={() => { setLoading(true); fetchInventory(); }}
          className="flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs text-gray-300 font-medium transition-colors">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Summary Cards */}
      {inventory.length > 0 && <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <SummaryCard label={limitedCapacity ? "Capacity in capped classes" : "Total capacity"} value={totals.capacity > 0 ? totals.capacity : 'Uncapped'} icon={<Package size={14} className="text-zinc-400" />} />
        <SummaryCard label="Sold" value={totals.sold} icon={<Ticket size={14} className="text-green-400" />} />
        <SummaryCard label="Gifted" value={totals.gifted} icon={<Users size={14} className="text-purple-400" />} />
        <SummaryCard label="Checked In" value={totals.scanned} icon={<CheckCircle2 size={14} className="text-blue-400" />} />
        <SummaryCard label={limitedCapacity ? "Remaining in capped classes" : "Remaining"} value={uncappedCount === inventory.length ? 'Uncapped' : totals.remaining} icon={<TrendingUp size={14} className="text-yellow-400" />} />
        <SummaryCard label="Revenue" value={`${totals.revenue.toLocaleString()} JOD`} icon={<DollarSign size={14} className="text-ted-red" />} />
      </div>}
      {uncappedCount > 0 && <p className="text-sm text-amber-200">
        {uncappedCount} {uncappedCount === 1 ? 'ticket class has' : 'ticket classes have'} no capacity limit. Enter a seat limit for each class that should sell out.
      </p>}

      {editingType && <p id="capacity-hint" className="text-xs text-zinc-300">Enter a whole number of seats. Use 0 only for an uncapped class.</p>}
      {/* Inventory Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] text-gray-500 uppercase tracking-wider border-b border-zinc-800">
                <th className="text-left p-3 font-bold">Ticket Type</th>
                <th className="text-center p-3 font-bold">Price</th>
                <th className="text-center p-3 font-bold">Capacity</th>
                <th className="text-center p-3 font-bold">Sold</th>
                <th className="text-center p-3 font-bold">Gifted</th>
                <th className="text-center p-3 font-bold">Scanned</th>
                <th className="text-center p-3 font-bold">Remaining</th>
                <th className="text-center p-3 font-bold">Revenue</th>
                <th className="text-center p-3 font-bold">Status</th>
                <th className="text-center p-3 font-bold">Visibility</th>
                {canModify && <th className="text-center p-3 font-bold">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => {
                const isEditing = editingType === item.name;
                const fillPercent = item.capacity > 0 ? Math.round(((item.sold + item.gifted) / item.capacity) * 100) : 0;

                return (
                  <tr key={item.name} className="border-b border-zinc-800/50 hover:bg-zinc-800/30 transition-colors">
                    <td className="p-3">
                      <div className="font-bold text-white text-sm">{item.name}</div>
                      {item.capacity > 0 && (
                        <div className="mt-1.5 w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${fillPercent >= 90 ? 'bg-red-500' : fillPercent >= 70 ? 'bg-yellow-500' : 'bg-emerald-500'}`}
                            style={{ width: `${Math.min(fillPercent, 100)}%` }}
                          />
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-center font-mono text-xs text-zinc-300">{item.price} JOD</td>
                    <td className="p-3 text-center">
                      {isEditing ? (
                        <input
                          type="number" min="0" step="1" aria-label={`Capacity for ${item.name}`}
                          aria-describedby="capacity-hint"
                          value={editCapacity}
                          onChange={e => setEditCapacity(e.target.value)}
                          className="w-20 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-white text-center focus:border-ted-red outline-none"
                        />
                      ) : (
                        <span className="font-bold text-white">{item.capacity || 'Uncapped'}</span>
                      )}
                    </td>
                    <td className="p-3 text-center text-emerald-400 font-bold">{item.sold}</td>
                    <td className="p-3 text-center text-purple-400 font-bold">{item.gifted}</td>
                    <td className="p-3 text-center text-blue-400 font-bold">{item.scanned}</td>
                    <td className="p-3 text-center">
                      <span className={`font-bold ${item.remaining <= 0 && item.capacity > 0 ? 'text-red-400' : 'text-yellow-400'}`}>
                        {item.capacity > 0 ? item.remaining : '∞'}
                      </span>
                    </td>
                    <td className="p-3 text-center font-mono text-xs text-ted-red font-bold">
                      {item.revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-3 text-center">
                      {isEditing ? (
                        <select value={editStatus} onChange={e => setEditStatus(e.target.value)}
                          className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-white focus:border-ted-red outline-none">
                          <option value="active">Active</option>
                          <option value="sold_out">Sold Out</option>
                          <option value="closed">Closed</option>
                          <option value="coming_soon">Coming Soon</option>
                        </select>
                      ) : (
                        <StatusBadge status={item.status} />
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {isEditing ? (
                        <select value={editVisibility} onChange={e => setEditVisibility(e.target.value)}
                          className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-white focus:border-ted-red outline-none">
                          <option value="public">Public</option>
                          <option value="hidden">Hidden</option>
                          <option value="internal">Internal</option>
                        </select>
                      ) : (
                        <span className={`text-xs font-bold ${item.visibility === 'public' ? 'text-emerald-400' : item.visibility === 'internal' ? 'text-orange-400' : 'text-zinc-500'}`}>
                          {item.visibility === 'public' ? <Eye size={14} className="inline" /> : <EyeOff size={14} className="inline" />} {item.visibility}
                        </span>
                      )}
                    </td>
                    {canModify && (
                      <td className="p-3 text-center">
                        {isEditing ? (
                          <div className="flex items-center gap-1 justify-center">
                            <button onClick={() => handleSaveCapacity(item.name)} aria-label={`Save ${item.name} inventory`} disabled={saving || !validCapacity}
                              className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg hover:bg-emerald-500/20 transition-colors disabled:opacity-50">
                              <Save size={14} />
                            </button>
                            <button onClick={() => setEditingType(null)} aria-label="Cancel inventory changes" disabled={saving}
                              className="p-1.5 bg-zinc-800 text-zinc-400 rounded-lg hover:bg-zinc-700 transition-colors">
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => startEdit(item)} aria-label={`Edit ${item.name} inventory`}
                            className="p-1.5 bg-zinc-800 text-zinc-400 rounded-lg hover:bg-zinc-700 hover:text-white transition-colors">
                            <Edit3 size={14} />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <p className="text-[9px] text-gray-500 uppercase tracking-wider font-bold">{label}</p>
      </div>
      <p className="text-lg font-black text-white">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: 'bg-emerald-500/10 text-emerald-400',
    sold_out: 'bg-red-500/10 text-red-400',
    closed: 'bg-zinc-700/50 text-zinc-400',
    coming_soon: 'bg-blue-500/10 text-blue-400',
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${styles[status] || styles.active}`}>
      {status.replace('_', ' ')}
    </span>
  );
}
