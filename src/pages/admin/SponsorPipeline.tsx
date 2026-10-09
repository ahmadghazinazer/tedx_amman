import { adminFetch } from '../../utils/admin-fetch';
import React, { useState, useEffect, useRef } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  Kanban, Plus, Briefcase, Mail, MessageSquare, AlertCircle,
  Building2, TrendingUp, DollarSign, GripVertical, CheckCircle2, XCircle, Trash2, RefreshCw
} from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

interface SponsorDeal {
  id: string;
  version: number;
  company_name: string;
  industry: string;
  contact_name: string;
  contact_email: string;
  stage: 'lead' | 'pitched' | 'negotiating' | 'closed_won' | 'closed_lost';
  expected_value: number;
  confidence_percentage: number;
  notes: string;
  assigned_admin?: { id: string; username: string };
  created_at: string;
}

const STAGES = [
  { id: 'lead', title: 'Leads', color: 'bg-zinc-800 border-zinc-700' },
  { id: 'pitched', title: 'Pitched', color: 'bg-zinc-900/40 border-zinc-700' },
  { id: 'negotiating', title: 'Negotiating', color: 'bg-red-950/15 border-red-900/30' },
  { id: 'closed_won', title: 'Closed Won', color: 'bg-emerald-900/20 border-emerald-900/50' },
  { id: 'closed_lost', title: 'Closed Lost', color: 'bg-red-900/20 border-red-900/50' }
];

export default function SponsorPipeline() {
  const { token, user } = useAdminAuth();
  const [deals, setDeals] = useState<SponsorDeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Partial<SponsorDeal>>({});
  const [saving, setSaving] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const editorDialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(!isModalOpen)return;const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;const dialog=editorDialog.current;dialog?.showModal();return()=>{dialog?.close();opener?.focus();};},[isModalOpen]);
  const operationPending = useRef(false);
  const createKey = useRef(crypto.randomUUID());

  const fetchDeals = async () => {
    try {
      const response = await adminFetch('/.netlify/functions/sponsor-pipeline', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch pipeline');
      const data = await response.json();
      setDeals(data);
      setError('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeals();
  }, [token]);

  const handleDragEnd = async (result: any) => {
    if (operationPending.current || isModalOpen) return;
    if (!result.destination) return;
    const { source, destination, draggableId } = result;
    if (source.droppableId === destination.droppableId) return;

    const newStage = destination.droppableId as SponsorDeal['stage'];
    const dealToUpdate = deals.find(d => d.id === draggableId);
    if (!dealToUpdate) return;
    operationPending.current = true; setMovingId(draggableId); setError('');

    // Optimistic update
    setDeals(prev => prev.map(d => d.id === draggableId ? { ...d, stage: newStage } : d));

    try {
      const response = await adminFetch('/.netlify/functions/sponsor-pipeline', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: draggableId, version:dealToUpdate.version, stage: newStage })
      });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error || 'Failed to update stage');
      setDeals(current=>current.map(d=>d.id===draggableId?{...d,...saved}:d));
    } catch (err: any) {
      setDeals(prev => prev.map(deal => deal.id === draggableId ? dealToUpdate : deal));
      setError('Stage change could not be confirmed. Refresh the pipeline to check its saved state.');
    } finally { operationPending.current = false; setMovingId(null); }
  };

  const handleSaveDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (operationPending.current) return;
    operationPending.current = true; setError('');
    setSaving(true);
    try {
      const isNew = !editingDeal.id;
      const response = await adminFetch('/.netlify/functions/sponsor-pipeline', {
        method: isNew ? 'POST' : 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({...editingDeal, version:editingDeal.version ?? 0, requestKey:createKey.current})
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Failed to save deal');
      await fetchDeals();
      setIsModalOpen(false);
      setEditingDeal({});
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
      operationPending.current = false;
    }
  };

  const deleteDeal = async () => {
    if (!editingDeal.id || operationPending.current || !window.confirm(`Permanently delete the sponsorship deal for ${editingDeal.company_name}? This cannot be undone.`)) return;
    operationPending.current = true; setSaving(true); setError('');
    try {
      const response = await adminFetch(`/.netlify/functions/sponsor-pipeline?id=${encodeURIComponent(editingDeal.id)}`, {method:'DELETE',headers:{Authorization:`Bearer ${token}`}});
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to delete this deal');
      setDeals(current => current.filter(deal => deal.id !== editingDeal.id));
      setIsModalOpen(false); setEditingDeal({});
    } catch (error) { setError(error instanceof Error ? error.message : 'Unable to delete this deal'); }
    finally { operationPending.current = false; setSaving(false); }
  };

  const totalValue = deals
    .filter(d => d.stage !== 'closed_lost')
    .reduce((sum, d) => sum + Number(d.expected_value || 0), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin text-ted-red">
          <TrendingUp size={32} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 lg:p-6 border-b border-zinc-800/80 shrink-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Briefcase className="text-ted-red" />
            Sponsor Pipeline
          </h1>
          <p className="text-gray-400 text-sm mt-1">Manage sponsorship opportunities and track revenue.</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-right">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Total Pipeline Value</p>
            <p className="text-lg font-black text-white">{totalValue.toLocaleString()} JOD</p>
          </div>
          <button disabled={saving || !!movingId} onClick={fetchDeals} className="rounded-lg bg-zinc-800 p-2 text-gray-300 disabled:opacity-50" aria-label="Refresh sponsor pipeline"><RefreshCw size={18} /></button>
          <button disabled={saving || !!movingId}
            onClick={() => { createKey.current=crypto.randomUUID(); setEditingDeal({ stage: 'lead',version:0 }); setIsModalOpen(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-ted-red hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
          >
            <Plus size={16} /> New Deal
          </button>
        </div>
      </div>

      {error && (
        <div className="m-4 p-4 bg-red-900/20 border border-red-500/50 rounded-lg text-red-400 flex items-center gap-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto p-4 lg:p-6 pb-12">
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="flex gap-6 h-full min-w-max items-start">
            {STAGES.map(stage => {
              const stageDeals = deals.filter(d => d.stage === stage.id);
              const stageValue = stageDeals.reduce((sum, d) => sum + Number(d.expected_value || 0), 0);
              return (
                <div key={stage.id} className={`w-80 flex flex-col rounded-xl border ${stage.color} max-h-full overflow-hidden`}>
                  <div className="p-3 border-b border-zinc-700/50 flex items-center justify-between bg-zinc-950/50">
                    <h3 className="font-bold text-gray-200">{stage.title}</h3>
                    <div className="flex flex-col items-end">
                      <span className="text-[10px] bg-zinc-800 px-2 py-0.5 rounded-full text-gray-400 font-bold">{stageDeals.length} deals</span>
                      {stageValue > 0 && <span className="text-[10px] text-gray-500 mt-1 font-mono">{stageValue.toLocaleString()} JOD</span>}
                    </div>
                  </div>

                  <Droppable droppableId={stage.id}>
                    {(provided, snapshot) => (
                      <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className={`flex-1 overflow-y-auto p-3 space-y-3 min-h-[150px] transition-colors ${snapshot.isDraggingOver ? 'bg-zinc-800/30' : ''}`}
                      >
                        {stageDeals.map((deal, index) => (
                          <Draggable key={deal.id} draggableId={deal.id} index={index} isDragDisabled={!!movingId || saving}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                className={`group bg-zinc-900 border border-zinc-700 rounded-lg p-3 hover:border-zinc-500 transition-colors cursor-pointer ${snapshot.isDragging ? 'shadow-2xl shadow-black ring-1 ring-ted-red rotate-2' : 'shadow-md'}`}
                                onClick={() => { if (!operationPending.current) { setEditingDeal(deal); setIsModalOpen(true); } }}
                              >
                                <div className="flex items-start gap-2">
                                  <div {...provided.dragHandleProps} className="mt-1 text-gray-600 hover:text-gray-400 cursor-grab active:cursor-grabbing">
                                    <GripVertical size={14} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-gray-200 truncate"><button disabled={!!movingId || saving} onClick={event => { event.stopPropagation(); setEditingDeal(deal); setIsModalOpen(true); }} aria-label={`Edit ${deal.company_name} deal`}>{deal.company_name}</button></h4>
                                    <p className="text-xs text-gray-500 truncate">{deal.industry}</p>

                                    <div className="mt-3 flex items-center justify-between text-xs">
                                      <div className="flex items-center gap-1 text-gray-400">
                                        <Building2 size={12} />
                                        <span className="truncate max-w-[100px]">{deal.contact_name || 'No contact'}</span>
                                      </div>
                                      {Number(deal.expected_value) > 0 && (
                                        <span className="font-mono text-ted-red font-bold">{Number(deal.expected_value).toLocaleString()} JOD</span>
                                      )}
                                    </div>

                                    {(deal.confidence_percentage !== null && deal.confidence_percentage !== undefined) && (
                                      <div className="mt-2 w-full bg-zinc-800 rounded-full h-1">
                                        <div
                                          className={`h-1 rounded-full ${deal.confidence_percentage >= 80 ? 'bg-emerald-500' : deal.confidence_percentage >= 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                          style={{ width: `${deal.confidence_percentage}%` }}
                                        />
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              );
            })}
          </div>
        </DragDropContext>
      </div>

      {/* Edit/Create Modal */}
      {isModalOpen && (
        <dialog ref={editorDialog} aria-label="Sponsor deal editor" onCancel={event=>{event.preventDefault();if(!saving)setIsModalOpen(false);}} className="fixed inset-0 m-0 w-full h-full max-w-none max-h-none bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="p-4 lg:p-6 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/50">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                {editingDeal.id ? 'Edit Deal' : 'New Sponsorship Deal'}
              </h2>
              <button disabled={saving} aria-label="Close deal editor" onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white p-2 rounded-lg hover:bg-zinc-800 transition-colors">
                <XCircle size={20} />
              </button>
            </div>

            <div className="p-4 lg:p-6 overflow-y-auto">
              <form id="deal-form" onSubmit={handleSaveDeal} className="space-y-4">
                {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-sm text-red-300">{error}</p>}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label htmlFor="deal-company_name" className="text-xs font-bold text-gray-400 uppercase">Company Name *</label>
                    <input id="deal-company_name" required type="text" value={editingDeal.company_name || ''} onChange={e => setEditingDeal({...editingDeal, company_name: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-ted-red" />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="deal-industry" className="text-xs font-bold text-gray-400 uppercase">Industry *</label>
                    <input id="deal-industry" required type="text" value={editingDeal.industry || ''} onChange={e => setEditingDeal({...editingDeal, industry: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-ted-red" />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="deal-contact_name" className="text-xs font-bold text-gray-400 uppercase">Contact Name</label>
                    <input id="deal-contact_name" type="text" value={editingDeal.contact_name || ''} onChange={e => setEditingDeal({...editingDeal, contact_name: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-ted-red" />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="deal-contact_email" className="text-xs font-bold text-gray-400 uppercase">Contact Email</label>
                    <input id="deal-contact_email" type="email" value={editingDeal.contact_email || ''} onChange={e => setEditingDeal({...editingDeal, contact_email: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-ted-red" />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="deal-expected_value" className="text-xs font-bold text-gray-400 uppercase">Expected Value (JOD)</label>
                    <input id="deal-expected_value" type="number" min="0" max="99999999.99" step="0.01" value={editingDeal.expected_value || ''} onChange={e => setEditingDeal({...editingDeal, expected_value: Number(e.target.value)})} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-ted-red" />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="deal-confidence_percentage" className="text-xs font-bold text-gray-400 uppercase">Confidence (%)</label>
                    <input id="deal-confidence_percentage" type="number" min="0" max="100" value={editingDeal.confidence_percentage || 0} onChange={e => setEditingDeal({...editingDeal, confidence_percentage: Number(e.target.value)})} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-ted-red" />
                  </div>
                  <div className="space-y-1 md:col-span-2">
                    <label htmlFor="deal-stage" className="text-xs font-bold text-gray-400 uppercase">Stage</label>
                    <select id="deal-stage" value={editingDeal.stage || 'lead'} onChange={e => setEditingDeal({...editingDeal, stage: e.target.value as any})} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-ted-red">
                      {STAGES.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1 md:col-span-2">
                    <label htmlFor="deal-notes" className="text-xs font-bold text-gray-400 uppercase">Notes</label>
                    <textarea id="deal-notes" rows={4} value={editingDeal.notes || ''} onChange={e => setEditingDeal({...editingDeal, notes: e.target.value})} className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-ted-red resize-none" placeholder="Recent meeting updates, next steps..." />
                  </div>
                </div>
              </form>
            </div>

            <div className="p-4 lg:p-6 border-t border-zinc-800 bg-zinc-900/50 flex items-center justify-end gap-3">
              <button disabled={saving} type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-300 hover:text-white font-medium">Cancel</button>
              {editingDeal.id && <button disabled={saving} onClick={deleteDeal} className="mr-auto inline-flex items-center gap-2 px-3 py-2 text-red-400 disabled:opacity-50"><Trash2 size={16} /> Delete Deal</button>}
              <button type="submit" form="deal-form" disabled={saving} className="px-6 py-2 bg-ted-red hover:bg-red-700 text-white rounded-lg font-bold disabled:opacity-50 flex items-center gap-2">
                {saving ? <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" /> : <CheckCircle2 size={16} />}
                {saving ? 'Saving...' : 'Save Deal'}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
