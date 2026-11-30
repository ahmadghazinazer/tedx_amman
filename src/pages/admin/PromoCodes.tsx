import { adminFetch } from '../../utils/admin-fetch';
import React, { useEffect, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { Plus, Tags, Trash2, AlertCircle, Percent, DollarSign, Search, Edit3, ChevronDown, ChevronUp, Calendar, Users, Eye } from 'lucide-react';
import { TICKET_TIERS } from '../../config/tickets';

export default function PromoCodes() {
  const { token, user } = useAdminAuth();
  const [promoCodes, setPromoCodes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Create/Edit Form
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    code: '', discountType: 'percentage', discountValue: '', quantityLimit: '',
    startAt: '', endAt: '', allowedTicketTypes: [] as string[], maxUsesPerEmail: '',
  });

  // Usage Details
  const [expandedCodeId, setExpandedCodeId] = useState<string | null>(null);
  const [usageData, setUsageData] = useState<Record<string, any[]>>({});
  const [loadingUsage, setLoadingUsage] = useState(false);

  const fetchPromoCodes = async () => {
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/promo-codes', { headers: { 'Authorization': `Bearer ${token}` } });
      if (!response.ok) throw new Error('Failed to fetch promo codes');
      setPromoCodes(await response.json());
      setError('');
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchPromoCodes(); }, [token]);

  const resetForm = () => {
    setFormData({ code: '', discountType: 'percentage', discountValue: '', quantityLimit: '', startAt: '', endAt: '', allowedTicketTypes: [], maxUsesPerEmail: '' });
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    setError('');
    try {
      const payload: any = {
        discount_type: formData.discountType,
        discount_value: Number(formData.discountValue),
        quantity_limit: formData.quantityLimit ? Number(formData.quantityLimit) : null,
        max_uses_per_email: formData.maxUsesPerEmail ? Number(formData.maxUsesPerEmail) : null,
        start_at: formData.startAt || null,
        end_at: formData.endAt || null,
        allowed_ticket_types: formData.allowedTicketTypes.length > 0 ? formData.allowedTicketTypes : null,
      };

      if (editingId) {
        payload.id = editingId;
        const response = await adminFetch('/.netlify/functions/admin-api/promo-codes', {
          method: 'PUT', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error((await response.json()).error || 'Failed to update');
      } else {
        payload.code = formData.code.toUpperCase();
        const response = await adminFetch('/.netlify/functions/admin-api/promo-codes', {
          method: 'POST', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error((await response.json()).error || 'Failed to create');
      }

      resetForm();
      await fetchPromoCodes();
    } catch (err: any) { setError(err.message); }
    finally { setIsCreating(false); }
  };

  const handleDelete = async (id: string, code: string) => {
    if (!window.confirm(`Deactivate promo code ${code}?`)) return;
    try {
      const response = await adminFetch('/.netlify/functions/admin-api/promo-codes', {
        method: 'DELETE', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Failed to deactivate');
      await fetchPromoCodes();
    } catch (err: any) { setError(err.message); }
  };

  const startEdit = (code: any) => {
    let parsedTypes: string[] = [];
    if (code.allowed_ticket_types) {
      try { parsedTypes = typeof code.allowed_ticket_types === 'string' ? JSON.parse(code.allowed_ticket_types) : code.allowed_ticket_types; } catch { parsedTypes = []; }
    }
    setEditingId(code.id);
    setFormData({
      code: code.code,
      discountType: code.discount_type,
      discountValue: String(code.discount_value),
      quantityLimit: code.quantity_limit ? String(code.quantity_limit) : '',
      maxUsesPerEmail: code.max_uses_per_email ? String(code.max_uses_per_email) : '',
      startAt: code.start_at ? code.start_at.split('T')[0] : '',
      endAt: code.end_at ? code.end_at.split('T')[0] : '',
      allowedTicketTypes: parsedTypes,
    });
  };

  const toggleUsageDetails = async (codeId: string) => {
    if (expandedCodeId === codeId) { setExpandedCodeId(null); return; }
    setExpandedCodeId(codeId);
    if (!usageData[codeId]) {
      setLoadingUsage(true);
      try {
        const response = await adminFetch(`/.netlify/functions/admin-api/promo-usage?promoId=${codeId}`, { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) throw new Error('Unable to load promo usage. Close and reopen this section to retry.');
        {
          const data = await response.json();
          setUsageData(prev => ({ ...prev, [codeId]: data }));
        }
      } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load promo usage.'); }
      finally { setLoadingUsage(false); }
    }
  };

  const toggleTicketType = (type: string) => {
    setFormData(prev => ({
      ...prev,
      allowedTicketTypes: prev.allowedTicketTypes.includes(type)
        ? prev.allowedTicketTypes.filter(t => t !== type)
        : [...prev.allowedTicketTypes, type]
    }));
  };

  const filtered = promoCodes.filter(c => {
    if (!search) return true;
    return c.code.toLowerCase().includes(search.toLowerCase());
  });

  const canModify = user?.role === 'Super Admin';

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-48 bg-zinc-800 rounded-lg" />
      <div className="h-64 bg-zinc-900 border border-zinc-800 rounded-xl" />
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-white">Promo Codes</h1>
        <p className="text-gray-500 text-xs mt-1">Create, edit, and track discount codes</p>
      </div>

      {error && (
        <div className="p-3 bg-red-900/20 border border-red-900/30 text-red-300 rounded-lg flex items-center gap-2 text-xs">
          <AlertCircle size={14} /> {error}
          <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-white">✕</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Form */}
        {canModify && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 h-fit">
            <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              {editingId ? <><Edit3 size={14} className="text-blue-400" /> Edit Code</> : <><Plus size={14} className="text-ted-red" /> Create Code</>}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              {!editingId && (
                <div>
                  <label className="block text-[10px] text-gray-500 mb-1 uppercase tracking-wider">Code Name</label>
                  <input type="text" required value={formData.code} onChange={(e) => setFormData({...formData, code: e.target.value.toUpperCase()})}
                    placeholder="e.g. TEDX10" className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-white text-sm outline-none focus:border-ted-red uppercase" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-gray-500 mb-1 uppercase tracking-wider">Type</label>
                  <select aria-label="Discount type" value={formData.discountType} onChange={(e) => setFormData({...formData, discountType: e.target.value})}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-white text-sm outline-none focus:border-ted-red">
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed (JOD)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-gray-500 mb-1 uppercase tracking-wider">Value</label>
                  <input type="number" required min="0" step="0.01" value={formData.discountValue} onChange={(e) => setFormData({...formData, discountValue: e.target.value})}
                    placeholder={formData.discountType === 'percentage' ? "10" : "5.00"}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-white text-sm outline-none focus:border-ted-red" />
                </div>
              </div>

              {/* Quick 100% free toggle */}
              {formData.discountType === 'percentage' && (
                <button type="button" onClick={() => setFormData({...formData, discountValue: '100'})}
                  className={`w-full py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    formData.discountValue === '100' ? 'bg-green-900/30 text-green-400 border border-green-900/40' : 'bg-zinc-800 text-gray-400 border border-zinc-700 hover:text-white'
                  }`}>
                  100% Free Ticket
                </button>
              )}

              <div>
                <label className="block text-[10px] text-gray-500 mb-1 uppercase tracking-wider">Usage Limit (Optional)</label>
                <input type="number" min="1" value={formData.quantityLimit} onChange={(e) => setFormData({...formData, quantityLimit: e.target.value})}
                  placeholder="Unlimited" className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-white text-sm outline-none focus:border-ted-red" />
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 mb-1 uppercase tracking-wider">Max Uses Per Email (Optional)</label>
                <input type="number" min="1" value={formData.maxUsesPerEmail} onChange={(e) => setFormData({...formData, maxUsesPerEmail: e.target.value})}
                  placeholder="Unlimited" className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-white text-sm outline-none focus:border-ted-red" />
                <p className="text-[8px] text-gray-600 mt-0.5">Limits how many times a single buyer email can use this code</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-gray-500 mb-1 uppercase tracking-wider">Start Date</label>
                  <input type="date" value={formData.startAt} onChange={(e) => setFormData({...formData, startAt: e.target.value})}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-white text-sm outline-none focus:border-ted-red" />
                </div>
                <div>
                  <label className="block text-[10px] text-gray-500 mb-1 uppercase tracking-wider">End Date</label>
                  <input type="date" value={formData.endAt} onChange={(e) => setFormData({...formData, endAt: e.target.value})}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-white text-sm outline-none focus:border-ted-red" />
                </div>
              </div>

              {/* Allowed Ticket Types */}
              <div>
                <label className="block text-[10px] text-gray-500 mb-1.5 uppercase tracking-wider">Allowed Ticket Types</label>
                <div className="flex flex-wrap gap-1.5">
                  {TICKET_TIERS.map(tier => (
                    <button key={tier.name} type="button" onClick={() => toggleTicketType(tier.name)}
                      className={`px-2 py-1 rounded text-[9px] font-bold transition-colors ${
                        formData.allowedTicketTypes.includes(tier.name) ? 'bg-ted-red/20 text-ted-red border border-ted-red/30' : 'bg-zinc-800 text-gray-400 border border-zinc-700 hover:text-white'
                      }`}>
                      {tier.name}
                    </button>
                  ))}
                </div>
                <p className="text-[9px] text-gray-600 mt-1">Leave empty = valid for all types</p>
              </div>

              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={isCreating}
                  className="flex-1 bg-ted-red hover:bg-red-700 text-white font-bold py-2 rounded-lg text-xs transition-colors disabled:opacity-50">
                  {isCreating ? 'Saving...' : editingId ? 'Update Code' : 'Create Code'}
                </button>
                {editingId && (
                  <button type="button" onClick={resetForm} className="px-4 py-2 bg-zinc-800 text-gray-300 rounded-lg text-xs hover:bg-zinc-700">Cancel</button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Promo Code List */}
        <div className={`${canModify ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-3`}>
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Tags size={14} className="text-ted-red" /> All Codes ({filtered.length})
            </h2>
            <div className="flex-1 relative max-w-[200px]">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-600" size={12} />
              <input type="text" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-7 pr-3 py-1.5 text-white text-xs focus:border-ted-red outline-none" />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8 text-center text-gray-500 bg-zinc-900 border border-zinc-800 rounded-xl text-sm">No promo codes found.</div>
          ) : (
            filtered.map(code => {
              const used = code.current_uses || code.quantity_used || 0;
              const limit = code.quantity_limit || code.max_uses;
              const totalDiscount = (usageData[code.id] || []).reduce((sum: number, o: any) => sum + (Number(o.discount_amount) || 0), 0);
              const isExpanded = expandedCodeId === code.id;
              let parsedTypes: string[] = [];
              try { if (code.allowed_ticket_types) parsedTypes = typeof code.allowed_ticket_types === 'string' ? JSON.parse(code.allowed_ticket_types) : code.allowed_ticket_types; } catch { parsedTypes = []; }

              return (
                <div key={code.id} className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
                  <div className="p-4 flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-base font-black tracking-widest text-white">{code.code}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${code.active !== false ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                          {code.active !== false ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[10px] text-gray-400">
                        <span className="flex items-center gap-1">
                          {code.discount_type === 'percentage' ? <Percent size={10} /> : <DollarSign size={10} />}
                          <strong className="text-white">{code.discount_value}</strong> {code.discount_type === 'percentage' ? '% off' : 'JOD off'}
                        </span>
                        <span>Used: <strong className="text-white">{used}</strong> / {limit || '∞'}</span>
                        {code.start_at && <span className="flex items-center gap-0.5"><Calendar size={10} /> From: {new Date(code.start_at).toLocaleDateString()}</span>}
                        {code.end_at && <span className="flex items-center gap-0.5"><Calendar size={10} /> Until: {new Date(code.end_at).toLocaleDateString()}</span>}
                      </div>
                      {parsedTypes.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {parsedTypes.map((t: string) => (
                            <span key={t} className="px-1.5 py-0.5 bg-zinc-800 text-gray-400 rounded text-[8px] font-bold">{t}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button onClick={() => toggleUsageDetails(code.id)} className="p-1.5 text-gray-500 hover:text-white bg-zinc-800 rounded-lg transition-colors" title="Usage details">
                        {isExpanded ? <ChevronUp size={14} /> : <Eye size={14} />}
                      </button>
                      {canModify && (
                        <button onClick={() => startEdit(code)} className="p-1.5 text-gray-500 hover:text-blue-400 bg-zinc-800 rounded-lg transition-colors" title="Edit">
                          <Edit3 size={14} />
                        </button>
                      )}
                      {canModify && code.active !== false && (
                        <button onClick={() => handleDelete(code.id, code.code)} className="p-1.5 text-gray-500 hover:text-red-400 bg-zinc-800 rounded-lg transition-colors" title="Deactivate">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Usage Details Expansion */}
                  {isExpanded && (
                    <div className="border-t border-zinc-800 bg-zinc-950 p-4">
                      <h4 className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-2 flex items-center gap-1">
                        <Users size={12} /> Users who used this code
                      </h4>
                      {loadingUsage ? (
                        <p className="text-xs text-gray-500 animate-pulse">Loading...</p>
                      ) : (usageData[code.id] || []).length === 0 ? (
                        <p className="text-xs text-gray-600">No usage recorded yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {(usageData[code.id] || []).map((order: any, i: number) => (
                            <div key={i} className="flex items-center justify-between text-xs bg-zinc-900 rounded-lg p-2.5 border border-zinc-800">
                              <div className="min-w-0">
                                <span className="text-white font-medium">{order.buyer_name || 'N/A'}</span>
                                <span className="text-gray-500 ml-2 truncate">{order.buyer_email}</span>
                              </div>
                              <div className="text-right shrink-0 flex items-center gap-2">
                                <span className="text-gray-600 text-[10px]">{order.created_at ? new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}</span>
                                <span className="text-ted-red font-bold text-[10px]">-{Number(order.discount_amount || 0).toFixed(2)}</span>
                                <span className="text-gray-400">{Number(order.net_amount).toFixed(2)} JOD</span>
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${order.payment_status === 'PAID' ? 'text-green-400 bg-green-500/10' : order.payment_status === 'WAIVED' ? 'text-purple-400 bg-purple-500/10' : 'text-red-400 bg-red-500/10'}`}>
                                  {order.payment_status}
                                </span>
                              </div>
                            </div>
                          ))}
                          <div className="text-right text-xs text-gray-500 mt-1">
                            Total discount given: <span className="text-ted-red font-bold">{totalDiscount.toFixed(2)} JOD</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
