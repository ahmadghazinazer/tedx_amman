import { adminFetch } from '../../utils/admin-fetch';
import React, { useState, useEffect } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import { Webhook, Plus, Trash2, Edit3, Save, X, Activity, Key, Send, CheckCircle2, AlertCircle } from 'lucide-react';

interface WebhookItem {
  id: string;
  name: string;
  url: string;
  events: string[];
  is_active: boolean;
  secret_key: string;
  last_triggered_at: string | null;
  created_at: string;
}

const AVAILABLE_EVENTS = [
  'ticket.purchased', 'ticket.scanned', 'ticket.cancelled',
  'sponsor.pipeline_updated', 'contact.message_received',
  'invite.accepted', 'newsletter.subscribed'
];

export default function Webhooks() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();

  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<WebhookItem>>({ name: '', url: '', events: [], is_active: true });
  const [isSaving, setIsSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const fetchWebhooks = async () => {
    try {
      const response = await adminFetch('/.netlify/functions/admin-webhooks', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to load webhooks');
      {
        setWebhooks(await response.json()); setError('');
      }
    } catch (e) {
      setError('Unable to load webhooks. Displayed data may be out of date.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWebhooks();
  }, [token]);

  const toggleEvent = (evt: string) => {
    const current = form.events || [];
    if (current.includes(evt)) setForm({ ...form, events: current.filter(e => e !== evt) });
    else setForm({ ...form, events: [...current, evt] });
  };

  const saveWebhook = async () => {
    if (!form.name || !form.url) {
      showToast('Name and URL are required', 'warning');
      return;
    }
    if (!form.events?.length) { showToast('Select at least one event', 'warning'); return; }
    if (!form.url.startsWith('https://')) {
      showToast('URL must use HTTPS', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const method = editingId ? 'PUT' : 'POST';
      const payload = { ...form, id: editingId };

      const response = await adminFetch('/.netlify/functions/admin-webhooks', {
        method,
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Failed to save');
      showToast('Webhook saved', 'success');
      setEditingId(null);
      setIsCreating(false);
      fetchWebhooks();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error saving webhook', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const deleteWebhook = async (id: string) => {
    if (deletingId || !window.confirm('Permanently delete this webhook? Integrations relying on it will break.')) return;
    setDeletingId(id);
    try {
      const response = await adminFetch('/.netlify/functions/admin-webhooks', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (!response.ok) throw new Error('Failed to delete webhook');
      {
        showToast('Webhook deleted', 'success');
        fetchWebhooks();
      }
    } catch (e) {
      showToast('Failed to delete', 'error');
    } finally { setDeletingId(null); }
  };

  const testWebhook = async (id: string) => {
    setTestingId(id);
    try {
      const response = await adminFetch('/.netlify/functions/admin-webhooks', {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        showToast(`Test successful! Received ${data.status} ${data.statusText}`, 'success');
        fetchWebhooks();
      } else {
        showToast(`Test failed: ${data.error}`, 'error');
      }
    } catch (e: any) {
      showToast('Test request failed', 'error');
    } finally {
      setTestingId(null);
    }
  };

  if (user?.role !== 'Super Admin') {
    return <div className="p-8 text-center text-red-500">Super Admin access required.</div>;
  }

  if (loading) return <div className="p-8 text-center text-white">Loading webhooks...</div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-3"><span className="text-sm text-gray-400">Integration controls</span><button disabled={isSaving || !!deletingId} onClick={fetchWebhooks} className="px-3 py-2 rounded-lg bg-zinc-800 text-sm">Refresh webhooks</button></div>
      {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-sm text-red-300">{error} Use Refresh webhooks to retry.</p>}
      <p className="rounded-lg border border-blue-900/50 bg-blue-950/20 p-3 text-xs text-blue-200">Test signatures use HMAC-SHA256 over the exact JSON body. Verify X-TEDx-Signature with your signing key; the key itself is never sent.</p>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Webhook className="text-ted-red" /> Developer Webhooks
          </h1>
          <p className="text-gray-400 text-sm mt-1">Configure integration endpoints and send test pings. Automatic event delivery is not yet connected.</p>
        </div>
        <button
          onClick={() => { setIsCreating(true); setForm({ name: '', url: '', events: [], is_active: true }); setEditingId(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-500 transition-colors"
        >
          <Plus size={16} /> New Webhook
        </button>
      </div>

      {(isCreating || editingId) && (
        <div className="bg-zinc-900 border border-blue-500/30 rounded-xl p-6 shadow-2xl relative">
          <button onClick={() => { setIsCreating(false); setEditingId(null); }} className="absolute top-4 right-4 text-gray-400 hover:text-white"><X size={20}/></button>
          <h2 className="text-lg font-bold text-white mb-4">{editingId ? 'Edit Webhook' : 'Create Webhook'}</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="text-xs text-gray-500 uppercase font-bold block mb-1">Webhook Name</label>
              <input type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. Zapier Ticket Sync" className="w-full bg-zinc-950 border border-zinc-800 rounded p-2 text-white focus:border-blue-500 outline-none" />
            </div>
            <div>
              <label className="text-xs text-gray-500 uppercase font-bold block mb-1">Endpoint URL</label>
              <input type="url" value={form.url} onChange={e => setForm({...form, url: e.target.value})} placeholder="https://hooks.zapier.com/..." className="w-full bg-zinc-950 border border-zinc-800 rounded p-2 text-white font-mono text-sm focus:border-blue-500 outline-none" />
            </div>
          </div>

          <div className="mb-6">
            <label className="text-xs text-gray-500 uppercase font-bold block mb-2">Events to subscribe to</label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_EVENTS.map(evt => (
                <button
                  key={evt}
                  onClick={() => toggleEvent(evt)}
                  className={`px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-colors border ${form.events?.includes(evt) ? 'bg-blue-600 border-blue-500 text-white' : 'bg-zinc-950 border-zinc-800 text-gray-400 hover:border-gray-500'}`}
                >
                  {evt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
              <input type="checkbox" checked={form.is_active} onChange={e => setForm({...form, is_active: e.target.checked})} className="rounded bg-zinc-950 border-zinc-700 text-blue-500 focus:ring-blue-500" />
              Webhook is Active
            </label>

            <button onClick={saveWebhook} disabled={isSaving} className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50">
              <Save size={16} /> {isSaving ? 'Saving...' : 'Save Webhook'}
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {webhooks.map(wh => (
          <div key={wh.id} className={`bg-zinc-900 border ${wh.is_active ? 'border-zinc-800' : 'border-zinc-800/50 opacity-60'} rounded-xl p-5 flex flex-col md:flex-row gap-4 transition-all hover:border-zinc-700`}>

            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-2 h-2 rounded-full ${wh.is_active ? 'bg-green-500' : 'bg-gray-600'}`} />
                <h3 className="font-bold text-white text-lg">{wh.name}</h3>
                <span className="text-[10px] bg-zinc-800 text-gray-400 px-2 py-0.5 rounded-full font-mono">{wh.events?.length || 0} Events</span>
              </div>
              <p className="text-xs font-mono text-gray-500 mb-4 bg-zinc-950 p-2 rounded truncate">{wh.url}</p>

              <div className="flex flex-wrap gap-1.5">
                {wh.events?.map(evt => (
                  <span key={evt} className="text-[9px] bg-blue-900/30 text-blue-400 border border-blue-900/50 px-1.5 py-0.5 rounded uppercase font-bold">{evt}</span>
                ))}
              </div>
            </div>

            <div className="md:w-64 shrink-0 flex flex-col justify-between border-t md:border-t-0 md:border-l border-zinc-800 pt-4 md:pt-0 md:pl-4">
              <div>
                <p className="text-[10px] text-gray-500 uppercase font-bold mb-1 flex items-center gap-1"><Key size={10} /> Secret Key</p>
                <button type="button" aria-label={`Copy signing key for ${wh.name}`} className="bg-zinc-950 px-2 py-1 rounded border border-zinc-800 flex items-center justify-between group cursor-pointer" onClick={async () => { try { await navigator.clipboard.writeText(wh.secret_key); showToast('Secret key copied', 'success'); } catch { showToast('Clipboard access was denied. Copy the signing key manually.', 'error'); } }}>
                  <code className="text-xs text-gray-400 font-mono blur-[3px] group-hover:blur-none transition-all">{wh.secret_key.substring(0, 16)}...</code>
                </button>

                <p className="text-[10px] text-gray-500 mt-3 mb-1">Last Triggered</p>
                <p className="text-xs text-gray-300 flex items-center gap-1">
                  {wh.last_triggered_at ? (
                    <><CheckCircle2 size={12} className="text-green-500"/> {new Date(wh.last_triggered_at).toLocaleString()}</>
                  ) : (
                    <><AlertCircle size={12} className="text-yellow-500"/> Never triggered</>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 mt-4 justify-end">
                <button onClick={() => testWebhook(wh.id)} disabled={testingId === wh.id} className="p-2 text-blue-400 hover:bg-blue-400/10 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold" title="Send Test Ping">
                  <Send size={14} className={testingId === wh.id ? 'animate-pulse' : ''} /> Test
                </button>
                <button onClick={() => { setEditingId(wh.id); setForm(wh); setIsCreating(false); }} disabled={!!deletingId || isSaving} aria-label={`Edit webhook ${wh.name}`} className="p-2 text-gray-400 hover:bg-zinc-800 hover:text-white rounded-lg transition-colors">
                  <Edit3 size={16} />
                </button>
                <button onClick={() => deleteWebhook(wh.id)} disabled={!!deletingId || isSaving} aria-label={`Delete webhook ${wh.name}`} className="p-2 text-gray-400 hover:bg-red-500/10 hover:text-red-500 rounded-lg transition-colors">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

          </div>
        ))}

        {webhooks.length === 0 && !isCreating && (
          <div className="text-center py-12 text-gray-500 border border-dashed border-zinc-800 rounded-xl bg-zinc-900/30">
            <Activity size={32} className="mx-auto mb-3 opacity-30" />
            <p>No webhooks configured.</p>
          </div>
        )}
      </div>
    </div>
  );
}
