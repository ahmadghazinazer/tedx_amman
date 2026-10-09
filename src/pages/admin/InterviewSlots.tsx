import { Link } from 'react-router-dom';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import {
  Calendar, Clock, Link2, Trash2, XCircle, Plus, Upload,
  CheckCircle, AlertCircle, RefreshCw, Users, CheckCheck,
  FileSpreadsheet, X, Loader2, Zap, Sparkles,
  Bell, Search, Download, Copy, Check,
  ExternalLink, UserX, RotateCcw, Phone, MessageSquare, CalendarX,
  ClipboardCheck, Ban, Edit3, Send, ChevronDown,
  BarChart2, CalendarDays, UserCheck, NotebookPen,
} from 'lucide-react';
import { fetchNetlifyFunction } from '../../utils/api';
import EmailDeliveryQueue from '../../components/admin/EmailDeliveryQueue';

interface Slot {
  id: string;
  datetime: string;
  duration_minutes: number;
  meet_link: string;
  label?: string | null;
  status: 'available' | 'booked' | 'cancelled';
  booked_by_name?: string | null;
  booked_by_email?: string | null;
  booked_at?: string | null;
  candidate_phone?: string | null;
  candidate_notes?: string | null;
  admin_notes?: string | null;
  cancellation_reason?: string | null;
  checked_in?: boolean;
  checked_in_at?: string | null;
  interview_outcome?: 'pending' | 'completed' | 'no_show' | null;
  created_at?: string;
}

interface BulkResult {
  name: string;
  email: string;
  status: 'sent' | 'queued' | 'failed';
  error?: string;
}

interface InterviewRound {
  id: string;
  name: string;
  status: 'active' | 'closed' | 'archived';
  starts_at?: string | null;
  ends_at?: string | null;
  created_at: string;
}

interface DecisionCandidate {
  id: string;
  interview_round_id: string;
  name: string;
  email: string;
  decision_status: 'pending' | 'approved' | 'refused';
  decision_notes?: string | null;
  decided_at?: string | null;
  notification_status: 'not_sent' | 'queued' | 'sent' | 'failed' | 'review' | 'skipped';
  meeting_status: 'not_scheduled' | 'upcoming' | 'completed' | 'cancelled';
  meeting?: Slot | null;
  created_at: string;
}

interface InviteeRecord {
  id: string;
  token_last4: string;
  invitee_name: string;
  invitee_email: string;
  status: string;
  invitee_status: 'booked' | 'pending' | 'expired' | 'revoked';
  expires_at: string | null;
  created_at: string;
  metadata: Record<string, unknown>;
}

type ReminderResult = {
  id: string; name: string; email: string;
  status: 'sent' | 'skipped' | 'failed'; reason?: string;
};

const STATUS_COLORS = {
  available: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  booked: 'text-ted-red bg-ted-red/10 border-ted-red/20',
  cancelled: 'text-gray-500 bg-gray-500/10 border-gray-500/20',
};

const formatLocal = (dt: string, durationMinutes = 10) => {
  const start = new Date(dt);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  const dateStr = start.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Amman',
  });
  const startTime = start.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Amman',
  });
  const endTime = end.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Amman',
  });
  return `${dateStr} · ${startTime} – ${endTime}`;
};

const getSlotDateTimeLabels = (dt: string, durationMinutes = 10) => {
  const start = new Date(dt);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  const dateStr = start.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Amman',
  });
  const startTime = start.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman',
  });
  const endTime = end.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman',
  });
  return { dateStr, timeStr: `${startTime} – ${endTime}` };
};

const getRelativeTimeTag = (datetime: string) => {
  const dt = new Date(datetime);
  const now = new Date();
  const diffMs = dt.getTime() - now.getTime();
  const isPast = diffMs < 0;
  const isToday = dt.toDateString() === now.toDateString();

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow = dt.toDateString() === tomorrow.toDateString();

  if (isPast) {
    return { text: isToday ? 'Earlier Today' : 'Past', color: 'bg-zinc-800 text-gray-400 border-zinc-700/60' };
  }
  if (isToday) {
    const diffHours = Math.round(diffMs / (3600 * 1000));
    return { text: diffHours <= 1 ? 'Starting Soon' : `Today (${diffHours}h)`, color: 'bg-emerald-500/15 text-emerald-400 border-emerald-400/20 animate-pulse' };
  }
  if (isTomorrow) {
    return { text: 'Tomorrow', color: 'bg-blue-500/15 text-blue-400 border-blue-400/20' };
  }
  const diffDays = Math.round(diffMs / (86400 * 1000));
  return { text: `In ${diffDays} days`, color: 'bg-zinc-800 text-gray-300 border-zinc-700/60' };
};

const exportToCsv = (filename: string, headers: string[], rows: (string | number | null | undefined)[][]) => {
  const escapeCell = (val: unknown) => {
    const str = val === null || val === undefined ? '' : String(val);
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows.map(r => r.map(escapeCell).join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
};

export default function InterviewSlots() {
  const { token } = useAdminAuth();
  const { showToast } = useToast();
  const toast = useMemo(() => ({
    success: (msg: string) => showToast(msg, 'success'),
    error: (msg: string) => showToast(msg, 'error'),
    info: (msg: string) => showToast(msg, 'info'),
  }), [showToast]);

  /* ── Tab state ── */
  const [activeTab, setActiveTab] = useState<'slots' | 'confirmed' | 'invitees' | 'decisions' | 'calendar'>('slots');

  /* ── State: slots ── */
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadErrors, setLoadErrors] = useState<Record<string,string>>({});
  const loadError = Object.values(loadErrors).filter(Boolean).join(' ');
  const setLoadError = useCallback((source: string, message: string) => setLoadErrors(current => ({...current,[source]:message})), []);
  const slotRequest = useRef(0);
  const candidateRequest = useRef(0);
  const inviteeRequest = useRef(0);
  useEffect(() => () => { slotRequest.current++; candidateRequest.current++; inviteeRequest.current++; }, []);
  const [slotsFilter, setSlotsFilter] = useState<'all' | 'available' | 'booked' | 'cancelled'>('all');
  const [slotsSearch, setSlotsSearch] = useState('');

  /* ── State: Confirmed Bookings view ── */
  const [confirmedFilter, setConfirmedFilter] = useState<'all' | 'upcoming' | 'today' | 'tomorrow' | 'past'>('all');
  const [confirmedSearch, setConfirmedSearch] = useState('');
  const [copiedMeetId, setCopiedMeetId] = useState<string | null>(null);

  /* ── State: create slot form ── */
  const [showCreate, setShowCreate] = useState(false);
  const [createMode, setCreateMode] = useState<'batch' | 'single'>('batch');

  // Single slot form
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newDuration, setNewDuration] = useState(10);
  const [newMeetLink, setNewMeetLink] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [creating, setCreating] = useState(false);

  // Batch window generator form (defaults to tomorrow 6:00 PM - 9:00 PM)
  const getTomorrowDateStr = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  };
  const [batchDate, setBatchDate] = useState(getTomorrowDateStr());
  const [batchStartTime, setBatchStartTime] = useState('19:00');
  const [batchEndTime, setBatchEndTime] = useState('21:30');
  const [batchDuration, setBatchDuration] = useState(10);
  const [batchBreak, setBatchBreak] = useState(0);
  const [batchLabel, setBatchLabel] = useState('');
  const [batchMeetLink, setBatchMeetLink] = useState('');
  const [batchGenerating, setBatchGenerating] = useState(false);

  /* ── Batch preview slots ── */
  const previewSlots = useMemo(() => {
    if (!batchDate || !batchStartTime || !batchEndTime || !Number.isFinite(batchDuration) || batchDuration <= 0 || !Number.isFinite(batchBreak) || batchBreak < 0) return [];
    const start = new Date(`${batchDate}T${batchStartTime}:00+03:00`);
    const end = new Date(`${batchDate}T${batchEndTime}:00+03:00`);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return [];
    const stepMs = (batchDuration + batchBreak) * 60 * 1000;
    const slotDurationMs = batchDuration * 60 * 1000;
    const result: Array<{ start: string; end: string }> = [];
    let current = start.getTime();
    while (current + slotDurationMs <= end.getTime() && result.length < 500) {
      const s = new Date(current);
      const e = new Date(current + slotDurationMs);
      result.push({
        start: s.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Amman' }),
        end: e.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Amman' }),
      });
      current += stepMs;
    }
    return result;
  }, [batchDate, batchStartTime, batchEndTime, batchDuration, batchBreak]);

  /* ── State: Cancel Dialog ── */
  const [cancelTarget, setCancelTarget] = useState<Slot | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelAllowReschedule, setCancelAllowReschedule] = useState(true);
  const [cancelReopenSlot, setCancelReopenSlot] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  /* ── State: Reschedule Dialog ── */
  const [rescheduleTarget, setRescheduleTarget] = useState<Slot | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleAllow, setRescheduleAllow] = useState(true);
  const [rescheduleReopen, setRescheduleReopen] = useState(true);
  const [rescheduling, setRescheduling] = useState(false);

  /* ── State: Delete Confirmation (Force delete booked slots) ── */
  const [deleteTarget, setDeleteTarget] = useState<Slot | null>(null);
  const [deleteAllowReschedule, setDeleteAllowReschedule] = useState(true);
  const [deleting, setDeleting] = useState(false);

  /* ── State: Cancel Date Meetings Dialog ── */
  const [showCancelDateModal, setShowCancelDateModal] = useState(false);
  const [cancelDateStr, setCancelDateStr] = useState('');
  const [cancelDateReason, setCancelDateReason] = useState(
    'Due to an unforeseen schedule adjustment, all interview meetings on this date are being rescheduled with top priority.'
  );
  const [cancelDateSendEmail, setCancelDateSendEmail] = useState(true);
  const [cancelDateAllowReschedule, setCancelDateAllowReschedule] = useState(true);
  const [cancelDateUnbooked, setCancelDateUnbooked] = useState(true);
  const [cancelDateDeleteSlots, setCancelDateDeleteSlots] = useState(false);
  const [cancelDateProcessing, setCancelDateProcessing] = useState(false);
  const [cancelDateResult, setCancelDateResult] = useState<{
    success: boolean;
    date: string;
    totalSlots: number;
    bookedCancelled: number;
    unbookedCancelled: number;
    emailsSent: number;
    emailsFailed: number;
    results: Array<{
      slotId: string;
      candidateName: string;
      candidateEmail: string;
      status: 'sent' | 'skipped' | 'failed';
      tokenCode?: string;
      error?: string;
    }>;
    message?: string;
  } | null>(null);

  /* ── State: Reopen slot loading ── */
  const [reopeningId, setReopeningId] = useState<string | null>(null);

  /* ── State: bulk invite ── */
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkExpiry, setBulkExpiry] = useState('');
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkResults, setBulkResults] = useState<{ total: number; sent: number; failed: number; queuedCount?: number; results: BulkResult[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* ── Recruitment rounds and final decisions ── */
  const [rounds, setRounds] = useState<InterviewRound[]>([]);
  const [selectedRoundId, setSelectedRoundId] = useState('');
  const [candidates, setCandidates] = useState<DecisionCandidate[]>([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [decisionFilter, setDecisionFilter] = useState<'all' | 'not_scheduled' | 'upcoming' | 'completed' | 'approved' | 'refused' | 'pending'>('all');
  const [decisionSearch, setDecisionSearch] = useState('');
  const [decisionDrafts, setDecisionDrafts] = useState<Record<string,{ status:'pending'|'approved'|'refused'; notes:string }>>({});
  const [decisionSavingId, setDecisionSavingId] = useState<string | null>(null);
  const [decisionFile, setDecisionFile] = useState<File | null>(null);
  const [decisionImporting, setDecisionImporting] = useState(false);
  const [newRoundName, setNewRoundName] = useState('');
  const [creatingRound, setCreatingRound] = useState(false);
  const decisionFileRef = useRef<HTMLInputElement>(null);

  const authHeaders = useMemo(() => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }), [token]);

  /* ── Invitees state ── */
  const [invitees, setInvitees] = useState<InviteeRecord[]>([]);
  const [inviteesLoading, setInviteesLoading] = useState(false);
  const [inviteesFilter, setInviteesFilter] = useState<'all' | 'pending' | 'booked' | 'expired' | 'revoked'>('all');
  const [inviteesSearch, setInviteesSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [reminderSending, setReminderSending] = useState(false);
  const [reminderResults, setReminderResults] = useState<{ sent: number; skipped: number; failed: number; results: ReminderResult[] } | null>(null);

  /* ── State: Edit Slot Dialog ── */
  const [editTarget, setEditTarget] = useState<Slot | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editDuration, setEditDuration] = useState(10);
  const [editMeetLink, setEditMeetLink] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  /* ── State: Admin Notes inline editing ── */
  const [editingNotesSlotId, setEditingNotesSlotId] = useState<string | null>(null);
  const [editingNotesValue, setEditingNotesValue] = useState('');
  const [notesSaving, setNotesSaving] = useState(false);

  /* ── State: Outcome marking ── */
  const [outcomeLoadingId, setOutcomeLoadingId] = useState<string | null>(null);

  /* ── State: Check-in toggle ── */
  const [checkinLoadingId, setCheckinLoadingId] = useState<string | null>(null);

  /* ── State: Resend confirmation ── */
  const [resendingId, setResendingId] = useState<string | null>(null);

  /* ── State: Revoke invitation ── */
  const [revokingId, setRevokingId] = useState<string | null>(null);

  /* ── State: Send All Pending Reminders ── */
  const [sendAllPending, setSendAllPending] = useState(false);
  const [sendAllResults, setSendAllResults] = useState<{ sent: number; failed: number; skipped: number; total: number } | null>(null);

  /* ── State: Round status change ── */
  const [roundStatusChanging, setRoundStatusChanging] = useState(false);

  const fetchCandidates = useCallback(async (preferredRoundId?: string) => {
    const request = ++candidateRequest.current;
    setCandidatesLoading(true);
    try {
      const target = preferredRoundId || selectedRoundId;
      const suffix = target ? `?roundId=${encodeURIComponent(target)}` : '';
      const res = await fetchNetlifyFunction(`interview-decisions${suffix}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load recruitment decisions');
      if (request !== candidateRequest.current) return;
      const loadedRounds = (data.rounds || []) as InterviewRound[];
      setRounds(loadedRounds);
      const nextRound = target || loadedRounds.find(r => r.status === 'active')?.id || loadedRounds[0]?.id || '';
      if (!selectedRoundId && nextRound) setSelectedRoundId(nextRound);
      setCandidates(target ? data.candidates || [] : []);
      setLoadError('candidates','');
    } catch (error) {
      if (request === candidateRequest.current) setLoadError('candidates',error instanceof Error ? error.message : 'Could not load recruitment decisions.');
    } finally { if (request === candidateRequest.current) setCandidatesLoading(false); }
  }, [selectedRoundId, token, setLoadError]);

  const fetchInvitees = useCallback(async () => {
    if (!selectedRoundId) return;
    const request = ++inviteeRequest.current;
    setInviteesLoading(true);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'list-invitations',roundId:selectedRoundId || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load invitees');
      if (request !== inviteeRequest.current) return;
      setInvitees(data.invitations || []);
      setLoadError('invitees','');
    } catch (err) {
      if (request === inviteeRequest.current) setLoadError('invitees',err instanceof Error ? err.message : 'Could not load invitees.');
    } finally {
      if (request === inviteeRequest.current) setInviteesLoading(false);
    }
  }, [authHeaders, selectedRoundId, setLoadError]);

  const handleSendReminder = async (ids: string[]) => {
    if (!ids.length) { toast.error('Select at least one invitee.'); return; }
    setReminderSending(true);
    setReminderResults(null);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'send-reminder', tokenIds: ids }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to send reminders');
      setReminderResults(data);
      toast.success(`Reminder sent to ${data.sent} invitee${data.sent !== 1 ? 's' : ''}.`);
      setSelectedIds(new Set());
      fetchInvitees();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send reminders.');
    } finally {
      setReminderSending(false);
    }
  };

  /* ── Handle Edit Slot ── */
  const openEditDialog = (slot: Slot) => {
    const dt = new Date(slot.datetime);
    const ammanOffset = 3 * 60;
    const localDate = new Date(dt.getTime() + ammanOffset * 60000);
    setEditDate(localDate.toISOString().slice(0, 10));
    setEditTime(localDate.toISOString().slice(11, 16));
    setEditDuration(slot.duration_minutes);
    setEditMeetLink(slot.meet_link || '');
    setEditLabel(slot.label || '');
    setEditTarget(slot);
  };

  const handleEditSlot = async () => {
    if (!editTarget) return;
    setEditSaving(true);
    try {
      const datetime = `${editDate}T${editTime}:00+03:00`;
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'update',
          slotId: editTarget.id,
          datetime,
          durationMinutes: editDuration,
          meetLink: editMeetLink.trim() || undefined,
          label: editLabel.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update slot');
      toast.success('Slot updated successfully.');
      setEditTarget(null);
      fetchSlots(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update slot.');
    } finally {
      setEditSaving(false);
    }
  };

  /* ── Handle Admin Notes Save ── */
  const handleSaveAdminNotes = async (slotId: string, notes: string) => {
    setNotesSaving(true);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'update-admin-notes', slotId, notes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save notes');
      setSlots(prev => prev.map(s => s.id === slotId ? { ...s, admin_notes: notes || null } : s));
      setEditingNotesSlotId(null);
      toast.success('Admin notes saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save notes.');
    } finally {
      setNotesSaving(false);
    }
  };

  /* ── Handle Mark Outcome ── */
  const handleMarkOutcome = async (slotId: string, outcome: 'completed' | 'no_show' | 'pending') => {
    setOutcomeLoadingId(slotId);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'mark-outcome', slotId, outcome }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to mark outcome');
      setSlots(prev => prev.map(s => s.id === slotId ? { ...s, interview_outcome: outcome } : s));
      toast.success(`Interview marked as ${outcome.replace('_', ' ')}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to mark outcome.');
    } finally {
      setOutcomeLoadingId(null);
    }
  };

  /* ── Handle Check-in Toggle ── */
  const handleCheckIn = async (slot: Slot) => {
    setCheckinLoadingId(slot.id);
    const newCheckedIn = !slot.checked_in;
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'check-in', slotId: slot.id, checkedIn: newCheckedIn }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update check-in');
      setSlots(prev => prev.map(s => s.id === slot.id ? { ...s, checked_in: newCheckedIn, checked_in_at: newCheckedIn ? new Date().toISOString() : null } : s));
      toast.success(newCheckedIn ? `${slot.booked_by_name || 'Candidate'} checked in.` : 'Check-in undone.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update check-in.');
    } finally {
      setCheckinLoadingId(null);
    }
  };

  /* ── Handle Resend Confirmation ── */
  const handleResendConfirmation = async (slotId: string) => {
    setResendingId(slotId);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'resend-confirmation', slotId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to resend confirmation');
      toast.success('Confirmation email resent to candidate.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to resend confirmation.');
    } finally {
      setResendingId(null);
    }
  };

  /* ── Handle Revoke Invitation ── */
  const handleRevokeInvitation = async (inv: InviteeRecord) => {
    if (!confirm(`Revoke invitation for ${inv.invitee_name || inv.invitee_email}?\nThey will no longer be able to book a slot.`)) return;
    setRevokingId(inv.id);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'revoke-invitation', tokenId: inv.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to revoke invitation');
      toast.success(`Invitation revoked for ${inv.invitee_email}.`);
      fetchInvitees();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to revoke invitation.');
    } finally {
      setRevokingId(null);
    }
  };

  /* ── Handle Send All Pending Reminders ── */
  const handleSendAllPendingReminders = async () => {
    const pendingCount = invitees.filter(i => i.invitee_status === 'pending').length;
    if (pendingCount === 0) { toast.info('No pending invitees to remind.'); return; }
    if (!confirm(`Send reminder emails to all ${pendingCount} pending invitees?\nThis will rotate their invitation codes and send fresh reminders.`)) return;
    setSendAllPending(true);
    setSendAllResults(null);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'send-all-pending-reminders', roundId: selectedRoundId || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to send reminders');
      setSendAllResults({ sent: data.sent, failed: data.failed, skipped: data.skipped, total: data.total });
      toast.success(`Reminders sent to ${data.sent} of ${data.total} pending invitees.`);
      fetchInvitees();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send all pending reminders.');
    } finally {
      setSendAllPending(false);
    }
  };

  /* ── Handle Close/Archive Round ── */
  const handleChangeRoundStatus = async (status: 'active' | 'closed' | 'archived') => {
    if (!selectedRoundId) { toast.error('No round selected.'); return; }
    const currentRound = rounds.find(r => r.id === selectedRoundId);
    if (!currentRound) return;
    if (currentRound.status === status) return;
    if (!confirm(`Change round "${currentRound.name}" to "${status}"?`)) return;
    setRoundStatusChanging(true);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'close-round', roundId: selectedRoundId, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update round status');
      setRounds(prev => prev.map(r => r.id === selectedRoundId ? { ...r, status } : r));
      toast.success(`Round status updated to "${status}".`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update round status.');
    } finally {
      setRoundStatusChanging(false);
    }
  };


  useEffect(() => {
    void fetchInvitees();
  }, [fetchInvitees]);

  useEffect(() => {
    void fetchCandidates();
  }, [fetchCandidates]);

  /* ── Fetch Slots ── */
  const fetchSlots = useCallback(async (quiet = false) => {
    if (!selectedRoundId) { setSlots([]); setLoading(false); return; }
    const request = ++slotRequest.current;
    if (!quiet) setLoading(true); else setRefreshing(true);
    try {
      const roundQuery = selectedRoundId ? `&roundId=${encodeURIComponent(selectedRoundId)}` : '';
      const res = await fetchNetlifyFunction(`interview-slots?admin=1${roundQuery}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load slots');
      if (request !== slotRequest.current) return;
      setSlots(data.slots || []);
      setLoadError('slots','');
    } catch (err) {
      if (request === slotRequest.current) setLoadError('slots',err instanceof Error ? err.message : 'Could not load interview slots.');
    } finally {
      if (request === slotRequest.current) { setLoading(false); setRefreshing(false); }
    }
  }, [token, selectedRoundId, setLoadError]);

  useEffect(() => { fetchSlots(); }, [fetchSlots]);

  /* ── Create Single Slot ── */
  const handleCreate = async () => {
    if (!selectedRoundId) { toast.error('Select an interview round first.'); return; }
    if (!newDate || !newTime) { toast.error('Date and time are required.'); return; }
    if (newMeetLink && !newMeetLink.startsWith('https://')) { toast.error('Enter a valid HTTPS Google Meet link, or leave blank to auto-generate.'); return; }
    const datetime = `${newDate}T${newTime}:00+03:00`;
    setCreating(true);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'create', roundId:selectedRoundId, datetime, durationMinutes: newDuration, meetLink: newMeetLink.trim() || undefined, label: newLabel || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to create slot');
      toast.success('Interview slot created.');
      setShowCreate(false);
      setNewDate(''); setNewTime(''); setNewMeetLink(''); setNewLabel(''); setNewDuration(10);
      fetchSlots(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create slot.');
    } finally {
      setCreating(false);
    }
  };

  /* ── Create Batch Slots ── */
  const handleCreateBatch = async () => {
    if (!selectedRoundId) { toast.error('Select an interview round first.'); return; }
    if (!batchDate || !batchStartTime || !batchEndTime) {
      toast.error('Date, start time, and end time are required.');
      return;
    }
    if (previewSlots.length === 0) {
      toast.error('End time must be after start time.');
      return;
    }
    if (batchMeetLink && !batchMeetLink.startsWith('https://')) {
      toast.error('Enter a valid HTTPS link, or leave blank to auto-generate via Google Meet.');
      return;
    }
    setBatchGenerating(true);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'create-batch',
          roundId: selectedRoundId,
          date: batchDate,
          startTime: batchStartTime,
          endTime: batchEndTime,
          durationMinutes: batchDuration,
          breakMinutes: batchBreak,
          label: batchLabel.trim() || undefined,
          meetLink: batchMeetLink.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to generate batch slots');
      toast.success(`Successfully generated ${data.count} dynamic interview slots!`);
      setShowCreate(false);
      setBatchLabel('');
      fetchSlots(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate slots.');
    } finally {
      setBatchGenerating(false);
    }
  };

  /* ── Delete Slot Handler ── */
  const handleDelete = async (slot: Slot) => {
    if (slot.status === 'booked') {
      setDeleteTarget(slot);
      setDeleteAllowReschedule(true);
      return;
    }
    if (!confirm(`Are you sure you want to PERMANENTLY DELETE this slot?\n${formatLocal(slot.datetime)}`)) return;
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'delete', slotId: slot.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete slot');
      toast.success('Slot deleted permanently.');
      fetchSlots(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete slot.');
    }
  };

  /* ── Confirm Force Delete for Booked Slot ── */
  const handleConfirmForceDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      // Still calling the specific interview-slots function to handle email/reschedule logic for booked slots
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'delete',
          slotId: deleteTarget.id,
          force: true,
          allowReschedule: deleteAllowReschedule,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete slot');
      toast.success(`Booked slot deleted.${deleteAllowReschedule ? ' Reschedule email sent to candidate.' : ''}`);
      setDeleteTarget(null);
      fetchSlots(true);
      if (activeTab === 'invitees') fetchInvitees();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete slot.');
    } finally {
      setDeleting(false);
    }
  };

  /* ── Cancel Slot Handler ── */
  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'cancel',
          slotId: cancelTarget.id,
          reason: cancelReason || undefined,
          allowReschedule: cancelAllowReschedule,
          reopenSlot: cancelReopenSlot,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to cancel slot');
      toast.success(cancelReopenSlot ? 'Slot cancelled and reopened as available.' : 'Slot cancelled.');
      setCancelTarget(null); setCancelReason('');
      fetchSlots(true);
      if (activeTab === 'invitees') fetchInvitees();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel slot.');
    } finally {
      setCancelling(false);
    }
  };

  /* ── Reschedule Handler ── */
  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget) return;
    setRescheduling(true);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'cancel',
          slotId: rescheduleTarget.id,
          reason: rescheduleReason || 'Rescheduling requested by administrator',
          allowReschedule: rescheduleAllow,
          reopenSlot: rescheduleReopen,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to reschedule');
      toast.success(`Reschedule completed.${rescheduleAllow ? ' Candidate received a re-invite email with their code.' : ''}`);
      setRescheduleTarget(null);
      setRescheduleReason('');
      fetchSlots(true);
      if (activeTab === 'invitees') fetchInvitees();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reschedule.');
    } finally {
      setRescheduling(false);
    }
  };

  /* ── Remove Candidate from Slot (Frees up slot) ── */
  const handleRemoveCandidate = async (slot: Slot, allowReschedule = true) => {
    if (!confirm(`Remove candidate (${slot.booked_by_name || 'Candidate'}) from this slot?\n\nThis will free up the slot so someone else can book it.${allowReschedule ? ' The candidate will receive a reschedule link to pick another time.' : ''}`)) return;
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'remove-candidate',
          slotId: slot.id,
          allowReschedule,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to remove candidate');
      toast.success(`Candidate removed. Slot is now available.${allowReschedule ? ' Reschedule invitation sent.' : ''}`);
      fetchSlots(true);
      if (activeTab === 'invitees') fetchInvitees();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove candidate.');
    }
  };

  /* ── Reopen Cancelled Slot ── */
  const handleReopenSlot = async (slotId: string) => {
    setReopeningId(slotId);
    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'reopen', slotId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to reopen slot');
      toast.success('Interview slot reopened and is now available.');
      fetchSlots(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reopen slot.');
    } finally {
      setReopeningId(null);
    }
  };

  /* ── Copy Google Meet Link ── */
  const handleCopyMeetLink = (slotId: string, meetLink: string) => {
    if (!meetLink) return;
    navigator.clipboard.writeText(meetLink).then(() => {
      setCopiedMeetId(slotId);
      toast.success('Google Meet link copied to clipboard.');
      setTimeout(() => setCopiedMeetId(null), 2000);
    }).catch(() => {
      toast.error('Could not copy link to clipboard.');
    });
  };

  /* ── Unique dates with slots (sorted ascending) ── */
  const datesWithSlots = useMemo(() => {
    const map = new Map<string, { total: number; booked: number; available: number }>();
    slots.forEach(slot => {
      const d = new Date(slot.datetime);
      const dateKey = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Amman' });
      const entry = map.get(dateKey) || { total: 0, booked: 0, available: 0 };
      entry.total += 1;
      if (slot.status === 'booked') entry.booked += 1;
      else if (slot.status === 'available') entry.available += 1;
      map.set(dateKey, entry);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [slots]);

  /* ── Breakdown for currently selected cancelDateStr ── */
  const selectedDateBreakdown = useMemo(() => {
    if (!cancelDateStr) return null;
    const matching = slots.filter(s => {
      const d = new Date(s.datetime);
      const datePart = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Amman' });
      return datePart === cancelDateStr;
    });
    const booked = matching.filter(s => s.status === 'booked' && s.booked_by_email);
    const available = matching.filter(s => s.status === 'available');
    const cancelled = matching.filter(s => s.status === 'cancelled');

    return {
      total: matching.length,
      booked,
      available,
      cancelled,
    };
  }, [slots, cancelDateStr]);

  /* ── Cancel All Meetings on Specific Date ── */
  const handleCancelDateSchedule = async () => {
    if (!cancelDateStr) {
      toast.error('Please select an interview date to cancel.');
      return;
    }
    setCancelDateProcessing(true);
    setCancelDateResult(null);

    try {
      const res = await fetchNetlifyFunction('interview-slots', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'cancel-date',
          roundId: selectedRoundId,
          date: cancelDateStr,
          reason: cancelDateReason.trim() || undefined,
          sendEmail: cancelDateSendEmail,
          allowReschedule: cancelDateAllowReschedule,
          cancelUnbooked: cancelDateUnbooked,
          deleteSlots: cancelDateDeleteSlots,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to cancel date schedule');

      setCancelDateResult(data);
      if (data.bookedCancelled > 0) {
        const message = `Cancelled ${data.bookedCancelled} booked interview${data.bookedCancelled !== 1 ? 's' : ''}. Emails: ${data.emailsSent || 0} sent, ${data.emailsFailed || 0} failed.`;
        if (data.emailsFailed) toast.error(message); else toast.success(message);
      } else {
        toast.info(`Updated schedule for ${cancelDateStr}.`);
      }
      fetchSlots(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error cancelling date schedule.');
    } finally {
      setCancelDateProcessing(false);
    }
  };

  /* ── Bulk invite ── */
  const handleBulkInvite = async () => {
    if (!bulkFile) { toast.error('Please select an Excel file.'); return; }
    if (!selectedRoundId) { toast.error('Select an interview round first.'); return; }
    setBulkSending(true);
    setBulkResults(null);
    try {
      const fileBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => { const res = reader.result as string; resolve(res.split(',')[1] || ''); };
        reader.onerror = reject;
        reader.readAsDataURL(bulkFile);
      });
      const res = await fetchNetlifyFunction('interview-bulk-invite', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ fileBase64, expiresAt: bulkExpiry || undefined,roundId:selectedRoundId,requestKey:crypto.randomUUID() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Bulk invite failed');
      setBulkResults(data);
      toast.success(data.message || `${data.total} personalized invitations queued for background delivery.`);
      fetchInvitees();
      fetchCandidates(selectedRoundId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk invite failed.');
    } finally {
      setBulkSending(false);
    }
  };

  /* ── Export Confirmed Bookings CSV ── */
  const exportConfirmedCsv = () => {
    const booked = slots.filter(s => s.status === 'booked');
    if (booked.length === 0) {
      toast.info('No confirmed bookings to export.');
      return;
    }

    const headers = [
      'Candidate Name',
      'Candidate Email',
      'Phone Number',
      'Candidate Notes / Info',
      'Interview Date',
      'Interview Time (Amman UTC+3)',
      'Duration (Minutes)',
      'Slot Label',
      'Google Meet Link',
      'Booked At',
      'Status',
    ];

    const rows = booked.map(s => {
      const { dateStr, timeStr } = getSlotDateTimeLabels(s.datetime, s.duration_minutes);
      return [
        s.booked_by_name || '',
        s.booked_by_email || '',
        s.candidate_phone || '',
        s.candidate_notes || '',
        dateStr,
        timeStr,
        s.duration_minutes,
        s.label || '',
        s.meet_link,
        s.booked_at ? new Date(s.booked_at).toISOString() : '',
        s.status,
      ];
    });

    const filename = `TEDxAmman_Confirmed_Interviews_${new Date().toISOString().split('T')[0]}.csv`;
    exportToCsv(filename, headers, rows);
    toast.success(`Exported ${booked.length} confirmed interviews to CSV.`);
  };

  /* ── Export Invitees CSV ── */
  const exportInviteesCsv = () => {
    if (invitees.length === 0) {
      toast.info('No invitees to export.');
      return;
    }

    const headers = [
      'Invitee Name',
      'Email Address',
      'Invitation Code (Last 4)',
      'Status',
      'Invited Date',
      'Expiry Date',
      'Reminders Sent Count',
      'Last Reminder Date',
    ];

    const rows = filteredInvitees.map(i => [
      i.invitee_name || '',
      i.invitee_email || '',
      `...${i.token_last4}`,
      i.invitee_status,
      new Date(i.created_at).toISOString(),
      i.expires_at ? new Date(i.expires_at).toISOString() : 'Never',
      (i.metadata?.reminder_count as number) || 0,
      (i.metadata?.last_reminder_at as string) || '',
    ]);

    const filename = `TEDxAmman_Interview_Invitees_${new Date().toISOString().split('T')[0]}.csv`;
    exportToCsv(filename, headers, rows);
    toast.success(`Exported ${filteredInvitees.length} invitees to CSV.`);
  };

  const exportCandidatesCsv = (scope: 'all' | 'scheduled' | 'not_scheduled') => {
    const rowsToExport = candidates.filter(candidate => scope === 'all'
      || (scope === 'scheduled' ? ['upcoming','completed'].includes(candidate.meeting_status) : ['not_scheduled','cancelled'].includes(candidate.meeting_status)));
    if (!rowsToExport.length) { toast.info(`No ${scope === 'all' ? '' : scope.replace('_',' ')} candidates to export.`); return; }
    exportToCsv(
      `TEDxAmman_${scope === 'all' ? 'All_Candidates' : scope === 'scheduled' ? 'Scheduled_Candidates' : 'Not_Scheduled_Candidates'}_${new Date().toISOString().split('T')[0]}.csv`,
      ['Candidate ID','Name','Email','Round','Meeting Status','Interview Date','Interview Time (Amman)','Decision','Decision Notes','Decision Email Status'],
      rowsToExport.map(candidate => {
        const labels = candidate.meeting ? getSlotDateTimeLabels(candidate.meeting.datetime,candidate.meeting.duration_minutes) : null;
        return [candidate.id,candidate.name,candidate.email,rounds.find(r => r.id === candidate.interview_round_id)?.name || '',candidate.meeting_status,labels?.dateStr || '',labels?.timeStr || '',candidate.decision_status,candidate.decision_notes || '',candidate.notification_status];
      }),
    );
    toast.success(`Exported ${rowsToExport.length} candidate${rowsToExport.length === 1 ? '' : 's'} to CSV.`);
  };

  const saveCandidateDecision = async (candidate: DecisionCandidate) => {
    const draft = decisionDrafts[candidate.id] || { status:candidate.decision_status,notes:candidate.decision_notes || '' };
    setDecisionSavingId(candidate.id);
    try {
      const res = await fetchNetlifyFunction('interview-decisions',{
        method:'POST',headers:authHeaders,
        body:JSON.stringify({ action:'decide',roundId:selectedRoundId,requestKey:crypto.randomUUID(),sendEmail:draft.status !== 'pending',decisions:[{ candidateId:candidate.id,status:draft.status,notes:draft.notes }] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to save the decision');
      toast.success(data.emailQueued ? `${data.emailQueued} email queued for ${candidate.name}${data.tokensGenerated ? ' with a secure organizer code' : ''}.` : 'Decision saved. No duplicate emails were queued.');
      await fetchCandidates(selectedRoundId);
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to save the decision.'); }
    finally { setDecisionSavingId(null); }
  };

  const importCandidateDecisions = async () => {
    if (!decisionFile || !selectedRoundId) { toast.error('Select a round and decision file first.'); return; }
    setDecisionImporting(true);
    try {
      const fileBase64 = await new Promise<string>((resolve,reject) => {
        const reader = new FileReader(); reader.onload=()=>resolve(String(reader.result || '').split(',')[1] || ''); reader.onerror=reject; reader.readAsDataURL(decisionFile);
      });
      const res = await fetchNetlifyFunction('interview-decisions',{
        method:'POST',headers:authHeaders,
        body:JSON.stringify({ action:'import',roundId:selectedRoundId,requestKey:crypto.randomUUID(),sendEmail:true,fileBase64 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to import decisions');
      toast.success(`Saved ${data.updated} decisions and queued ${data.emailQueued} personalized emails.`);
      setDecisionFile(null); await fetchCandidates(selectedRoundId);
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to import decisions.'); }
    finally { setDecisionImporting(false); }
  };

  const createInterviewRound = async () => {
    if (!newRoundName.trim()) { toast.error('Enter a name for the new interview round.'); return; }
    setCreatingRound(true);
    try {
      const res = await fetchNetlifyFunction('interview-decisions',{ method:'POST',headers:authHeaders,body:JSON.stringify({ action:'create-round',name:newRoundName.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Unable to create the round');
      setNewRoundName(''); setSelectedRoundId(data.round.id); await fetchCandidates(data.round.id);
      toast.success(`Created interview round “${data.round.name}”.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to create the round.'); }
    finally { setCreatingRound(false); }
  };

  /* ── Export All Slots CSV ── */
  const exportSlotsCsv = () => {
    if (slots.length === 0) {
      toast.info('No slots to export.');
      return;
    }

    const headers = [
      'Slot ID',
      'Interview Date',
      'Interview Time (Amman)',
      'Duration (Minutes)',
      'Status',
      'Label',
      'Google Meet Link',
      'Booked By Name',
      'Booked By Email',
      'Phone Number',
      'Candidate Notes',
      'Booked At',
      'Cancellation Reason',
    ];

    const rows = filteredSlots.map(s => {
      const { dateStr, timeStr } = getSlotDateTimeLabels(s.datetime, s.duration_minutes);
      return [
        s.id,
        dateStr,
        timeStr,
        s.duration_minutes,
        s.status,
        s.label || '',
        s.meet_link,
        s.booked_by_name || '',
        s.booked_by_email || '',
        s.candidate_phone || '',
        s.candidate_notes || '',
        s.booked_at ? new Date(s.booked_at).toISOString() : '',
        s.cancellation_reason || '',
      ];
    });

    const filename = `TEDxAmman_Interview_Slots_${new Date().toISOString().split('T')[0]}.csv`;
    exportToCsv(filename, headers, rows);
    toast.success(`Exported ${filteredSlots.length} slots to CSV.`);
  };

  /* ── Stats Calculations ── */
  const now = new Date();
  const availableCount = slots.filter(s => s.status === 'available' && new Date(s.datetime) >= now).length;
  const expiredCount = slots.filter(s => s.status === 'available' && new Date(s.datetime) < now).length;
  const bookedSlots = useMemo(() => slots.filter(s => s.status === 'booked'), [slots]);
  const bookedCount = bookedSlots.length;
  const cancelledCount = slots.filter(s => s.status === 'cancelled').length;

  const todayStr = now.toDateString();
  const upcomingBooked = bookedSlots.filter(s => new Date(s.datetime) >= now);
  const todayBooked = bookedSlots.filter(s => new Date(s.datetime).toDateString() === todayStr);
  const pastBooked = bookedSlots.filter(s => new Date(s.datetime) < now);

  const pendingInvitees = invitees.filter(i => i.invitee_status === 'pending');

  /* ── Filtered Confirmed Bookings ── */
  const filteredConfirmed = useMemo(() => {
    const nowDate = new Date();
    const today = nowDate.toDateString();
    const tomorrowDate = new Date(nowDate);
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = tomorrowDate.toDateString();

    let list = bookedSlots;

    if (confirmedFilter === 'upcoming') {
      list = list.filter(s => new Date(s.datetime) >= nowDate);
    } else if (confirmedFilter === 'today') {
      list = list.filter(s => new Date(s.datetime).toDateString() === today);
    } else if (confirmedFilter === 'tomorrow') {
      list = list.filter(s => new Date(s.datetime).toDateString() === tomorrow);
    } else if (confirmedFilter === 'past') {
      list = list.filter(s => new Date(s.datetime) < nowDate);
    }

    if (confirmedSearch.trim()) {
      const q = confirmedSearch.toLowerCase();
      list = list.filter(s =>
        (s.booked_by_name || '').toLowerCase().includes(q) ||
        (s.booked_by_email || '').toLowerCase().includes(q) ||
        (s.candidate_phone || '').toLowerCase().includes(q) ||
        (s.candidate_notes || '').toLowerCase().includes(q) ||
        (s.label || '').toLowerCase().includes(q)
      );
    }

    return [...list].sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());
  }, [bookedSlots, confirmedFilter, confirmedSearch]);

  /* ── Filtered Slots ── */
  const filteredSlots = useMemo(() => {
    let list = slotsFilter === 'all' ? slots : slots.filter(s => s.status === slotsFilter);
    if (slotsSearch.trim()) {
      const q = slotsSearch.toLowerCase();
      list = list.filter(s =>
        (s.label || '').toLowerCase().includes(q) ||
        (s.booked_by_name || '').toLowerCase().includes(q) ||
        (s.booked_by_email || '').toLowerCase().includes(q) ||
        (s.candidate_phone || '').toLowerCase().includes(q) ||
        s.datetime.toLowerCase().includes(q)
      );
    }
    return list;
  }, [slots, slotsFilter, slotsSearch]);

  /* ── Filtered Invitees ── */
  const filteredInvitees = useMemo(() => {
    let list = inviteesFilter === 'all' ? invitees : invitees.filter(i => i.invitee_status === inviteesFilter);
    if (inviteesSearch.trim()) {
      const q = inviteesSearch.toLowerCase();
      list = list.filter(i => i.invitee_name.toLowerCase().includes(q) || i.invitee_email.toLowerCase().includes(q));
    }
    return list;
  }, [invitees, inviteesFilter, inviteesSearch]);

  const filteredCandidates = useMemo(() => {
    let list = candidates;
    if (decisionFilter !== 'all') {
      list = ['approved','refused','pending'].includes(decisionFilter)
        ? list.filter(candidate => candidate.decision_status === decisionFilter)
        : list.filter(candidate => decisionFilter === 'not_scheduled' ? ['not_scheduled','cancelled'].includes(candidate.meeting_status) : candidate.meeting_status === decisionFilter);
    }
    if (decisionSearch.trim()) {
      const query = decisionSearch.trim().toLowerCase();
      list = list.filter(candidate => candidate.name.toLowerCase().includes(query) || candidate.email.toLowerCase().includes(query));
    }
    return list;
  }, [candidates,decisionFilter,decisionSearch]);

  const allPendingSelected = pendingInvitees.length > 0 && pendingInvitees.every(i => selectedIds.has(i.id));

  const toggleSelect = (id: string) => setSelectedIds(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const toggleAllPending = () => {
    if (allPendingSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(pendingInvitees.map(i => i.id)));
  };

  const cardClass = 'bg-zinc-900/60 border border-zinc-800/70 rounded-2xl p-4 sm:p-6';
  const inputClass = 'w-full px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-lg text-white text-sm placeholder:text-gray-600 outline-none focus:border-ted-red/50 focus:ring-1 focus:ring-ted-red/20 transition-all';

  return (
    <div className="space-y-6 sm:space-y-8 max-w-5xl min-w-0">
      {/* ── Page Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Interview Management</h1>
          <p className="text-gray-400 text-sm">Create dynamic interview slots, track confirmed candidates, export CSV schedules, and send Phase 2 invitations.</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:flex-wrap">
          <select disabled={bulkSending || creating || batchGenerating || reminderSending || sendAllPending || roundStatusChanging || decisionImporting || !!decisionSavingId || cancelDateProcessing || cancelling || deleting || rescheduling} value={selectedRoundId} onChange={event => {
            slotRequest.current++; candidateRequest.current++; inviteeRequest.current++;
            setSlots([]); setInvitees([]); setCandidates([]); setSelectedIds(new Set()); setDecisionDrafts({});
            setSelectedRoundId(event.target.value); setLoadErrors({}); setReminderResults(null); setSendAllResults(null); setBulkResults(null); setDecisionFile(null); setBulkFile(null); setEditTarget(null); setShowCreate(false);
          }}
            className="col-span-2 sm:col-span-1 min-w-0 px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-white text-sm outline-none focus:border-ted-red/50" aria-label="Interview round">
            {rounds.map(round => <option key={round.id} value={round.id}>{round.name}{round.status !== 'active' ? ` (${round.status})` : ''}</option>)}
          </select>
          {/* Round Status Dropdown */}
          {selectedRoundId && (() => {
            const currentRound = rounds.find(r => r.id === selectedRoundId);
            return currentRound ? (
              <select
                value={currentRound.status}
                onChange={e => handleChangeRoundStatus(e.target.value as 'active' | 'closed' | 'archived')}
                disabled={roundStatusChanging}
                className="min-w-0 px-2.5 py-2 rounded-lg border border-zinc-700 bg-zinc-900 text-xs outline-none focus:border-ted-red/50 disabled:opacity-50"
                style={{ color: currentRound.status === 'active' ? '#34d399' : currentRound.status === 'closed' ? '#f59e0b' : '#9ca3af' }}
                title="Change round status"
                aria-label="Round status">
                <option value="active" style={{ color: '#34d399' }}>Active</option>
                <option value="closed" style={{ color: '#f59e0b' }}>Closed</option>
                <option value="archived" style={{ color: '#9ca3af' }}>Archived</option>
              </select>
            ) : null;
          })()}
          <button onClick={() => { fetchSlots(true); fetchCandidates(selectedRoundId); fetchInvitees(); }} disabled={refreshing || candidatesLoading || inviteesLoading}
            className="min-h-11 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-zinc-700 text-gray-400 hover:text-white hover:border-zinc-600 transition-colors text-sm"
            id="iv-refresh-btn">
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </button>

          <button
            onClick={() => {
              setShowCancelDateModal(true);
              setCancelDateResult(null);
            }}
            className="min-h-11 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-red-500/30 bg-red-950/20 hover:bg-red-950/40 text-red-300 hover:text-white transition-colors text-sm font-medium"
            id="iv-cancel-date-header-btn"
            title="Cancel all meetings on a specific date, notify candidates with sincere apologies, and issue priority reschedule tokens">
            <CalendarX size={14} className="text-ted-red" />
            <span>Cancel by Date</span>
          </button>

          {activeTab === 'slots' && (
            <>
              {expiredCount > 0 && (
                <button
                  onClick={async () => {
                    if (!confirm(`Delete all ${expiredCount} expired unbooked slot(s) from the past? This cannot be undone.`)) return;
                    const expiredIds = slots
                      .filter(s => s.status === 'available' && new Date(s.datetime) < new Date())
                      .map(s => s.id);
                    let deleted = 0;
                    for (const id of expiredIds) {
                      const res = await fetchNetlifyFunction('interview-slots', {
                        method: 'POST',
                        headers: authHeaders,
                        body: JSON.stringify({ action: 'delete', slotId: id }),
                      });
                      if (res.ok) deleted++;
                    }
                    toast.success(`Deleted ${deleted} expired slot${deleted !== 1 ? 's' : ''}.`);
                    fetchSlots(true);
                  }}
                  className="col-span-2 sm:col-span-1 min-h-11 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-zinc-600 text-gray-400 hover:text-white hover:border-zinc-500 text-sm transition-colors"
                  id="iv-close-expired-btn"
                  title="Delete all past unbooked slots">
                  <X size={14} className="text-gray-500" /> Close Expired ({expiredCount})
                </button>
              )}
              <button onClick={() => setShowCreate(v => !v)}
                className="col-span-2 sm:col-span-1 min-h-11 flex items-center justify-center gap-2 px-4 py-2 bg-ted-red hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-ted-red/20"
                id="iv-add-slots-btn">
                <Plus size={15} /> Add Slots / Time Window
              </button>
            </>
          )}

          {activeTab === 'confirmed' && (
            <button onClick={exportConfirmedCsv} disabled={bookedCount === 0}
              className="col-span-2 sm:col-span-1 min-h-11 flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-emerald-600/20"
              id="iv-export-confirmed-header-btn">
              <Download size={15} /> Export Confirmed CSV ({bookedCount})
            </button>
          )}

          {activeTab === 'invitees' && (
            <button onClick={exportInviteesCsv} disabled={invitees.length === 0}
              className="col-span-2 sm:col-span-1 min-h-11 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-blue-600/20"
              id="iv-export-invitees-header-btn">
              <Download size={15} /> Export Invitees CSV
            </button>
          )}
          {activeTab === 'decisions' && (
            <button onClick={() => exportCandidatesCsv('all')} disabled={candidates.length === 0}
              className="col-span-2 sm:col-span-1 min-h-11 flex items-center justify-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-violet-600/20">
              <Download size={15} /> Export Decisions CSV
            </button>
          )}
        </div>
      </div>

      {/* ── Per-Round Stats Dashboard ── */}
      {rounds.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {[
            { label: 'Invited', value: invitees.length, color: 'text-blue-400', icon: Users },
            { label: 'Pending', value: invitees.filter(i => i.invitee_status === 'pending').length, color: 'text-amber-400', icon: Bell },
            { label: 'Booked', value: bookedCount, color: 'text-ted-red', icon: CheckCheck },
            { label: 'Available', value: availableCount, color: 'text-emerald-400', icon: Calendar },
            { label: 'Completed', value: slots.filter(s => s.interview_outcome === 'completed').length, color: 'text-cyan-400', icon: ClipboardCheck },
            { label: 'No-Show', value: slots.filter(s => s.interview_outcome === 'no_show').length, color: 'text-orange-400', icon: UserX },
            { label: 'Decisions', value: candidates.filter(c => c.decision_status !== 'pending').length, color: 'text-violet-400', icon: Sparkles },
          ].map(({ label, value, color, icon: Icon }) => (
            <div key={label} className="bg-zinc-900/60 border border-zinc-800/70 rounded-xl p-3 min-w-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Icon size={13} className={color} />
                <span className="text-gray-500 text-[9px] font-bold uppercase tracking-wider truncate">{label}</span>
              </div>
              <div className={`text-xl font-black ${color}`}>{value}</div>
            </div>
          ))}
        </div>
      )}

      {/* ── Tab switcher ── */}
      {loadError && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-950/20 p-4 text-sm text-red-300">{loadError} Use Refresh to retry. Displayed data may be out of date.</div>}
      <EmailDeliveryQueue scope="interviews" />
      {pendingInvitees.length > availableCount && <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 text-sm text-amber-200">{pendingInvitees.length} candidates are waiting for {availableCount} available appointments. {pendingInvitees.length - availableCount} will need a later schedule. Use Not Scheduled in Final Decisions to export a follow-up sheet.</p>}
      <div className="flex w-full items-center gap-1 overflow-x-auto overscroll-x-contain p-1 rounded-xl bg-zinc-900/80 border border-zinc-800 sm:w-fit">
        <button
          onClick={() => setActiveTab('slots')}
          className={`min-h-11 shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'slots' ? 'bg-ted-red text-white shadow' : 'text-gray-400 hover:text-white'
          }`}
          id="iv-tab-slots">
          <Calendar size={14} /> Interview Slots
        </button>

        <button
          onClick={() => setActiveTab('confirmed')}
          className={`min-h-11 shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'confirmed' ? 'bg-ted-red text-white shadow' : 'text-gray-400 hover:text-white'
          }`}
          id="iv-tab-confirmed">
          <CheckCheck size={14} /> Confirmed Candidates
          {bookedCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
              {bookedCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('invitees')}
          className={`min-h-11 shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'invitees' ? 'bg-zinc-700 text-white shadow' : 'text-gray-400 hover:text-white'
          }`}
          id="iv-tab-invitees">
          <Users size={14} /> Invitees Roster
          {pendingInvitees.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-bold">{pendingInvitees.length} pending</span>
          )}
        </button>
        <button
          onClick={() => { setActiveTab('decisions'); fetchCandidates(selectedRoundId); }}
          className={`min-h-11 shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'decisions' ? 'bg-violet-600 text-white shadow' : 'text-gray-400 hover:text-white'
          }`}
          id="iv-tab-decisions">
          <Sparkles size={14} /> Final Decisions
          {candidates.filter(candidate => candidate.decision_status === 'pending').length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 text-[10px] font-bold">{candidates.filter(candidate => candidate.decision_status === 'pending').length}</span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('calendar')}
          className={`min-h-11 shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'calendar' ? 'bg-blue-600 text-white shadow' : 'text-gray-400 hover:text-white'
          }`}
          id="iv-tab-calendar">
          <CalendarDays size={14} /> Calendar View
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* ── TAB 1: INTERVIEW SLOTS ── */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'slots' && (<>
        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {[
            { label: 'Available', value: availableCount, color: 'text-emerald-400', icon: Calendar },
            { label: 'Expired', value: expiredCount, color: 'text-gray-500', icon: Clock },
            { label: 'Booked', value: bookedCount, color: 'text-ted-red', icon: CheckCheck },
            { label: 'Cancelled', value: cancelledCount, color: 'text-gray-500', icon: XCircle },
          ].map(({ label, value, color, icon: Icon }) => (
            <div key={label} className="bg-zinc-900/60 border border-zinc-800/70 rounded-2xl p-3 sm:p-6 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <Icon size={16} className={color} />
                <span className="text-gray-400 text-[10px] sm:text-xs font-semibold uppercase tracking-wide sm:tracking-wider truncate">{label}</span>
              </div>
              <div className={`text-2xl sm:text-3xl font-black ${color}`}>{value}</div>
            </div>
          ))}
        </div>

        {/* Create Slot Form */}
        {showCreate && (
          <div className={`${cardClass} border-ted-red/40 bg-zinc-900/80`}>
            <div className="flex items-center justify-between gap-4 flex-wrap pb-4 mb-5 border-b border-zinc-800">
              <div>
                <h2 className="text-white font-bold text-lg flex items-center gap-2">
                  <Plus size={18} className="text-ted-red" />
                  {createMode === 'batch' ? 'Generate Time Window Slots' : 'Create Single Interview Slot'}
                </h2>
                <p className="text-gray-400 text-xs mt-0.5">
                  {createMode === 'batch'
                    ? 'Define your interview hours (e.g. 6:00 PM to 9:00 PM) to auto-generate dynamic 10-minute slots.'
                    : 'Add an individual interview slot at a specific date and time.'}
                </p>
              </div>
              <div className="flex items-center p-1 rounded-xl bg-zinc-800/80 border border-zinc-700/60 text-xs">
                <button
                  type="button"
                  onClick={() => setCreateMode('batch')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    createMode === 'batch' ? 'bg-ted-red text-white shadow' : 'text-gray-400 hover:text-white'
                  }`}>
                  <Zap size={13} /> Time Window (Batch)
                </button>
                <button
                  type="button"
                  onClick={() => setCreateMode('single')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
                    createMode === 'single' ? 'bg-ted-red text-white shadow' : 'text-gray-400 hover:text-white'
                  }`}>
                  <Clock size={13} /> Single Slot
                </button>
              </div>
            </div>

            {/* MODE A: BATCH TIME WINDOW */}
            {createMode === 'batch' ? (
              <div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">Interview Date <span className="text-ted-red">*</span></label>
                    <input type="date" value={batchDate} onChange={e => setBatchDate(e.target.value)} className={inputClass} id="iv-batch-date" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">From Time (Amman UTC+3) <span className="text-ted-red">*</span></label>
                    <input type="time" value={batchStartTime} onChange={e => setBatchStartTime(e.target.value)} className={inputClass} id="iv-batch-start" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">To Time (Amman UTC+3) <span className="text-ted-red">*</span></label>
                    <input type="time" value={batchEndTime} onChange={e => setBatchEndTime(e.target.value)} className={inputClass} id="iv-batch-end" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">Slot Duration</label>
                    <select value={batchDuration} onChange={e => setBatchDuration(Number(e.target.value))} className={inputClass} id="iv-batch-duration">
                      <option value={10}>10 minutes (Recommended)</option>
                      <option value={15}>15 minutes</option>
                      <option value={20}>20 minutes</option>
                      <option value={30}>30 minutes</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">Break Between Slots</label>
                    <select value={batchBreak} onChange={e => setBatchBreak(Number(e.target.value))} className={inputClass} id="iv-batch-break">
                      <option value={0}>No break (Back-to-back)</option>
                      <option value={5}>5 minutes buffer</option>
                      <option value={10}>10 minutes buffer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 mb-1.5">Batch Label (optional)</label>
                    <input type="text" value={batchLabel} onChange={e => setBatchLabel(e.target.value)} placeholder="e.g. Evening Interviews" className={inputClass} id="iv-batch-label" />
                  </div>
                </div>

                <div className="mb-5">
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                    Google Meet Link <span className="text-gray-500 font-normal">(optional — auto-generated via Google Calendar)</span>
                  </label>
                  <input type="url" value={batchMeetLink} onChange={e => setBatchMeetLink(e.target.value)} placeholder="Leave blank to auto-generate unique links or paste custom link" className={inputClass} id="iv-batch-meet" />
                  <p className="text-gray-500 text-xs mt-1.5">Leave blank to let Google Calendar automatically create a unique Google Meet link for each booking.</p>
                </div>

                {previewSlots.length > 0 && (
                  <div className="mb-6 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-emerald-400 font-bold text-xs flex items-center gap-1.5">
                        <Sparkles size={14} /> {previewSlots.length} dynamic interview slots will be generated
                      </span>
                      <span className="text-gray-500 text-[11px]">
                        {batchDuration} min each {batchBreak > 0 ? `· ${batchBreak}m break` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                      {previewSlots.map((ps, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-md text-[11px] font-mono font-medium bg-zinc-800/80 border border-zinc-700/60 text-gray-300">
                          {ps.start} – {ps.end}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <button onClick={handleCreateBatch} disabled={batchGenerating || previewSlots.length === 0}
                    className="px-6 py-2.5 bg-ted-red hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-ted-red/20">
                    {batchGenerating ? <><Loader2 size={15} className="animate-spin" /> Generating Slots...</> : <><Zap size={15} /> Generate {previewSlots.length || ''} Dynamic Slots</>}
                  </button>
                  <button onClick={() => setShowCreate(false)} className="px-5 py-2.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-sm transition-colors">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              /* MODE B: SINGLE SLOT */
              <div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">Date <span className="text-ted-red">*</span></label>
                    <input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className={inputClass} id="iv-admin-date" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">Time (Amman UTC+3) <span className="text-ted-red">*</span></label>
                    <input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} className={inputClass} id="iv-admin-time" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">Duration (minutes)</label>
                    <select value={newDuration} onChange={e => setNewDuration(Number(e.target.value))} className={inputClass} id="iv-admin-duration">
                      {[10, 15, 20, 30, 45, 60].map(d => <option key={d} value={d}>{d} minutes</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">Label (optional)</label>
                    <input type="text" value={newLabel} onChange={e => setNewLabel(e.target.value)} placeholder="e.g. VIP Round" className={inputClass} id="iv-admin-label" />
                  </div>
                </div>
                <div className="mb-4">
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">Google Meet Link <span className="text-gray-500 font-normal">(optional — auto-generated via Google Calendar)</span></label>
                  <input type="url" value={newMeetLink} onChange={e => setNewMeetLink(e.target.value)} placeholder="Leave blank to auto-generate or paste custom link" className={inputClass} id="iv-admin-meet" />
                </div>
                <div className="flex gap-3">
                  <button onClick={handleCreate} disabled={creating}
                    className="px-5 py-2.5 bg-ted-red hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 disabled:opacity-60">
                    {creating ? <><Loader2 size={14} className="animate-spin" /> Creating...</> : <><Plus size={14} /> Create Single Slot</>}
                  </button>
                  <button onClick={() => setShowCreate(false)} className="px-5 py-2.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-sm transition-colors">Cancel</button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Phase 2 Bulk Invite dropzone */}
        <div className={cardClass}>
          <div className="flex items-center gap-2 mb-1">
            <FileSpreadsheet size={16} className="text-blue-400" />
            <h2 className="text-white font-bold">Phase 2 Bulk Invitations</h2>
          </div>
          <p className="text-gray-400 text-sm mb-5">Upload up to 500 candidates with <code className="text-gray-300 bg-zinc-800 px-1 rounded">Name</code> and <code className="text-gray-300 bg-zinc-800 px-1 rounded">Email</code> columns. Each receives a unique code through duplicate-safe background delivery for <strong className="text-white">{rounds.find(round=>round.id===selectedRoundId)?.name || 'the selected round'}</strong>.</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">Excel / CSV File <span className="text-ted-red">*</span></label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg border-2 border-dashed cursor-pointer transition-all ${bulkFile ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-zinc-700 hover:border-zinc-500 bg-zinc-800/30'}`}
                id="iv-bulk-dropzone">
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden"
                  onChange={e => { setBulkFile(e.target.files?.[0] || null); setBulkResults(null); }} id="iv-bulk-file" />
                {bulkFile ? (
                  <>
                    <CheckCircle size={18} className="text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-white text-sm font-medium truncate">{bulkFile.name}</p>
                      <p className="text-gray-500 text-xs">{(bulkFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <button onClick={e => { e.stopPropagation(); setBulkFile(null); setBulkResults(null); }} className="ml-auto text-gray-500 hover:text-red-400 transition-colors"><X size={14} /></button>
                  </>
                ) : (
                  <>
                    <Upload size={18} className="text-gray-500 shrink-0" />
                    <span className="text-gray-500 text-sm">Click to select .xlsx or .csv</span>
                  </>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">Token Expiry Date (optional)</label>
              <input type="datetime-local" value={bulkExpiry} onChange={e => setBulkExpiry(e.target.value)} className={inputClass} id="iv-bulk-expiry" />
              <p className="text-gray-500 text-xs mt-1.5">Leave blank for no fixed expiry.</p>
            </div>
          </div>

          <button onClick={handleBulkInvite} disabled={!bulkFile || bulkSending}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            id="iv-bulk-send-btn">
            {bulkSending ? <><Loader2 size={14} className="animate-spin" /> Validating & Queueing...</> : <><Upload size={14} /> Queue Phase 2 Invitations</>}
          </button>

          {bulkResults && (
            <div className="mt-6">
              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold">
                  <CheckCircle size={12} /> {bulkResults.queuedCount ?? bulkResults.sent} queued
                </div>
                {bulkResults.failed > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold">
                    <AlertCircle size={12} /> {bulkResults.failed} failed
                  </div>
                )}
                <span className="text-gray-500 text-xs">{bulkResults.total} total processed</span>
              </div>
              <div className="max-h-60 overflow-y-auto rounded-xl border border-zinc-800 divide-y divide-zinc-800/60">
                {bulkResults.results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-white text-sm font-medium truncate">{r.name}</p>
                      <p className="text-gray-500 text-xs truncate">{r.email}</p>
                    </div>
                    {r.status === 'sent' || r.status === 'queued'
                      ? <CheckCircle size={15} className="text-emerald-400 shrink-0" />
                      : <div className="text-right shrink-0"><AlertCircle size={15} className="text-red-400" />{r.error && <p className="text-red-400/70 text-[10px] mt-0.5 max-w-[160px] truncate">{r.error}</p>}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Slot Table */}
        <div className={cardClass}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <h2 className="text-white font-bold flex items-center gap-2">
              <Calendar size={16} className="text-ted-red" /> All Interview Slots ({filteredSlots.length})
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={exportSlotsCsv} disabled={slots.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700 hover:border-zinc-500 text-gray-300 hover:text-white text-xs font-semibold transition-colors"
                id="iv-export-slots-btn">
                <Download size={13} /> Export Slots CSV
              </button>
            </div>
          </div>

          {/* Filter + Search Bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-5">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-800/60 border border-zinc-700/40">
              {(['all', 'available', 'booked', 'cancelled'] as const).map(f => (
                <button key={f} onClick={() => setSlotsFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all capitalize ${slotsFilter === f ? 'bg-zinc-700 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
                  {f}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text" value={slotsSearch}
                onChange={e => setSlotsSearch(e.target.value)}
                placeholder="Search slot date, candidate name, email, label..."
                className="w-full pl-8 pr-3 py-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg text-white text-sm placeholder:text-gray-600 outline-none focus:border-ted-red/40"
                id="iv-slot-search" />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16 gap-3 text-gray-500">
              <Loader2 size={20} className="animate-spin" /><span className="text-sm">Loading slots...</span>
            </div>
          ) : filteredSlots.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Calendar size={32} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">{slots.length === 0 ? 'No interview slots yet.' : 'No slots match the selected filter.'}</p>
              <p className="text-sm mt-1">{slots.length === 0 ? 'Click "Add Slots / Time Window" to create your interview schedule.' : 'Try clearing your search or filter.'}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSlots.map(slot => {
                const isReopening = reopeningId === slot.id;
                const isCopied = copiedMeetId === slot.id;

                return (
                  <div key={slot.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border transition-all ${
                    slot.status === 'booked'
                      ? 'border-ted-red/20 bg-ted-red/5'
                      : slot.status === 'cancelled'
                      ? 'border-zinc-800/40 bg-zinc-900/30 opacity-70'
                      : slot.status === 'available' && new Date(slot.datetime) < new Date()
                      ? 'border-zinc-800/40 bg-zinc-900/30 opacity-60'
                      : 'border-zinc-800/60 bg-zinc-900/40 hover:border-zinc-700'
                  }`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap mb-1.5">
                        <span className="text-white font-semibold text-sm">{formatLocal(slot.datetime, slot.duration_minutes)}</span>
                        {(() => {
                          const isPastAvailable = slot.status === 'available' && new Date(slot.datetime) < new Date();
                          return (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${
                              isPastAvailable
                                ? 'text-gray-500 bg-gray-500/10 border-gray-500/20'
                                : STATUS_COLORS[slot.status]
                            }`}>
                              {isPastAvailable ? 'Expired' : slot.status}
                            </span>
                          );
                        })()}
                        <span className="text-gray-500 text-xs">{slot.duration_minutes} min</span>
                        {slot.label && <span className="text-ted-red/80 font-medium text-xs">· {slot.label}</span>}
                        {slot.status === 'available' && new Date(slot.datetime) < new Date() && (
                          <span className="text-gray-600 text-[10px] font-medium">· Slot time passed, no one booked</span>
                        )}
                      </div>

                      {/* Meet link row */}
                      <div className="flex items-center gap-2 flex-wrap text-xs text-gray-400 mt-1">
                        <span className="flex items-center gap-1 text-gray-500">
                          <Link2 size={12} /> Meet:
                        </span>
                        <a href={slot.meet_link} target="_blank" rel="noopener noreferrer"
                          className="text-gray-400 hover:text-white transition-colors underline truncate max-w-xs">
                          {slot.meet_link}
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyMeetLink(slot.id, slot.meet_link)}
                          className="text-gray-500 hover:text-white transition-colors"
                          title="Copy meeting link">
                          {isCopied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        </button>
                      </div>

                      {/* Candidate info if booked */}
                      {slot.status === 'booked' && (
                        <div className="mt-2.5 pt-2 border-t border-zinc-800/60 flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-1.5 text-xs text-gray-300">
                            <Users size={12} className="text-ted-red" />
                            <span className="font-bold text-white">{slot.booked_by_name || 'Candidate'}</span>
                          </div>
                          {slot.booked_by_email && (
                            <span className="text-xs text-gray-400">{slot.booked_by_email}</span>
                          )}
                          {slot.candidate_phone && (
                            <span className="text-xs text-gray-400 flex items-center gap-1">
                              <Phone size={10} /> {slot.candidate_phone}
                            </span>
                          )}
                          {slot.booked_at && (
                            <span className="text-xs text-gray-500">
                              Booked {new Date(slot.booked_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                        </div>
                      )}

                      {slot.status === 'booked' && slot.candidate_notes && (
                        <p className="mt-1 text-xs text-gray-400 italic">"{slot.candidate_notes}"</p>
                      )}

                      {slot.status === 'cancelled' && slot.cancellation_reason && (
                        <p className="mt-1 text-xs text-gray-500 italic">Reason: {slot.cancellation_reason}</p>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {slot.status === 'available' && (
                        <>
                          <button onClick={() => openEditDialog(slot)} title="Edit slot"
                            className="p-2 rounded-lg text-gray-500 hover:text-blue-400 hover:bg-blue-400/10 transition-all">
                            <Edit3 size={14} />
                          </button>
                          <button onClick={() => handleDelete(slot)} title="Delete slot"
                            className="p-2 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-all">
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}

                      {slot.status === 'booked' && (<>
                        <button
                          onClick={() => {
                            setRescheduleTarget(slot);
                            setRescheduleReason('');
                            setRescheduleAllow(true);
                            setRescheduleReopen(true);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 text-xs font-semibold transition-all"
                          title="Reschedule / Re-invite candidate">
                          <RotateCcw size={12} /> Reschedule
                        </button>

                        <button
                          onClick={() => handleRemoveCandidate(slot, true)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white hover:bg-zinc-800 text-xs font-medium transition-all"
                          title="Free up this slot back to available">
                          <UserX size={12} /> Free Slot
                        </button>

                        <button
                          onClick={() => {
                            setCancelTarget(slot);
                            setCancelReason('');
                            setCancelAllowReschedule(true);
                            setCancelReopenSlot(false);
                          }}
                          className="p-2 rounded-lg text-gray-500 hover:text-yellow-400 hover:bg-yellow-400/10 transition-all"
                          title="Cancel interview">
                          <XCircle size={14} />
                        </button>

                        <button
                          onClick={() => handleDelete(slot)}
                          className="p-2 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-all"
                          title="Delete booked slot">
                          <Trash2 size={14} />
                        </button>

                        <button
                          onClick={() => { setEditingNotesSlotId(slot.id); setEditingNotesValue(slot.admin_notes || ''); }}
                          title="Add or edit internal admin notes"
                          className={`p-2 rounded-lg text-xs transition-all ${
                            slot.admin_notes ? 'text-amber-400 bg-amber-400/10' : 'text-gray-500 hover:text-amber-400 hover:bg-amber-400/10'
                          }`}>
                          <NotebookPen size={14} />
                        </button>


                        {/* Outcome buttons — only show after slot time has passed */}
                        {new Date(slot.datetime) <= new Date() && (
                          <div className="flex items-center gap-1 border-l border-zinc-700/50 pl-1.5 ml-0.5">
                            <button
                              onClick={() => handleMarkOutcome(slot.id, slot.interview_outcome === 'completed' ? 'pending' : 'completed')}
                              disabled={outcomeLoadingId === slot.id}
                              title={slot.interview_outcome === 'completed' ? 'Undo: Mark as Pending' : 'Mark as Completed'}
                              className={`p-2 rounded-lg text-xs transition-all ${
                                slot.interview_outcome === 'completed'
                                  ? 'text-cyan-400 bg-cyan-400/10 border border-cyan-400/20'
                                  : 'text-gray-500 hover:text-cyan-400 hover:bg-cyan-400/10'
                              }`}>
                              {outcomeLoadingId === slot.id ? <Loader2 size={13} className="animate-spin" /> : <ClipboardCheck size={13} />}
                            </button>
                            <button
                              onClick={() => handleMarkOutcome(slot.id, slot.interview_outcome === 'no_show' ? 'pending' : 'no_show')}
                              disabled={outcomeLoadingId === slot.id}
                              title={slot.interview_outcome === 'no_show' ? 'Undo: Mark as Pending' : 'Mark as No-Show'}
                              className={`p-2 rounded-lg text-xs transition-all ${
                                slot.interview_outcome === 'no_show'
                                  ? 'text-orange-400 bg-orange-400/10 border border-orange-400/20'
                                  : 'text-gray-500 hover:text-orange-400 hover:bg-orange-400/10'
                              }`}>
                              {outcomeLoadingId === slot.id ? <Loader2 size={13} className="animate-spin" /> : <UserX size={13} />}
                            </button>
                          </div>
                        )}
                      </>
                      )}

                      {/* Admin Notes section for booked slots */}
                      {slot.status === 'booked' && editingNotesSlotId === slot.id && (
                        <div className="w-full mt-2 border-t border-zinc-800/60 pt-2 flex items-end gap-2">
                          <textarea
                            value={editingNotesValue}
                            onChange={e => setEditingNotesValue(e.target.value)}
                            placeholder="Internal admin notes (not visible to candidate)"
                            rows={2}
                            maxLength={2000}
                            className="flex-1 px-3 py-2 bg-zinc-800/60 border border-zinc-700/60 rounded-lg text-white text-xs resize-none outline-none focus:border-amber-500/40"
                            id={`iv-notes-${slot.id}`}
                            autoFocus
                          />
                          <div className="flex flex-col gap-1">
                            <button
                              onClick={() => handleSaveAdminNotes(slot.id, editingNotesValue)}
                              disabled={notesSaving}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50">
                              {notesSaving ? <Loader2 size={11} className="animate-spin" /> : 'Save'}
                            </button>
                            <button onClick={() => setEditingNotesSlotId(null)} className="px-3 py-1.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-xs">
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {slot.status === 'cancelled' && (<>
                        <button
                          onClick={() => handleReopenSlot(slot.id)}
                          disabled={isReopening}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 text-xs font-semibold transition-all disabled:opacity-50"
                          title="Make this slot available again">
                          {isReopening ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />} Reopen
                        </button>

                        <button onClick={() => handleDelete(slot)} title="Delete slot"
                          className="p-2 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-all">
                          <Trash2 size={14} />
                        </button>
                      </>)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </>)}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* ── TAB 2: CONFIRMED BOOKINGS (SCHEDULE ROSTER) ── */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'confirmed' && (
        <div className="space-y-6">
          {/* Confirmed Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Confirmed', value: bookedCount, color: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/20' },
              { label: 'Upcoming', value: upcomingBooked.length, color: 'text-blue-400', bg: 'bg-blue-400/10 border-blue-400/20' },
              { label: "Today's Interviews", value: todayBooked.length, color: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/20' },
              { label: 'Past Completed', value: pastBooked.length, color: 'text-gray-400', bg: 'bg-zinc-800/40 border-zinc-700/40' },
            ].map(({ label, value, color, bg }) => (
              <div key={label} className={`rounded-xl border p-4 ${bg}`}>
                <div className={`text-2xl font-black ${color}`}>{value}</div>
                <div className="text-gray-400 text-xs mt-1 font-semibold uppercase tracking-wider">{label}</div>
              </div>
            ))}
          </div>

          <div className={cardClass}>
            {/* Header + Export */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-white font-bold flex items-center gap-2">
                  <CheckCheck size={18} className="text-emerald-400" /> Confirmed Candidates & Timetable
                </h2>
                <p className="text-gray-400 text-xs mt-0.5">All candidates who have selected an interview slot. View candidate info, Google Meet links, and export data.</p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => {
                    setShowCancelDateModal(true);
                    setCancelDateResult(null);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-red-950/30 hover:bg-red-950/60 border border-ted-red/30 text-red-300 hover:text-white rounded-lg text-sm font-semibold transition-colors"
                  id="iv-cancel-date-confirmed-tab-btn"
                  title="Cancel all interviews for a specific date and issue priority reschedule tokens">
                  <CalendarX size={14} className="text-ted-red" /> Cancel Date
                </button>

                <button
                  onClick={exportConfirmedCsv}
                  disabled={bookedCount === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-semibold transition-colors shadow-lg shadow-emerald-600/20"
                  id="iv-export-confirmed-btn">
                  <Download size={14} /> Export to CSV ({bookedCount})
                </button>
              </div>
            </div>

            {/* Filter pills + Search */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-5">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-800/60 border border-zinc-700/40 flex-wrap">
                {(['all', 'upcoming', 'today', 'tomorrow', 'past'] as const).map(f => (
                  <button key={f} onClick={() => setConfirmedFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all capitalize ${confirmedFilter === f ? 'bg-zinc-700 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
                    {f}
                  </button>
                ))}
              </div>

              <div className="relative flex-1 min-w-[200px]">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text" value={confirmedSearch}
                  onChange={e => setConfirmedSearch(e.target.value)}
                  placeholder="Search candidate name, email, phone, notes..."
                  className="w-full pl-8 pr-3 py-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg text-white text-sm placeholder:text-gray-600 outline-none focus:border-ted-red/40"
                  id="iv-confirmed-search" />
              </div>
            </div>

            {/* Confirmed List */}
            {loading ? (
              <div className="flex items-center justify-center py-16 gap-3 text-gray-500">
                <Loader2 size={18} className="animate-spin" /><span className="text-sm">Loading confirmed bookings...</span>
              </div>
            ) : filteredConfirmed.length === 0 ? (
              <div className="text-center py-14 text-gray-500">
                <Users size={32} className="mx-auto mb-3 opacity-30" />
                <p className="font-medium">{bookedCount === 0 ? 'No confirmed bookings yet.' : 'No bookings match your filter.'}</p>
                <p className="text-sm mt-1">{bookedCount === 0 ? 'Send interview invitations from the Invitees tab so candidates can book their time slots.' : 'Try changing your search or filter.'}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredConfirmed.map(slot => {
                  const tag = getRelativeTimeTag(slot.datetime);
                  const isCopied = copiedMeetId === slot.id;
                  const initials = (slot.booked_by_name || 'Candidate')
                    .split(/\s+/)
                    .slice(0, 2)
                    .map(p => p[0]?.toUpperCase() || '')
                    .join('');

                  return (
                    <div key={slot.id} className="p-4 rounded-xl border border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700/80 transition-all">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        {/* Candidate Identity */}
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-ted-red/15 border border-ted-red/30 text-ted-red font-bold text-sm flex items-center justify-center shrink-0">
                            {initials || 'TED'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-white font-bold text-sm truncate">{slot.booked_by_name || 'Candidate'}</h3>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${tag.color}`}>
                                {tag.text}
                              </span>
                              {slot.label && (
                                <span className="text-xs text-ted-red/80 font-medium">· {slot.label}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 flex-wrap text-xs text-gray-400 mt-1">
                              <span>{slot.booked_by_email || 'No email provided'}</span>
                              {slot.candidate_phone && (
                                <a href={`tel:${slot.candidate_phone}`} className="flex items-center gap-1 text-gray-400 hover:text-white transition-colors">
                                  <Phone size={10} /> {slot.candidate_phone}
                                </a>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Interview Time & Meet Details */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:gap-6">
                          <div>
                            <p className="text-white text-xs font-semibold">{formatLocal(slot.datetime, slot.duration_minutes)}</p>
                            <p className="text-gray-500 text-[11px] mt-0.5">Amman Time (UTC+3) · {slot.duration_minutes} min</p>
                          </div>

                          {/* Meet Link Pill */}
                          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-zinc-800/80 border border-zinc-700/60">
                            <a
                              href={slot.meet_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                              title="Join Google Meet">
                              <ExternalLink size={12} /> Join Meet
                            </a>
                            <button
                              onClick={() => handleCopyMeetLink(slot.id, slot.meet_link)}
                              className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-zinc-700 transition-colors"
                              title="Copy Google Meet Link">
                              {isCopied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                            </button>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center gap-1.5 self-end lg:self-center shrink-0">
                          <button
                            onClick={() => {
                              setRescheduleTarget(slot);
                              setRescheduleReason('');
                              setRescheduleAllow(true);
                              setRescheduleReopen(true);
                            }}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 text-xs font-semibold transition-all"
                            title="Reschedule candidate to a different time">
                            <RotateCcw size={12} /> Reschedule
                          </button>

                          <button
                            onClick={() => handleRemoveCandidate(slot, true)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white hover:bg-zinc-800 text-xs font-medium transition-all"
                            title="Remove candidate and make slot available again">
                            <UserX size={12} /> Free Slot
                          </button>

                          <button
                            onClick={() => {
                              setCancelTarget(slot);
                              setCancelReason('');
                              setCancelAllowReschedule(true);
                              setCancelReopenSlot(false);
                            }}
                            className="p-2 rounded-lg text-gray-500 hover:text-yellow-400 hover:bg-yellow-400/10 transition-all"
                            title="Cancel interview">
                            <XCircle size={14} />
                          </button>

                          <button
                            onClick={() => {
                              const d = new Date(slot.datetime);
                              const dateKey = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Amman' });
                              setCancelDateStr(dateKey);
                              setCancelDateResult(null);
                              setShowCancelDateModal(true);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 text-xs font-semibold transition-all"
                            title="Cancel all interviews scheduled on this same date">
                            <CalendarX size={12} /> Cancel Date
                          </button>

                          <button
                            onClick={() => handleDelete(slot)}
                            className="p-2 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-all"
                            title="Delete this booking">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Notes / Info from Candidate + Admin + Action row */}
                      <div className="mt-3 pt-2.5 border-t border-zinc-800/60 space-y-2">
                        {slot.candidate_notes && (
                          <div className="flex items-start gap-2 text-xs text-gray-400">
                            <MessageSquare size={12} className="text-ted-red shrink-0 mt-0.5" />
                            <p className="italic">Candidate: "{slot.candidate_notes}"</p>
                          </div>
                        )}
                        {slot.admin_notes && editingNotesSlotId !== slot.id && (
                          <div className="flex items-start gap-2 text-xs">
                            <NotebookPen size={12} className="text-amber-400 shrink-0 mt-0.5" />
                            <p className="text-amber-300/80 italic">Admin: "{slot.admin_notes}"</p>
                          </div>
                        )}
                        {/* Check-in, Resend, Notes, Outcome row */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            onClick={() => handleCheckIn(slot)}
                            disabled={checkinLoadingId === slot.id}
                            title={slot.checked_in ? 'Undo check-in' : 'Mark candidate as checked in'}
                            id={`iv-checkin-confirmed-${slot.id}`}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                              slot.checked_in
                                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                                : 'border border-zinc-700 text-gray-400 hover:text-emerald-400 hover:border-emerald-500/30'
                            }`}>
                            {checkinLoadingId === slot.id ? <Loader2 size={11} className="animate-spin" /> : <UserCheck size={11} />}
                            {slot.checked_in ? 'Checked In' : 'Check In'}
                          </button>
                          <button
                            onClick={() => handleResendConfirmation(slot.id)}
                            disabled={resendingId === slot.id}
                            title="Resend confirmation email with .ics calendar invite"
                            id={`iv-resend-confirmed-${slot.id}`}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-blue-400 hover:border-blue-500/30 text-xs font-semibold transition-all">
                            {resendingId === slot.id ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
                            Resend Email
                          </button>
                          <button
                            onClick={() => { setEditingNotesSlotId(slot.id); setEditingNotesValue(slot.admin_notes || ''); }}
                            title="Add or edit internal admin notes"
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-amber-400 hover:border-amber-500/30 text-xs font-semibold transition-all">
                            <NotebookPen size={11} /> Notes
                          </button>
                          {new Date(slot.datetime) <= new Date() && (
                            <span className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                              slot.interview_outcome === 'completed' ? 'text-cyan-400 border-cyan-400/30 bg-cyan-400/5' :
                              slot.interview_outcome === 'no_show' ? 'text-orange-400 border-orange-400/30 bg-orange-400/5' :
                              'text-gray-600 border-zinc-800'
                            }`}>
                              <ClipboardCheck size={11} />
                              {slot.interview_outcome === 'completed' ? 'Completed' :
                               slot.interview_outcome === 'no_show' ? 'No-Show' : 'Outcome Pending'}
                            </span>
                          )}
                        </div>
                        {/* Inline notes edit */}
                        {editingNotesSlotId === slot.id && (
                          <div className="flex items-end gap-2">
                            <textarea
                              value={editingNotesValue}
                              onChange={e => setEditingNotesValue(e.target.value)}
                              placeholder="Internal admin notes (not visible to candidate)"
                              rows={2} maxLength={2000}
                              className="flex-1 px-3 py-2 bg-zinc-800/60 border border-amber-500/30 rounded-lg text-white text-xs resize-none outline-none"
                              autoFocus />
                            <div className="flex flex-col gap-1">
                              <button onClick={() => handleSaveAdminNotes(slot.id, editingNotesValue)} disabled={notesSaving}
                                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50">
                                {notesSaving ? <Loader2 size={11} className="animate-spin" /> : 'Save'}
                              </button>
                              <button onClick={() => setEditingNotesSlotId(null)} className="px-3 py-1.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-xs">Cancel</button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* ── TAB 3: INVITEES ROSTER ── */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'invitees' && (
        <div className="space-y-6">
          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {([
              { label: 'Total Invited', value: invitees.length, color: 'text-blue-400', bg: 'bg-blue-400/10 border-blue-400/20' },
              { label: 'Pending', value: invitees.filter(i => i.invitee_status === 'pending').length, color: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/20' },
              { label: 'Booked', value: invitees.filter(i => i.invitee_status === 'booked').length, color: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/20' },
              { label: 'Expired', value: invitees.filter(i => i.invitee_status === 'expired').length, color: 'text-red-400', bg: 'bg-red-400/10 border-red-400/20' },
            ] as const).map(({ label, value, color, bg }) => (
              <div key={label} className={`rounded-xl border p-4 ${bg}`}>
                <div className={`text-2xl font-black ${color}`}>{value}</div>
                <div className="text-gray-400 text-xs mt-1 font-semibold uppercase tracking-wider">{label}</div>
              </div>
            ))}
          </div>

          {/* Controls row */}
          <div className={cardClass}>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
              <h2 className="text-white font-bold flex items-center gap-2">
                <Users size={16} className="text-blue-400" /> Invitation Roster
              </h2>
              <div className="flex items-center gap-2 flex-wrap">
                {selectedIds.size > 0 && (
                  <button
                    onClick={() => handleSendReminder([...selectedIds])}
                    disabled={reminderSending}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
                    id="iv-remind-selected-btn">
                    {reminderSending ? <><Loader2 size={13} className="animate-spin" /> Sending...</> : <><Bell size={13} /> Remind {selectedIds.size} Selected</>}
                  </button>
                )}

                {/* Send ALL Pending Reminders button */}
                {invitees.filter(i => i.invitee_status === 'pending').length > 0 && (
                  <button
                    onClick={handleSendAllPendingReminders}
                    disabled={sendAllPending || reminderSending}
                    className="flex items-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 border border-amber-500/20"
                    id="iv-remind-all-pending-btn"
                    title="Send reminder to all pending invitees at once">
                    {sendAllPending ? <><Loader2 size={13} className="animate-spin" /> Sending All...</> : <><Send size={13} className="text-amber-400" /> Remind All ({invitees.filter(i => i.invitee_status === 'pending').length} pending)</>}
                  </button>
                )}

                {/* Send-all results */}
                {sendAllResults && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs">
                    <CheckCircle size={12} className="text-emerald-400" />
                    <span className="text-emerald-300 font-semibold">{sendAllResults.sent} sent</span>
                    {sendAllResults.failed > 0 && <span className="text-red-400">{sendAllResults.failed} failed</span>}
                    <button onClick={() => setSendAllResults(null)} className="text-gray-500 hover:text-gray-300 ml-1"><X size={11} /></button>
                  </div>
                )}

                <button
                  onClick={exportInviteesCsv}
                  disabled={invitees.length === 0}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-700 text-gray-300 hover:text-white hover:border-zinc-500 text-sm transition-colors"
                  id="iv-export-invitees-btn">
                  <Download size={13} /> Export CSV
                </button>

                <button
                  onClick={fetchInvitees}
                  disabled={inviteesLoading}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-sm transition-colors">
                  <RefreshCw size={13} className={inviteesLoading ? 'animate-spin' : ''} /> Refresh
                </button>
              </div>
            </div>

            {/* Filter + Search */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-5">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-800/60 border border-zinc-700/40 flex-wrap">
                {(['all', 'pending', 'booked', 'expired', 'revoked'] as const).map(f => (
                  <button key={f} onClick={() => setInviteesFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all capitalize ${inviteesFilter === f ? 'bg-zinc-700 text-white' : 'text-gray-400 hover:text-gray-200'}`}>
                    {f}
                  </button>
                ))}
              </div>
              <div className="relative flex-1 min-w-[200px]">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text" value={inviteesSearch}
                  onChange={e => setInviteesSearch(e.target.value)}
                  placeholder="Search name or email..."
                  className="w-full pl-8 pr-3 py-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg text-white text-sm placeholder:text-gray-600 outline-none focus:border-ted-red/40"
                  id="iv-invitee-search" />
              </div>
              {pendingInvitees.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllPending}
                  className="md:hidden min-h-11 w-full rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs font-bold text-amber-300">
                  {allPendingSelected ? 'Clear pending selection' : `Select all ${pendingInvitees.length} pending invitees`}
                </button>
              )}
            </div>

            {/* Reminder results notification */}
            {reminderResults && (
              <div className="mb-5 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5">
                <div className="flex items-center gap-3 flex-wrap mb-3">
                  <span className="flex items-center gap-1.5 text-amber-400 text-xs font-bold"><Bell size={12} /> Reminder Sent</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 text-xs font-bold">{reminderResults.sent} sent</span>
                  {reminderResults.skipped > 0 && <span className="px-2 py-0.5 rounded-full bg-zinc-700/40 text-gray-400 text-xs font-bold">{reminderResults.skipped} skipped</span>}
                  {reminderResults.failed > 0 && <span className="px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/20 text-red-400 text-xs font-bold">{reminderResults.failed} failed</span>}
                  <button onClick={() => setReminderResults(null)} className="ml-auto text-gray-600 hover:text-gray-400"><X size={13} /></button>
                </div>
                <div className="max-h-40 overflow-y-auto divide-y divide-zinc-800/50 rounded-lg border border-zinc-800">
                  {reminderResults.results.map((r, i) => (
                    <div key={i} className="flex items-center justify-between px-3 py-2">
                      <div><p className="text-white text-xs font-medium">{r.name || r.email}</p>{r.email && <p className="text-gray-600 text-[11px]">{r.email}</p>}</div>
                      <div className="flex items-center gap-2">
                        {r.status === 'sent' && <CheckCircle size={13} className="text-emerald-400" />}
                        {r.status === 'skipped' && <span className="text-gray-500 text-[11px]">{r.reason}</span>}
                        {r.status === 'failed' && <><AlertCircle size={13} className="text-red-400" />{r.reason && <span className="text-red-400/70 text-[11px]">{r.reason}</span>}</>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Invitees Table */}
            {inviteesLoading ? (
              <div className="flex items-center justify-center py-16 gap-3 text-gray-500">
                <Loader2 size={18} className="animate-spin" /><span className="text-sm">Loading invitees...</span>
              </div>
            ) : filteredInvitees.length === 0 ? (
              <div className="text-center py-14 text-gray-500">
                <Users size={32} className="mx-auto mb-3 opacity-30" />
                <p className="font-medium">{invitees.length === 0 ? 'No invitations sent yet.' : 'No matching invitees.'}</p>
                <p className="text-sm mt-1">{invitees.length === 0 ? 'Use the Bulk Invite section above to send Phase 2 invitations.' : 'Try adjusting your search or filter.'}</p>
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-800 overflow-hidden">
                <div className="hidden md:grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_7rem_7rem_5rem_3rem] items-center px-4 py-2.5 bg-zinc-800/60 border-b border-zinc-800 gap-3">
                  <div>
                    <input type="checkbox"
                      checked={allPendingSelected}
                      onChange={toggleAllPending}
                      className="w-4 h-4 accent-amber-500 cursor-pointer"
                      title="Select all pending"
                      id="iv-select-all-pending" />
                  </div>
                  <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Name</div>
                  <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Email</div>
                  <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Code</div>
                  <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Invited</div>
                  <div className="text-gray-400 text-xs font-bold uppercase tracking-wider">Status</div>
                  <div />
                </div>
                <div className="divide-y divide-zinc-800/60 max-h-[520px] overflow-y-auto">
                  {filteredInvitees.map(inv => {
                    const isPending = inv.invitee_status === 'pending';
                    const isSelected = selectedIds.has(inv.id);
                    const statusBadge: Record<string, string> = {
                      pending: 'bg-amber-500/15 text-amber-400 border-amber-400/20',
                      booked: 'bg-emerald-500/15 text-emerald-400 border-emerald-400/20',
                      expired: 'bg-red-500/10 text-red-400 border-red-400/20',
                      revoked: 'bg-zinc-700/40 text-gray-400 border-zinc-600/30',
                    };
                    const reminderCount = (inv.metadata?.reminder_count as number) || 0;
                    const lastReminder = inv.metadata?.last_reminder_at as string | undefined;

                    return (
                      <div
                        key={inv.id}
                        className={`grid grid-cols-[2rem_minmax(0,1fr)_3rem] md:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_7rem_7rem_5rem_3rem] items-start md:items-center px-3 sm:px-4 py-3 gap-3 transition-colors ${
                          isSelected ? 'bg-amber-500/5' : 'hover:bg-zinc-800/30'
                        }`}>
                        <div>
                          {isPending ? (
                            <input type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelect(inv.id)}
                              className="w-4 h-4 accent-amber-500 cursor-pointer"
                              id={`iv-chk-${inv.id}`} />
                          ) : <div className="w-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-white text-sm font-medium truncate">{inv.invitee_name || <span className="text-gray-600 italic">Unknown</span>}</p>
                          {reminderCount > 0 && (
                            <p className="text-amber-500/80 text-[10px] flex items-center gap-1 mt-0.5">
                              <Bell size={9} /> {reminderCount} reminder{reminderCount > 1 ? 's' : ''} sent
                              {lastReminder && <span className="text-gray-500">· {new Date(lastReminder).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
                            </p>
                          )}
                          <div className="md:hidden mt-2 space-y-1.5">
                            <p className="text-gray-400 text-xs break-all">{inv.invitee_email || 'No email'}</p>
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <code className="text-ted-red font-mono font-bold bg-ted-red/5 border border-ted-red/15 px-2 py-0.5 rounded">...{inv.token_last4}</code>
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${statusBadge[inv.invitee_status] || ''}`}>{inv.invitee_status}</span>
                              <span className="text-gray-500">{new Date(inv.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                            </div>
                          </div>
                        </div>
                        <div className="hidden md:block min-w-0">
                          <p className="text-gray-400 text-xs truncate">{inv.invitee_email || <span className="text-gray-600 italic">No email</span>}</p>
                        </div>
                        <div className="hidden md:block">
                          <code
                            className="text-ted-red font-mono text-xs font-bold bg-ted-red/5 border border-ted-red/15 px-2 py-0.5 rounded"
                            title={`Secure token ending in ${inv.token_last4}`}>
                            ...{inv.token_last4}
                          </code>
                        </div>
                        <div className="hidden md:block text-gray-400 text-xs">
                          {new Date(inv.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                        <div className="hidden md:block">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border capitalize ${statusBadge[inv.invitee_status] || ''}`}>
                            {inv.invitee_status}
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-1">
                          {isPending && (
                            <button
                              onClick={() => handleSendReminder([inv.id])}
                              disabled={reminderSending}
                              className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-amber-500/70 hover:text-amber-400 hover:bg-amber-500/10 transition-all"
                              title="Send reminder email"
                              id={`iv-remind-${inv.id}`}>
                              <Bell size={13} />
                            </button>
                          )}
                          {(isPending || inv.invitee_status === 'expired') && (
                            <button
                              onClick={() => handleRevokeInvitation(inv)}
                              disabled={revokingId === inv.id}
                              className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-400/10 transition-all"
                              title="Revoke invitation"
                              id={`iv-revoke-${inv.id}`}>
                              {revokingId === inv.id ? <Loader2 size={12} className="animate-spin" /> : <Ban size={12} />}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 4: FINAL RECRUITMENT DECISIONS ── */}
      {activeTab === 'decisions' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4"><p className="max-w-2xl text-sm text-gray-400">Approval prepares a secure organizer code and queues one welcome email with the registration link. Existing invitations are reused; repeat saves do not send duplicate messages.</p><Link to="/admin/team-onboarding" className="rounded-lg bg-ted-red px-4 py-3 text-sm font-bold text-white">Track team onboarding →</Link></div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              ['Candidates',candidates.length,'text-blue-400'],
              ['Completed',candidates.filter(c=>c.meeting_status==='completed').length,'text-cyan-400'],
              ['Not Scheduled',candidates.filter(c=>c.meeting_status==='not_scheduled').length,'text-amber-400'],
              ['Approved',candidates.filter(c=>c.decision_status==='approved').length,'text-emerald-400'],
              ['Refused',candidates.filter(c=>c.decision_status==='refused').length,'text-red-400'],
            ].map(([label,value,color]) => <div key={String(label)} className={cardClass}><div className={`text-2xl font-black ${color}`}>{value}</div><div className="mt-1 text-[11px] uppercase tracking-wider font-bold text-gray-500">{label}</div></div>)}
          </div>

          <div className={cardClass}>
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div><h2 className="text-white font-bold flex items-center gap-2"><Sparkles size={17} className="text-violet-400" /> Recruitment Round</h2><p className="text-gray-500 text-xs mt-1">Keep each interview period separate so exports, decisions, and emails never mix across recruitment rounds.</p></div>
              <div className="flex gap-2 w-full sm:w-auto">
                <input value={newRoundName} onChange={e=>setNewRoundName(e.target.value)} placeholder="e.g. Marketing Team · October 2026" className={`${inputClass} sm:w-72`} maxLength={120} />
                <button onClick={createInterviewRound} disabled={creatingRound || !newRoundName.trim()} className="px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-lg text-sm font-bold whitespace-nowrap">{creatingRound ? 'Creating…' : 'New Round'}</button>
              </div>
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
              <div><h2 className="text-white font-bold flex items-center gap-2"><FileSpreadsheet size={17} className="text-emerald-400" /> Export, Review & Re-upload</h2><p className="text-gray-500 text-xs mt-1">Export the roster, fill the Decision column with Approved, Refused, or Pending, then upload it here. Email and Decision Notes are supported.</p></div>
              <div className="flex gap-2 flex-wrap">
                <button onClick={()=>exportCandidatesCsv('scheduled')} className="px-3 py-2 border border-emerald-500/30 text-emerald-400 rounded-lg text-xs font-bold hover:bg-emerald-500/10"><Download size={12} className="inline mr-1" /> Scheduled</button>
                <button onClick={()=>exportCandidatesCsv('not_scheduled')} className="px-3 py-2 border border-amber-500/30 text-amber-400 rounded-lg text-xs font-bold hover:bg-amber-500/10"><Download size={12} className="inline mr-1" /> Not Scheduled</button>
                <button onClick={()=>exportCandidatesCsv('all')} className="px-3 py-2 border border-zinc-600 text-gray-300 rounded-lg text-xs font-bold hover:bg-zinc-800"><Download size={12} className="inline mr-1" /> Full Roster</button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <div onClick={()=>decisionFileRef.current?.click()} className={`flex-1 px-4 py-3 rounded-lg border-2 border-dashed cursor-pointer ${decisionFile ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-zinc-700 bg-zinc-800/30'}`}>
                <input ref={decisionFileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e=>setDecisionFile(e.target.files?.[0] || null)} />
                <span className="text-sm text-gray-300">{decisionFile ? decisionFile.name : 'Select completed decision spreadsheet (.xlsx or .csv)'}</span>
              </div>
              <button onClick={importCandidateDecisions} disabled={!decisionFile || decisionImporting} className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-bold">{decisionImporting ? 'Validating & queueing…' : 'Apply Decisions & Send Emails'}</button>
            </div>
            <p className="text-amber-300/80 text-xs mt-3">The whole file is validated before any decision changes. Duplicate emails, unknown candidates, or invalid values stop the import. New approvals include organizer registration access in one welcome email. Refused messages are queued separately; unchanged decisions do not send duplicate messages.</p>
          </div>

          <div className={cardClass}>
            <div className="flex flex-col sm:flex-row gap-3 mb-5">
              <div className="flex gap-1 p-1 bg-zinc-800/70 border border-zinc-700/50 rounded-xl flex-wrap">
                {(['all','not_scheduled','upcoming','completed','pending','approved','refused'] as const).map(filter=><button key={filter} onClick={()=>setDecisionFilter(filter)} className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${decisionFilter===filter ? 'bg-violet-600 text-white' : 'text-gray-400 hover:text-white'}`}>{filter.replace('_',' ')}</button>)}
              </div>
              <div className="relative flex-1"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" /><input value={decisionSearch} onChange={e=>setDecisionSearch(e.target.value)} placeholder="Search candidate name or email…" className="w-full pl-8 pr-3 py-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg text-white text-sm outline-none focus:border-violet-500/50" /></div>
            </div>
            {candidatesLoading ? <div className="py-16 flex justify-center text-gray-500 gap-2"><Loader2 className="animate-spin" size={18} /> Loading candidates…</div> : filteredCandidates.length===0 ? <div className="py-16 text-center text-gray-500"><Users size={30} className="mx-auto mb-2 opacity-30" />No candidates match this view.</div> : (
              <div className="space-y-3">
                {filteredCandidates.map(candidate=>{
                  const draft=decisionDrafts[candidate.id] || { status:candidate.decision_status,notes:candidate.decision_notes || '' };
                  const meetingLabels=candidate.meeting ? getSlotDateTimeLabels(candidate.meeting.datetime,candidate.meeting.duration_minutes) : null;
                  const changed=draft.status!==candidate.decision_status || draft.notes!==(candidate.decision_notes || '');
                  return <div key={candidate.id} className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/60">
                    <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_.8fr_1fr_auto] gap-4 items-center">
                      <div className="min-w-0"><p className="text-white font-bold truncate">{candidate.name}</p><p className="text-gray-500 text-xs truncate">{candidate.email}</p>{meetingLabels && <p className="text-cyan-400/80 text-[11px] mt-1">{meetingLabels.dateStr} · {meetingLabels.timeStr}</p>}</div>
                      <div><span className={`px-2 py-1 rounded-full border text-[10px] font-bold uppercase ${candidate.meeting_status==='completed' ? 'text-cyan-400 border-cyan-500/20 bg-cyan-500/10' : candidate.meeting_status==='not_scheduled' ? 'text-amber-400 border-amber-500/20 bg-amber-500/10' : 'text-gray-300 border-zinc-700 bg-zinc-800'}`}>{candidate.meeting_status.replace('_',' ')}</span><p className="text-[10px] text-gray-500 mt-2">Email: {candidate.notification_status.replace('_',' ')}</p></div>
                      <div className="space-y-2"><select value={draft.status} onChange={e=>setDecisionDrafts(prev=>({ ...prev,[candidate.id]:{ ...draft,status:e.target.value as typeof draft.status } }))} className={inputClass}><option value="pending">Pending decision</option><option value="approved">Approved — welcome + registration</option><option value="refused">Refused — send regret</option></select><input value={draft.notes} onChange={e=>setDecisionDrafts(prev=>({ ...prev,[candidate.id]:{ ...draft,notes:e.target.value } }))} placeholder="Private decision notes (optional)" maxLength={1000} className={inputClass} /></div>
                      <button onClick={()=>saveCandidateDecision(candidate)} disabled={!changed || decisionSavingId===candidate.id} className="px-4 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white rounded-lg text-xs font-bold whitespace-nowrap">{decisionSavingId===candidate.id ? 'Saving…' : draft.status==='approved' ? 'Save & Welcome' : draft.status==='refused' ? 'Save & Notify' : 'Save Pending'}</button>
                    </div>
                  </div>;
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 5: CALENDAR VIEW ── */}
      {activeTab === 'calendar' && (() => {
        // Group booked slots by date
        const bookedByDate = slots
          .filter(s => s.status === 'booked')
          .reduce<Record<string, Slot[]>>((acc, slot) => {
            const dateKey = new Date(slot.datetime).toLocaleDateString('en-CA', { timeZone: 'Asia/Amman' });
            if (!acc[dateKey]) acc[dateKey] = [];
            acc[dateKey].push(slot);
            return acc;
          }, {});
        const sortedDates = Object.keys(bookedByDate).sort();
        const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Amman' });

        return (
          <div className="space-y-4">
            <div className={cardClass}>
              <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                <div>
                  <h2 className="text-white font-bold flex items-center gap-2"><CalendarDays size={18} className="text-blue-400" /> Calendar View</h2>
                  <p className="text-gray-400 text-xs mt-0.5">Timeline of all booked interview sessions, grouped by date.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 text-xs text-gray-400">
                    <span className="w-3 h-3 rounded-full bg-cyan-400/40 border border-cyan-400/60 inline-block" /> Completed
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-gray-400">
                    <span className="w-3 h-3 rounded-full bg-orange-400/40 border border-orange-400/60 inline-block" /> No-Show
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-gray-400">
                    <span className="w-3 h-3 rounded-full bg-emerald-400/40 border border-emerald-400/60 inline-block" /> Upcoming
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-gray-400">
                    <span className="w-3 h-3 rounded-full bg-ted-red/40 border border-ted-red/60 inline-block" /> Today
                  </span>
                </div>
              </div>

              {sortedDates.length === 0 ? (
                <div className="py-16 text-center text-gray-500">
                  <CalendarDays size={32} className="mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No booked interviews yet.</p>
                  <p className="text-sm mt-1">Confirmed bookings will appear here as a timeline.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {sortedDates.map(dateKey => {
                    const daySlots = bookedByDate[dateKey].sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());
                    const isToday = dateKey === today;
                    const isPast = dateKey < today;
                    const dayLabel = new Date(daySlots[0].datetime).toLocaleDateString('en-US', {
                      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Asia/Amman',
                    });
                    const completedCount = daySlots.filter(s => s.interview_outcome === 'completed').length;
                    const noShowCount = daySlots.filter(s => s.interview_outcome === 'no_show').length;

                    return (
                      <div key={dateKey}>
                        {/* Day Header */}
                        <div className={`flex items-center gap-3 mb-3 pb-2 border-b ${
                          isToday ? 'border-ted-red/50' : isPast ? 'border-zinc-800' : 'border-zinc-700/50'
                        }`}>
                          <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                            isToday ? 'bg-ted-red animate-pulse' : isPast ? 'bg-zinc-600' : 'bg-emerald-400'
                          }`} />
                          <h3 className={`font-bold text-sm ${
                            isToday ? 'text-ted-red' : isPast ? 'text-gray-500' : 'text-white'
                          }`}>
                            {isToday ? 'Today — ' : ''}{dayLabel}
                          </h3>
                          <div className="flex items-center gap-1.5 ml-auto">
                            <span className="text-xs text-gray-400 font-medium">{daySlots.length} interviews</span>
                            {completedCount > 0 && <span className="px-2 py-0.5 rounded-full bg-cyan-400/10 border border-cyan-400/20 text-cyan-400 text-[10px] font-bold">{completedCount} done</span>}
                            {noShowCount > 0 && <span className="px-2 py-0.5 rounded-full bg-orange-400/10 border border-orange-400/20 text-orange-400 text-[10px] font-bold">{noShowCount} no-show</span>}
                          </div>
                        </div>

                        {/* Slots Timeline */}
                        <div className="space-y-2 pl-4 border-l-2 border-zinc-800/60">
                          {daySlots.map(slot => {
                            const { timeStr } = getSlotDateTimeLabels(slot.datetime, slot.duration_minutes);
                            const outcomeColor = slot.interview_outcome === 'completed'
                              ? 'border-l-cyan-400 bg-cyan-400/5'
                              : slot.interview_outcome === 'no_show'
                              ? 'border-l-orange-400 bg-orange-400/5'
                              : isToday ? 'border-l-ted-red bg-ted-red/5'
                              : isPast ? 'border-l-zinc-700 bg-zinc-900/20'
                              : 'border-l-emerald-400/60 bg-emerald-400/5';

                            return (
                              <div key={slot.id} className={`relative flex items-start gap-3 p-3 rounded-r-xl border border-zinc-800/60 border-l-2 ${outcomeColor} hover:border-zinc-700/80 transition-all`}>
                                <div className="shrink-0 text-right w-[90px]">
                                  <p className="text-white text-xs font-bold">{timeStr.split('\u2013')[0].trim()}</p>
                                  <p className="text-gray-500 text-[10px]">{slot.duration_minutes} min</p>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="text-white text-sm font-semibold">{slot.booked_by_name || 'Candidate'}</p>
                                    {slot.checked_in && <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">Checked In</span>}
                                    {slot.label && <span className="text-[10px] text-ted-red/80 font-medium">{slot.label}</span>}
                                  </div>
                                  <p className="text-gray-400 text-xs">{slot.booked_by_email}</p>
                                  {slot.admin_notes && (
                                    <p className="text-amber-400/70 text-[11px] mt-1 italic flex items-center gap-1">
                                      <NotebookPen size={10} /> {slot.admin_notes}
                                    </p>
                                  )}
                                </div>
                                <div className="shrink-0">
                                  {slot.interview_outcome === 'completed' && <ClipboardCheck size={14} className="text-cyan-400" />}
                                  {slot.interview_outcome === 'no_show' && <UserX size={14} className="text-orange-400" />}
                                  {slot.checked_in && slot.interview_outcome !== 'completed' && slot.interview_outcome !== 'no_show' && <UserCheck size={14} className="text-emerald-400" />}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ─────────────────────────────────────────────────────────── */}
      {/* ── MODALS ── */}
      {/* ─────────────────────────────────────────────────────────── */}

      {/* Edit Slot Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setEditTarget(null); }}>
          <div className="bg-zinc-900 border border-blue-500/30 rounded-2xl p-4 sm:p-6 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-white font-bold flex items-center gap-2"><Edit3 size={16} className="text-blue-400" /> Edit Interview Slot</h3>
              <button onClick={() => setEditTarget(null)} className="text-gray-500 hover:text-white"><X size={18} /></button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">Date <span className="text-ted-red">*</span></label>
                  <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)}
                    className="w-full px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-lg text-white text-sm outline-none focus:border-blue-500/50" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">Time (Amman UTC+3) <span className="text-ted-red">*</span></label>
                  <input type="time" value={editTime} onChange={e => setEditTime(e.target.value)}
                    className="w-full px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-lg text-white text-sm outline-none focus:border-blue-500/50" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">Duration (minutes)</label>
                <select value={editDuration} onChange={e => setEditDuration(Number(e.target.value))}
                  className="w-full px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-lg text-white text-sm outline-none focus:border-blue-500/50">
                  {[5,10,15,20,30,45,60].map(d => <option key={d} value={d}>{d} minutes</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">Google Meet Link</label>
                <input type="url" value={editMeetLink} onChange={e => setEditMeetLink(e.target.value)}
                  placeholder="https://meet.google.com/... (leave blank to keep current)"
                  className="w-full px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-lg text-white text-sm outline-none focus:border-blue-500/50 placeholder:text-gray-600" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">Label (optional)</label>
                <input type="text" value={editLabel} onChange={e => setEditLabel(e.target.value)}
                  placeholder="e.g. Design Team Round"
                  maxLength={100}
                  className="w-full px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/60 rounded-lg text-white text-sm outline-none focus:border-blue-500/50 placeholder:text-gray-600" />
              </div>
              {editTarget.status === 'booked' && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
                  This slot is booked by <strong>{editTarget.booked_by_name}</strong>. Editing will update the time but will NOT automatically resend the confirmation email. Use the Resend Email button afterward.
                </div>
              )}
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={handleEditSlot} disabled={editSaving || !editDate || !editTime}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
                {editSaving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : <><Edit3 size={14} /> Save Changes</>}
              </button>
              <button onClick={() => setEditTarget(null)} className="px-4 py-2.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-sm transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setCancelTarget(null); }}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-6 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-bold">Cancel Interview Slot</h3>
              <button onClick={() => setCancelTarget(null)} className="text-gray-500 hover:text-white"><X size={18} /></button>
            </div>
            <p className="text-gray-400 text-sm mb-2">Slot: <strong className="text-white">{formatLocal(cancelTarget.datetime, cancelTarget.duration_minutes)}</strong></p>
            {cancelTarget.booked_by_name && (
              <p className="text-gray-400 text-sm mb-4">Candidate: <strong className="text-white">{cancelTarget.booked_by_name}</strong> ({cancelTarget.booked_by_email})</p>
            )}

            {cancelTarget.status === 'booked' && (
              <div className="mb-4 space-y-2 p-3 bg-zinc-800/40 rounded-xl border border-zinc-700/50">
                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cancelAllowReschedule}
                    onChange={e => setCancelAllowReschedule(e.target.checked)}
                    className="w-4 h-4 accent-ted-red cursor-pointer" />
                  Allow candidate to reschedule (Reactivate token & email them available slots)
                </label>
                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cancelReopenSlot}
                    onChange={e => setCancelReopenSlot(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 cursor-pointer" />
                  Re-open this slot for other candidates (make available again)
                </label>
              </div>
            )}

            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">Cancellation Reason (optional)</label>
              <textarea value={cancelReason} onChange={e => setCancelReason(e.target.value)} rows={3}
                placeholder="e.g. Schedule conflict — please pick a new slot."
                className="w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-white text-sm placeholder:text-gray-600 outline-none focus:border-ted-red/50 resize-none" />
            </div>
            <div className="flex gap-3">
              <button onClick={handleCancel} disabled={cancelling}
                className="flex-1 py-2.5 bg-ted-red hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
                {cancelling ? <><Loader2 size={14} className="animate-spin" /> Cancelling...</> : <><XCircle size={14} /> Confirm Cancel</>}
              </button>
              <button onClick={() => setCancelTarget(null)} className="px-4 py-2.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-sm transition-colors">Back</button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Candidate Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setRescheduleTarget(null); }}>
          <div className="bg-zinc-900 border border-amber-500/30 rounded-2xl p-4 sm:p-6 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-bold flex items-center gap-2">
                <RotateCcw size={16} className="text-amber-400" /> Reschedule Candidate
              </h3>
              <button onClick={() => setRescheduleTarget(null)} className="text-gray-500 hover:text-white"><X size={18} /></button>
            </div>
            <p className="text-gray-400 text-sm mb-1">Candidate: <strong className="text-white">{rescheduleTarget.booked_by_name}</strong></p>
            <p className="text-gray-400 text-xs mb-3">Email: {rescheduleTarget.booked_by_email}</p>
            <p className="text-gray-400 text-xs mb-4">Current Time: <strong className="text-gray-300">{formatLocal(rescheduleTarget.datetime, rescheduleTarget.duration_minutes)}</strong></p>

            <div className="mb-4 space-y-2.5 p-3 bg-zinc-800/60 rounded-xl border border-zinc-700/60">
              <label className="flex items-center gap-2 text-xs text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rescheduleAllow}
                  onChange={e => setRescheduleAllow(e.target.checked)}
                  className="w-4 h-4 accent-amber-500 cursor-pointer" />
                Reactivate invitation code and send reschedule email
              </label>
              <label className="flex items-center gap-2 text-xs text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rescheduleReopen}
                  onChange={e => setRescheduleReopen(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 cursor-pointer" />
                Make this current slot available again for others
              </label>
            </div>

            <div className="mb-4">
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">Note to candidate (optional)</label>
              <textarea value={rescheduleReason} onChange={e => setRescheduleReason(e.target.value)} rows={2}
                placeholder="e.g. Schedule adjustment — please pick any other available slot."
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white text-sm placeholder:text-gray-600 outline-none focus:border-amber-500/50 resize-none" />
            </div>

            <div className="flex gap-3">
              <button onClick={handleConfirmReschedule} disabled={rescheduling}
                className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 shadow-lg shadow-amber-600/20">
                {rescheduling ? <><Loader2 size={14} className="animate-spin" /> Processing...</> : <><RotateCcw size={14} /> Confirm Reschedule</>}
              </button>
              <button onClick={() => setRescheduleTarget(null)} className="px-4 py-2.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-sm transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Force Delete Booked Slot Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setDeleteTarget(null); }}>
          <div className="bg-zinc-900 border border-red-500/30 rounded-2xl p-4 sm:p-6 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-bold flex items-center gap-2">
                <Trash2 size={16} className="text-ted-red" /> Delete Booked Slot
              </h3>
              <button onClick={() => setDeleteTarget(null)} className="text-gray-500 hover:text-white"><X size={18} /></button>
            </div>
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl mb-4 text-xs text-red-300">
              ⚠️ This slot is currently booked by <strong>{deleteTarget.booked_by_name}</strong> ({deleteTarget.booked_by_email}).
            </div>
            <p className="text-gray-400 text-xs mb-4">Slot Time: <strong className="text-white">{formatLocal(deleteTarget.datetime, deleteTarget.duration_minutes)}</strong></p>

            <div className="mb-5 p-3 bg-zinc-800/60 rounded-xl border border-zinc-700/60">
              <label className="flex items-center gap-2 text-xs text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteAllowReschedule}
                  onChange={e => setDeleteAllowReschedule(e.target.checked)}
                  className="w-4 h-4 accent-ted-red cursor-pointer" />
                Allow candidate to reschedule (Send them an active code and re-invitation email)
              </label>
            </div>

            <div className="flex gap-3">
              <button onClick={handleConfirmForceDelete} disabled={deleting}
                className="flex-1 py-2.5 bg-ted-red hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 shadow-lg shadow-ted-red/20">
                {deleting ? <><Loader2 size={14} className="animate-spin" /> Deleting...</> : <><Trash2 size={14} /> Confirm & Delete Slot</>}
              </button>
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2.5 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-sm transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Cancel Date Schedule Modal ── */}
      {showCancelDateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={e => {
            if (e.target === e.currentTarget && !cancelDateProcessing) {
              setShowCancelDateModal(false);
            }
          }}>
          <div className="bg-zinc-900 border border-red-500/40 rounded-2xl p-4 sm:p-6 max-w-xl w-full max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-2xl space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-ted-red/15 border border-ted-red/30 flex items-center justify-center text-ted-red shrink-0">
                  <CalendarX size={20} />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg flex items-center gap-2">
                    Cancel Date Schedule
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-ted-red/20 text-ted-red border border-ted-red/40">
                      Bulk Action
                    </span>
                  </h3>
                  <p className="text-gray-400 text-xs mt-0.5">
                    Cancel all interviews for a specific date, notify candidates with sincere apologies, and issue priority reschedule tokens.
                  </p>
                </div>
              </div>
              <button
                onClick={() => { if (!cancelDateProcessing) setShowCancelDateModal(false); }}
                disabled={cancelDateProcessing}
                className="text-gray-500 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-colors disabled:opacity-50">
                <X size={18} />
              </button>
            </div>

            {/* Results View (if executed) */}
            {cancelDateResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <CheckCircle size={16} /> Date Schedule Successfully Updated
                  </div>
                  <p className="text-xs text-emerald-400/90 mt-1">
                    Processed date <strong>{cancelDateResult.date}</strong>: {cancelDateResult.bookedCancelled} booked interview(s) cancelled, {cancelDateResult.emailsSent} apology email(s) sent with priority tokens.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-3 bg-zinc-800/60 rounded-xl border border-zinc-700/50">
                    <div className="text-lg font-black text-white">{cancelDateResult.bookedCancelled}</div>
                    <div className="text-[10px] font-semibold text-gray-400 uppercase">Booked Cancelled</div>
                  </div>
                  <div className="p-3 bg-zinc-800/60 rounded-xl border border-zinc-700/50">
                    <div className="text-lg font-black text-emerald-400">{cancelDateResult.emailsSent}</div>
                    <div className="text-[10px] font-semibold text-gray-400 uppercase">Emails Delivered</div>
                  </div>
                  <div className="p-3 bg-zinc-800/60 rounded-xl border border-zinc-700/50">
                    <div className="text-lg font-black text-blue-400">{cancelDateResult.unbookedCancelled}</div>
                    <div className="text-[10px] font-semibold text-gray-400 uppercase">Slots Closed</div>
                  </div>
                </div>

                {cancelDateResult.results.length > 0 && (
                  <div className="border border-zinc-800 rounded-xl overflow-hidden">
                    <div className="px-3 py-2 bg-zinc-800/80 text-xs font-bold text-gray-300 uppercase tracking-wider">
                      Affected Candidates &amp; Token Status
                    </div>
                    <div className="divide-y divide-zinc-800/60 max-h-48 overflow-y-auto">
                      {cancelDateResult.results.map((r, i) => (
                        <div key={i} className="p-2.5 text-xs flex items-center justify-between gap-3 bg-zinc-900/40">
                          <div>
                            <div className="font-semibold text-white">{r.candidateName}</div>
                            <div className="text-gray-400 text-[11px]">{r.candidateEmail}</div>
                          </div>
                          <div className="text-right">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.status === 'sent' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' :
                              r.status === 'failed' ? 'bg-red-500/15 text-red-400 border border-red-500/30' :
                              'bg-zinc-700 text-gray-300'
                            }`}>
                              {r.status === 'sent' ? 'Email Sent' : r.status === 'failed' ? 'Email Failed' : 'Skipped'}
                            </span>
                            {r.tokenCode && (
                              <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                                Token: <strong className="text-white">{r.tokenCode}</strong>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => {
                      setShowCancelDateModal(false);
                      setCancelDateResult(null);
                    }}
                    className="px-5 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-semibold transition-colors">
                    Done &amp; Close
                  </button>
                </div>
              </div>
            ) : (
              /* Configuration & Confirmation Form */
              <div className="space-y-4">
                {/* Date Selection */}
                <div>
                  <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">
                    1. Select Interview Date to Cancel (Amman Time UTC+3)
                  </label>

                  {/* Quick date pills */}
                  {datesWithSlots.length > 0 && (
                    <div className="mb-2 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-gray-500 mr-1">Quick pick:</span>
                      {datesWithSlots.map(([dStr, counts]) => (
                        <button
                          key={dStr}
                          type="button"
                          onClick={() => setCancelDateStr(dStr)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border ${
                            cancelDateStr === dStr
                              ? 'bg-ted-red text-white border-ted-red shadow-sm'
                              : 'bg-zinc-800/80 text-gray-300 border-zinc-700/60 hover:border-zinc-500'
                          }`}>
                          {dStr}
                          {counts.booked > 0 && (
                            <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-black/40 text-[10px] font-bold text-ted-red">
                              {counts.booked} booked
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    type="date"
                    value={cancelDateStr}
                    onChange={e => setCancelDateStr(e.target.value)}
                    className={inputClass}
                    id="iv-cancel-date-input"
                  />
                </div>

                {/* Selected Date Summary */}
                {cancelDateStr && selectedDateBreakdown && (
                  <div className="p-3.5 rounded-xl bg-zinc-800/50 border border-zinc-700/60 space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-gray-300">Slots on {cancelDateStr}:</span>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-zinc-700 text-gray-200">
                          {selectedDateBreakdown.total} Total
                        </span>
                        <span className="px-2 py-0.5 rounded bg-ted-red/20 text-ted-red font-bold">
                          {selectedDateBreakdown.booked.length} Booked
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">
                          {selectedDateBreakdown.available.length} Open
                        </span>
                      </div>
                    </div>

                    {selectedDateBreakdown.booked.length > 0 && (
                      <div>
                        <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                          Affected Booked Candidates ({selectedDateBreakdown.booked.length}):
                        </div>
                        <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                          {selectedDateBreakdown.booked.map(s => {
                            const { timeStr } = getSlotDateTimeLabels(s.datetime, s.duration_minutes);
                            return (
                              <div
                                key={s.id}
                                className="flex items-center justify-between gap-2 p-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs">
                                <div className="min-w-0 truncate">
                                  <span className="font-bold text-white">{s.booked_by_name || 'Candidate'}</span>{' '}
                                  <span className="text-gray-400 text-[11px]">({s.booked_by_email})</span>
                                </div>
                                <div className="shrink-0 text-right">
                                  <span className="text-zinc-300 font-mono text-[11px]">{timeStr}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {selectedDateBreakdown.total === 0 && (
                      <p className="text-xs text-amber-400 italic">
                        No interview slots are currently scheduled on this date.
                      </p>
                    )}
                  </div>
                )}

                {/* Apology Note / Custom Reason */}
                <div>
                  <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider mb-1.5">
                    2. Sincere Apology &amp; Cancellation Note (Included in Email)
                  </label>
                  <textarea
                    rows={3}
                    value={cancelDateReason}
                    onChange={e => setCancelDateReason(e.target.value)}
                    placeholder="Provide a courteous reason for rescheduling..."
                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white text-xs placeholder:text-gray-600 outline-none focus:border-ted-red/50 resize-none"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">
                    This note will appear prominently in the apology email alongside their fresh priority invitation token and available alternative slots.
                  </p>
                </div>

                {/* Options Checklist */}
                <div className="p-3.5 rounded-xl bg-zinc-800/40 border border-zinc-700/50 space-y-2.5">
                  <label className="flex items-center gap-2.5 text-xs text-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cancelDateSendEmail}
                      onChange={e => setCancelDateSendEmail(e.target.checked)}
                      className="w-4 h-4 accent-ted-red cursor-pointer rounded"
                    />
                    <span>
                      <strong>Send sincere apology emails</strong> to all booked candidates on this date
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 text-xs text-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cancelDateAllowReschedule}
                      onChange={e => setCancelDateAllowReschedule(e.target.checked)}
                      className="w-4 h-4 accent-emerald-500 cursor-pointer rounded"
                    />
                    <span>
                      <strong>Issue priority 14-day reschedule tokens</strong> so candidates can select a new time slot
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 text-xs text-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cancelDateUnbooked}
                      onChange={e => setCancelDateUnbooked(e.target.checked)}
                      className="w-4 h-4 accent-blue-500 cursor-pointer rounded"
                    />
                    <span>
                      Also cancel/close open unbooked slots on this date (prevents other candidates from booking this date)
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 text-xs text-gray-400 cursor-pointer pt-1 border-t border-zinc-700/40">
                    <input
                      type="checkbox"
                      checked={cancelDateDeleteSlots}
                      onChange={e => setCancelDateDeleteSlots(e.target.checked)}
                      className="w-4 h-4 accent-red-600 cursor-pointer rounded"
                    />
                    <span className="text-gray-400">
                      Permanently delete slots from database (instead of marking them as cancelled)
                    </span>
                  </label>
                </div>

                {/* Warning Banner */}
                {selectedDateBreakdown && selectedDateBreakdown.booked.length > 0 && (
                  <div className="p-3 rounded-xl bg-red-950/40 border border-ted-red/40 text-xs text-red-200 flex items-start gap-2.5">
                    <AlertCircle size={16} className="text-ted-red shrink-0 mt-0.5" />
                    <div>
                      <strong>Important Notice:</strong> This action will cancel{' '}
                      <span className="font-bold text-white underline">
                        {selectedDateBreakdown.booked.length} booked interview(s)
                      </span>{' '}
                      on {cancelDateStr}, remove their Google Calendar events, reactivate their tokens, and dispatch apology emails immediately.
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={handleCancelDateSchedule}
                    disabled={cancelDateProcessing || !selectedRoundId || !cancelDateStr || (selectedDateBreakdown?.total === 0)}
                    className="flex-1 py-3 bg-ted-red hover:bg-red-700 text-white rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-ted-red/30"
                    id="iv-confirm-cancel-date-btn">
                    {cancelDateProcessing ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Cancelling &amp; Notifying Candidates...
                      </>
                    ) : (
                      <>
                        <CalendarX size={16} />
                        {cancelDateSendEmail ? 'Confirm Cancellation & Send Emails' : 'Confirm Date Cancellation'}
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setShowCancelDateModal(false)}
                    disabled={cancelDateProcessing}
                    className="px-4 py-3 rounded-lg border border-zinc-700 text-gray-400 hover:text-white text-sm font-semibold transition-colors disabled:opacity-50">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
