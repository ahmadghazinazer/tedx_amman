import ProgrammeEditor from '../../components/admin/ProgrammeEditor';
import {useSiteSettings,is2027Edition} from '../../context/SiteSettingsContext';
import { adminFetch } from '../../utils/admin-fetch';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import { Reorder } from 'framer-motion';
import { CalendarClock, Plus, GripVertical, Trash2, Edit3, Save, X, Info } from 'lucide-react';

interface ScheduleItem {
  id: string;
  title: string;
  duration: string;
  time_range: string;
  description: string;
  highlight: boolean;
  icon: string;
  included: any;
  order_index: number;
}

export default function ScheduleBuilder(){
  const {settings}=useSiteSettings();
  return is2027Edition(settings)?<ProgrammeEditor/>:<ArchiveScheduleBuilder/>;
}

function ArchiveScheduleBuilder() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();

  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditingId, setIsEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ScheduleItem>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isOrdering, setIsOrdering] = useState(false);
  const [orderChanged, setOrderChanged] = useState(false);
  const [error, setError] = useState('');
  const savedSchedule = useRef<ScheduleItem[]>([]);

  const fetchSchedule = useCallback(async () => {
    setError('');
    try {
      const response = await adminFetch('/.netlify/functions/admin-schedule', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || 'Failed to load schedule');
      savedSchedule.current = data;
      setSchedule(data);
      setOrderChanged(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load schedule');
    } finally { setLoading(false); }
  }, [token]);

  useEffect(() => { void fetchSchedule(); }, [fetchSchedule]);

  // Dragging updates local state only. Persist once, after the administrator
  // confirms the final order, so overlapping drag requests cannot overwrite it.
  const handleReorder = (newOrder: ScheduleItem[]) => {
    setSchedule(newOrder);
    setOrderChanged(true);
  };

  const saveOrder = async () => {
    setIsOrdering(true);
    try {
      const response = await adminFetch('/.netlify/functions/admin-schedule/bulk-reorder', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule.map((item, index) => ({ id: item.id, order_index: index })))
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to save new order');
      showToast('Schedule order saved', 'success');
      await fetchSchedule();
    } catch (err) {
      setSchedule(savedSchedule.current);
      setOrderChanged(false);
      showToast(err instanceof Error ? err.message : 'Failed to save new order', 'error');
    } finally { setIsOrdering(false); }
  };

  const cancelEdit = () => {
    if (isEditingId?.startsWith('new-')) setSchedule(items => items.filter(item => item.id !== isEditingId));
    setIsEditingId(null);
  };

  const handleAddNew = () => {
    const newItem: ScheduleItem = {
      id: 'new-' + Date.now(),
      title: 'New Session',
      duration: '30m',
      time_range: '12:00 PM-12:30 PM',
      description: '',
      highlight: false,
      icon: 'FiClock',
      included: [],
      order_index: schedule.length
    };
    setSchedule([...schedule, newItem]);
    setIsEditingId(newItem.id);
    setEditForm(newItem);
  };

  const saveItem = async () => {
    if (!editForm.title?.trim() || !editForm.duration?.trim() || !editForm.time_range?.trim()) { showToast('Title, time range and duration are required', 'warning'); return; }
    setIsSaving(true);
    try {
      const isNew = isEditingId?.startsWith('new-');
      const method = isNew ? 'POST' : 'PUT';
      const payload = { ...editForm };
      if (isNew) delete payload.id;

      const response = await adminFetch('/.netlify/functions/admin-schedule', {
        method,
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to save');
      showToast('Session saved successfully', 'success');
      setIsEditingId(null);
      fetchSchedule();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error saving session', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const deleteItem = async (id: string) => {
    if (id.startsWith('new-')) {
      setSchedule(schedule.filter(s => s.id !== id));
      return;
    }
    if (!window.confirm('Delete this session?')) return;

    try {
      const response = await adminFetch('/.netlify/functions/admin-schedule', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (!response.ok) throw new Error('Failed to delete session');
      {
        showToast('Deleted', 'success');
        fetchSchedule();
      }
    } catch (e) {
      showToast('Failed to delete', 'error');
    }
  };

  if (loading) return <div className="p-8 text-center text-white">Loading schedule...</div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <CalendarClock className="text-ted-red" /> Interactive Schedule Builder
          </h1>
          <p className="text-gray-400 text-sm mt-1">Drag to reorder, then select Save order. Saved sessions appear on the public site.</p>
        </div>
        <button onClick={handleAddNew} disabled={!!isEditingId || isOrdering || orderChanged || !!error} className="flex items-center gap-2 px-4 py-2 bg-ted-red text-white font-bold rounded-lg hover:bg-red-700 transition-colors">
          <Plus size={16} /> Add Session
        </button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-900 bg-red-950/20 p-4 text-red-300">{error} <button onClick={fetchSchedule} className="ml-3 underline">Retry</button></div>}
      {orderChanged && <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-800 p-3 text-sm text-amber-200"><span>Order has unsaved changes.</span><button disabled={isOrdering || !!isEditingId} onClick={saveOrder} className="rounded-lg bg-ted-red px-4 py-2 text-white disabled:opacity-50">{isOrdering ? 'Saving...' : 'Save order'}</button><button disabled={isOrdering} onClick={() => { setSchedule(savedSchedule.current); setOrderChanged(false); }} className="underline">Discard order changes</button></div>}

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <Reorder.Group axis="y" values={schedule} onReorder={handleReorder} className="space-y-3">
          {schedule.map((item) => (
            <Reorder.Item
              key={item.id}
              value={item}
              drag={!isEditingId && !isSaving && !isOrdering}
              className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 flex gap-4 cursor-grab active:cursor-grabbing hover:border-zinc-700 transition-colors relative"
            >
              <div className="flex items-center text-gray-500">
                <GripVertical size={20} />
              </div>

              {isEditingId === item.id ? (
                <div className="flex-1 grid grid-cols-2 gap-4">
                  <div className="col-span-2 sm:col-span-1">
                    <label className="text-xs text-gray-500 uppercase">Title</label>
                    <input aria-label="Session title" type="text" value={editForm.title || ''} onChange={e => setEditForm({...editForm, title: e.target.value})} className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-white text-sm" />
                  </div>
                  <div className="col-span-2 sm:col-span-1 grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-gray-500 uppercase">Time Range</label>
                      <input aria-label="Session time range" type="text" value={editForm.time_range || ''} onChange={e => setEditForm({...editForm, time_range: e.target.value})} placeholder="01:00 PM-02:00 PM" className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-white text-sm" />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 uppercase">Duration</label>
                      <input aria-label="Session duration" type="text" value={editForm.duration || ''} onChange={e => setEditForm({...editForm, duration: e.target.value})} placeholder="1h 00m" className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-white text-sm" />
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs text-gray-500 uppercase">Description</label>
                    <textarea aria-label="Session description" value={editForm.description || ''} onChange={e => setEditForm({...editForm, description: e.target.value})} className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-white text-sm h-20" />
                  </div>
                  <div className="col-span-2 flex items-center justify-between mt-2">
                    <label className="flex items-center gap-2 text-sm text-gray-300">
                      <input type="checkbox" checked={editForm.highlight || false} onChange={e => setEditForm({...editForm, highlight: e.target.checked})} className="rounded bg-zinc-800 border-zinc-700 text-ted-red focus:ring-ted-red" />
                      Highlight (Red Text)
                    </label>
                    <div className="flex gap-2">
                      <button onClick={cancelEdit} disabled={isSaving} className="px-3 py-1.5 text-gray-400 hover:text-white flex items-center gap-1 text-sm"><X size={14}/> Cancel</button>
                      <button onClick={saveItem} disabled={isSaving} className="px-3 py-1.5 bg-green-600 text-white rounded font-bold hover:bg-green-500 flex items-center gap-1 text-sm"><Save size={14}/> Save</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col sm:flex-row gap-4">
                  <div className="w-32 shrink-0">
                    <span className={`text-xs font-mono font-bold ${item.highlight ? 'text-ted-red' : 'text-gray-400'}`}>{item.time_range}</span>
                    <p className="text-[10px] text-gray-600 mt-1">{item.duration}</p>
                  </div>
                  <div className="flex-1">
                    <h3 className={`font-bold ${item.highlight ? 'text-white text-lg' : 'text-gray-200 text-base'}`}>{item.title}</h3>
                    {item.description && <p className="text-sm text-gray-400 mt-1 line-clamp-2">{item.description}</p>}
                  </div>
                  <div className="flex items-start gap-2">
                    <button disabled={orderChanged || isOrdering} aria-label={`Edit ${item.title}`} onClick={() => {setIsEditingId(item.id); setEditForm(item);}} className="p-2 text-gray-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"><Edit3 size={16}/></button>
                    <button disabled={orderChanged || isOrdering || isSaving} aria-label={`Delete ${item.title}`} onClick={() => deleteItem(item.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"><Trash2 size={16}/></button>
                  </div>
                </div>
              )}
            </Reorder.Item>
          ))}

          {schedule.length === 0 && (
            <div className="text-center py-12 text-gray-500 flex flex-col items-center">
              <Info size={32} className="mb-2 opacity-50" />
              <p>No schedule items found.</p>
              <p className="text-sm">Click "Add Session" to start building your event timeline.</p>
            </div>
          )}
        </Reorder.Group>
      </div>
    </div>
  );
}
