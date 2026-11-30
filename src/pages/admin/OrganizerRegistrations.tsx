import { downloadExcel } from '../../utils/excel-export';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2, ChevronRight, Download, ExternalLink, FileCheck2, FileText,
  Image as ImageIcon, Loader2, Megaphone, RefreshCw, Search, ShieldCheck, Trash2, UserRound, X,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/Toast';
import { fetchNetlifyFunction } from '../../utils/api';

type DocumentMeta = { path: string; name: string; type: string; size: number; sha256: string };
type Registration = {
  updated_at:string; id: string; first_name: string; last_name: string; email: string; phone: string; address: string;
  gender: string; date_of_birth: string; tshirt_size: string; hoodie_size: string; pants_size: string;
  shoe_size: string; attended_tedx: string; attended_details?: string; organized_tedx: string;
  organized_event_name?: string; preferred_position: string; motivation: string; linkedin?: string;
  ted_profile_name?: string; ted_profile_url?: string;
  notes?: string; documents: Record<string, DocumentMeta>; nda_english_status: string;
  nda_arabic_status: string; review_status: string; review_notes?: string; submitted_at: string;
  participant_email_status: string; admin_email_status: string;
  correction_token_id?: string; correction_notification_status?: string; correction_requested_at?: string;
};

const documents = [
  ['formalPhoto', 'Formal photo', ImageIcon], ['cvResume', 'CV / resume', FileText],
  ['signedNdaEnglish', 'Signed English NDA', FileCheck2], ['signedNdaArabic', 'Signed Arabic NDA', FileCheck2],
  ['summaryPdf', 'Registration PDF', FileText], ['summaryXlsx', 'Registration spreadsheet', FileText],
] as const;
const reviewOptions = ['submitted', 'under_review', 'verified', 'needs_update', 'archived'];
const ndaOptions = ['pending', 'verified', 'rejected'];
const formatBytes = (bytes = 0) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const humanize = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const statusClass = (status: string) => status === 'verified' || status === 'sent'
  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
  : status === 'rejected' || status === 'needs_update' || status === 'failed'
    ? 'border-red-500/25 bg-red-500/10 text-red-300'
    : 'border-amber-500/25 bg-amber-500/10 text-amber-200';

const RoleStudioReview = lazy(() => import('./RoleStudioReview'));

export default function OrganizerRegistrations() {
  const [params] = useSearchParams();
  const studio = params.get('view') === 'role-studio';
  const urlFor = (showStudio: boolean) => {
    const next = new URLSearchParams(params);
    if (showStudio) next.set('view', 'role-studio');
    else next.delete('view');
    return { search: next.toString() };
  };
  return <>
    <nav aria-label="Organizer tools" className="mb-6 flex flex-wrap gap-2">
      {([[false, 'Registrations'], [true, 'Role Studio']] as const).map(([tab, label]) => {
        const active = studio === tab;
        return <Link key={String(label)} to={urlFor(tab === true)} aria-current={active ? 'page' : undefined}
          className={`rounded-lg border px-4 py-2 text-sm font-semibold ${active ? 'border-red-500 bg-red-950 text-white' : 'border-zinc-600 text-zinc-300'}`}>{label}</Link>;
      })}
    </nav>
    {studio ? <Suspense fallback={<p role="status">Loading Role Studio…</p>}><RoleStudioReview /></Suspense> : <OrganizerRegistrationList />}
  </>;
}

function OrganizerRegistrationList() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const deepLinkOpened = useRef(false);
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<Registration | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [reviewStatus, setReviewStatus] = useState('submitted');
  const [ndaEnglishStatus, setNdaEnglishStatus] = useState('pending');
  const [ndaArabicStatus, setNdaArabicStatus] = useState('pending');
  const [reviewNotes, setReviewNotes] = useState('');

  const auth = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetchNetlifyFunction('admin-organizer-registrations', { headers: auth });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to load organizer registrations.');
      setItems(payload.registrations || []);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to load organizer registrations.', 'error');
    } finally { setLoading(false); }
  }, [token, showToast, auth]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const id = searchParams.get('registrationId');
    if (id && items.length && !deepLinkOpened.current) {
      const file = items.find(item => item.id === id);
      if (file) { setSelected(file); deepLinkOpened.current = true; }
    }
  }, [items, searchParams]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setReviewStatus(selected.review_status);
    setNdaEnglishStatus(selected.nda_english_status);
    setNdaArabicStatus(selected.nda_arabic_status);
    setReviewNotes(selected.review_notes || '');
    setPhotoUrl('');
    if (selected.documents?.formalPhoto) {
      void (async () => {
        try {
          const response = await fetchNetlifyFunction(`admin-organizer-registrations?id=${encodeURIComponent(selected.id)}&document=formalPhoto`, { headers: auth });
          const payload = await response.json().catch(() => ({}));
          if (response.ok && !cancelled) setPhotoUrl(payload.url || '');
        } catch { if (!cancelled) setPhotoUrl(''); }
      })();
    }
    return () => { cancelled = true; };
  }, [selected, auth]);

  const filtered = useMemo(() => items.filter(item => {
    const query = search.trim().toLowerCase();
    const matches = !query || `${item.first_name} ${item.last_name} ${item.email} ${item.phone} ${item.preferred_position}`.toLowerCase().includes(query);
    return matches && (filter === 'all' || item.review_status === filter);
  }), [items, search, filter]);

  const stats = useMemo(() => ({
    total: items.length,
    pending: items.filter(item => ['submitted', 'under_review'].includes(item.review_status)).length,
    verified: items.filter(item => item.review_status === 'verified').length,
    attention: items.filter(item => item.review_status === 'needs_update' || !item.documents?.cvResume).length,
  }), [items]);

  async function getDocument(item: Registration, key: string, open = true) {
    try {
      const response = await fetchNetlifyFunction(`admin-organizer-registrations?id=${encodeURIComponent(item.id)}&document=${encodeURIComponent(key)}`, { headers: auth });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to prepare this document.');
      if (key === 'formalPhoto' && !open) setPhotoUrl(payload.url);
      else window.open(payload.url, '_blank', 'noopener,noreferrer');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to open this document.', 'error'); }
  }

  const exportEndpoint=(format:string)=>`admin-organizer-registrations?${new URLSearchParams({export:format,search:search.trim(),status:filter})}`;
  async function exportXlsx() {
    try {
      const response=await fetchNetlifyFunction(exportEndpoint('excel'),{headers:auth});const data=await response.json();if(!response.ok)throw new Error(data.error || 'Export was not authorized.');const rows:Registration[]=data.registrations || [];
      const fields: Array<[string,keyof Registration]> = [['Reference','id'],['First name','first_name'],['Last name','last_name'],['Email','email'],['Phone','phone'],['Address','address'],['Gender','gender'],['Date of birth','date_of_birth'],['T-shirt','tshirt_size'],['Hoodie','hoodie_size'],['Pants','pants_size'],['Shoes','shoe_size'],['Attended TEDx','attended_tedx'],['Attended details','attended_details'],['Organized TEDx','organized_tedx'],['Organized event','organized_event_name'],['Preferred role','preferred_position'],['Motivation','motivation'],['LinkedIn','linkedin'],['TED profile name','ted_profile_name'],['TED profile URL','ted_profile_url'],['Notes','notes'],['Review status','review_status'],['Review notes','review_notes'],['English NDA','nda_english_status'],['Arabic NDA','nda_arabic_status'],['Submitted','submitted_at']];
      const received=['formalPhoto','cvResume','signedNdaEnglish','signedNdaArabic'];
      await downloadExcel(`TEDxAmman_Organizer_Files_${new Date().toISOString().slice(0,10)}.xlsx`,[...fields.map(([label])=>label),...received.map(key=>`${key} received`)],rows.map(item=>[...fields.map(([,key])=>item[key]),...received.map(key=>item.documents?.[key]?.path?'Yes':'No')]));
      showToast('Organizer files exported to Excel. Keep this private file secure.','success');
    } catch(error){showToast(error instanceof Error?error.message:'Export failed','error');}
  }
  async function exportCsv() {
    try {
      const response = await fetchNetlifyFunction(exportEndpoint('csv'), { headers: auth });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Unable to export registrations.');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `TEDxAmman_Organizer_Registrations_${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      showToast('Organizer information exported.', 'success');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to export registrations.', 'error'); }
  }

  async function deleteItem() {
    if (!selected || user?.role !== 'Super Admin') return;
    if (!window.confirm(`Are you sure you want to permanently delete the organizer registration for ${selected.first_name} ${selected.last_name}? This action cannot be undone.`)) return;

    setSaving(true);
    try {
      const response = await fetchNetlifyFunction(`admin-api/organizer-registrations/${selected.id}`, {
        method: 'DELETE',
        headers: auth,
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Unable to delete registration.');

      setItems(current => current.filter(item => item.id !== selected.id));
      setSelected(null);
      showToast('Organizer registration deleted permanently.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to delete registration.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function saveReview() {
    if (!selected) return;
    if (selected.correction_token_id) {
      showToast('This record is locked while the organizer prepares the replacement submission.', 'error');
      return;
    }
    const needsCorrection = reviewStatus === 'needs_update' || ndaEnglishStatus === 'rejected' || ndaArabicStatus === 'rejected';
    if ((ndaEnglishStatus === 'rejected' || ndaArabicStatus === 'rejected') && reviewStatus !== 'needs_update') {
      showToast('Set the overall review to Needs Update when an NDA is rejected.', 'error');
      return;
    }
    if (needsCorrection && reviewNotes.trim().length < 3) {
      showToast('Add a clear reason explaining what the organizer must correct.', 'error');
      return;
    }
    if (needsCorrection && !window.confirm(`This will revoke ${selected.first_name}'s previous organizer token, create one secure replacement token, and queue an individual correction email. Continue?`)) return;
    setSaving(true);
    try {
      const response = await fetchNetlifyFunction('admin-organizer-registrations', {
        method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selected.id, reviewStatus, ndaEnglishStatus, ndaArabicStatus, reviewNotes, previousUpdatedAt:selected.updated_at, requestKey: needsCorrection ? crypto.randomUUID() : undefined }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to save the review.');
      setItems(current => current.map(item => item.id === selected.id ? payload.registration : item));
      setSelected(payload.registration);
      showToast(payload.correctionQueued ? 'Review saved. A replacement token and correction email were queued.' : 'Organizer review saved.', 'success');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Unable to save the review.', 'error'); }
    finally { setSaving(false); }
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.24em] text-ted-red">Private organizer records</p>
          <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Organizer Registrations</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">Review registration details, verify both signed NDAs, and open private documents through expiring links.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button onClick={() => void load()} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-bold text-white hover:bg-zinc-800 disabled:opacity-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh</button>
          <button onClick={() => navigate('/admin/broadcast?audience=ORGANIZERS_VERIFIED')} disabled={!stats.verified} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-ted-red/40 bg-ted-red/10 px-4 text-sm font-bold text-red-200 hover:bg-ted-red/20 disabled:opacity-50"><Megaphone size={16} /> Email verified organizers</button>
          <button onClick={() => void exportXlsx()} disabled={!filtered.length} className="inline-flex min-h-11 gap-2 items-center rounded-xl border border-white/10 px-4 text-sm"><Download size={16}/>Export Excel (filtered)</button><button onClick={() => void exportCsv()} disabled={!filtered.length} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ted-red px-4 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50"><Download size={16} /> CSV (filtered)</button>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Total', stats.total], ['Awaiting review', stats.pending], ['Verified', stats.verified], ['Needs attention', stats.attention]].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5"><p className="text-xs uppercase tracking-wider text-gray-500">{label}</p><p className="mt-2 text-2xl font-black text-white sm:text-3xl">{value}</p></div>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3 sm:flex-row">
        <label className="relative flex-1"><Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" /><span className="sr-only">Search registrations</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, phone, or role" className="min-h-11 w-full rounded-xl border border-zinc-700 bg-black/30 pl-10 pr-4 text-sm text-white outline-none focus:border-ted-red" /></label>
        <select aria-label="Review status" value={filter} onChange={e => setFilter(e.target.value)} className="min-h-11 rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-sm text-white outline-none focus:border-ted-red"><option value="all">All review statuses</option>{reviewOptions.map(option => <option key={option} value={option}>{humanize(option)}</option>)}</select>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/50">
        {loading ? <div className="flex min-h-56 items-center justify-center text-gray-400"><Loader2 className="mr-3 animate-spin text-ted-red" /> Loading private records…</div>
          : !filtered.length ? <div className="min-h-56 p-12 text-center text-gray-500">No organizer registrations match this view.</div>
            : <div className="divide-y divide-zinc-800">{filtered.map(item => (
              <button key={item.id} onClick={() => setSelected(item)} className="grid w-full grid-cols-[1fr_auto] items-center gap-3 p-4 text-left transition hover:bg-white/[0.035] sm:p-5 lg:grid-cols-[1.3fr_1fr_.8fr_auto]">
                <div className="min-w-0"><p className="truncate font-bold text-white">{item.first_name} {item.last_name}</p><p className="mt-1 truncate text-sm text-gray-500">{item.email}</p></div>
                <div className="hidden min-w-0 lg:block"><p className="truncate text-sm text-gray-300">{humanize(item.preferred_position)}</p><p className="mt-1 text-xs text-gray-600">{new Date(item.submitted_at).toLocaleString()}</p></div>
                <span className={`hidden justify-self-start rounded-full border px-2.5 py-1 text-[11px] font-bold sm:inline-flex ${statusClass(item.review_status)}`}>{humanize(item.review_status)}</span>
                <ChevronRight size={19} className="text-gray-600" />
              </button>
            ))}</div>}
      </div>

      {selected && <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Organizer registration for ${selected.first_name} ${selected.last_name}`}>
        <div className="absolute inset-x-0 bottom-0 max-h-[94dvh] overflow-y-auto rounded-t-3xl border border-zinc-800 bg-[#101010] lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[760px] lg:max-h-none lg:rounded-none lg:border-y-0 lg:border-r-0">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-800 bg-[#101010]/95 px-4 py-4 backdrop-blur sm:px-6"><div><p className="text-xs font-bold uppercase tracking-wider text-ted-red">Organizer record</p><h2 className="mt-1 text-xl font-black text-white">{selected.first_name} {selected.last_name}</h2></div><div className="flex gap-2">{user?.role === 'Super Admin' && <button onClick={() => void deleteItem()} disabled={saving} className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-900/50 bg-red-900/10 text-red-500 hover:bg-red-900/30 hover:text-red-400 disabled:opacity-50" aria-label="Delete organizer record"><Trash2 size={18} /></button>}<button onClick={() => setSelected(null)} className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700 text-gray-400 hover:text-white" aria-label="Close organizer record"><X size={18} /></button></div></div>
          <div className="space-y-6 p-4 pb-10 sm:p-6">
            <section className="grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:grid-cols-[130px_1fr]">
              <div className="aspect-square overflow-hidden rounded-2xl border border-zinc-700 bg-black/30">{photoUrl ? <img src={photoUrl} alt={`${selected.first_name} ${selected.last_name}`} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><UserRound className="text-zinc-600" size={42} /></div>}</div>
              <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2"><Info label="Email" value={selected.email} /><Info label="Phone" value={selected.phone} /><Info label="Address" value={selected.address} /><Info label="Date of birth" value={selected.date_of_birth} /><Info label="Sex" value={selected.gender} /><Info label="Preferred team" value={humanize(selected.preferred_position)} /></div>
            </section>

            <section><h3 className="mb-3 flex items-center gap-2 font-bold text-white"><FileCheck2 size={18} className="text-ted-red" /> Private documents</h3><div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{documents.map(([key, label, Icon]) => { const doc = selected.documents?.[key]; return <button key={key} disabled={!doc} onClick={() => doc && void getDocument(selected, key)} className="flex min-h-16 items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-left hover:border-zinc-600 disabled:cursor-not-allowed disabled:opacity-40"><Icon size={20} className="shrink-0 text-ted-red" /><span className="min-w-0 flex-1"><span className="block text-sm font-bold text-white">{label}</span><span className="mt-0.5 block truncate text-xs text-gray-500">{doc ? `${doc.name} · ${formatBytes(doc.size)}` : 'Not provided'}</span></span>{doc && <ExternalLink size={15} className="text-gray-600" />}</button>; })}</div></section>

            <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4"><h3 className="font-bold text-white">Registration details</h3><div className="mt-4 grid gap-4 sm:grid-cols-2"><Info label="T-shirt / Hoodie" value={`${selected.tshirt_size} / ${selected.hoodie_size}`} /><Info label="Pants / Shoe" value={`${selected.pants_size} / ${selected.shoe_size}`} /><Info label="Attended TEDx" value={`${selected.attended_tedx}${selected.attended_details ? ` — ${selected.attended_details}` : ''}`} /><Info label="Organized TEDx" value={`${selected.organized_tedx}${selected.organized_event_name ? ` — ${selected.organized_event_name}` : ''}`} /><Info label="TED.com profile name" value={selected.ted_profile_name} /><Info label="TED.com profile URL" value={selected.ted_profile_url} /></div><div className="mt-4"><Info label="Motivation" value={selected.motivation} /></div>{selected.linkedin && <div className="mt-4"><Info label="LinkedIn" value={selected.linkedin} /></div>}{selected.notes && <div className="mt-4"><Info label="Additional notes" value={selected.notes} /></div>}</section>

            <section className="rounded-2xl border border-ted-red/20 bg-ted-red/[0.035] p-4 sm:p-5"><div className="flex items-center gap-2"><ShieldCheck className="text-ted-red" /><h3 className="font-bold text-white">Compliance review</h3></div><p className="mt-2 text-xs leading-5 text-gray-500">Open and inspect both signed PDFs before marking them verified. Every change is added to the system audit log. Rejecting an NDA or selecting Needs Update requires a reason, revokes the previous token, creates one replacement, and queues a private correction email.</p>{selected.correction_token_id && <div className={`mt-4 rounded-xl border px-3 py-2 text-xs ${statusClass(selected.correction_notification_status || 'queued')}`}>Correction requested{selected.correction_requested_at ? ` on ${new Date(selected.correction_requested_at).toLocaleString()}` : ''}. Email status: {humanize(selected.correction_notification_status || 'queued')}. This record is locked until the replacement form is submitted.</div>}<div className="mt-5 grid gap-4 sm:grid-cols-2"><SelectField label="English NDA" value={ndaEnglishStatus} options={ndaOptions} disabled={Boolean(selected.correction_token_id)} onChange={value => { setNdaEnglishStatus(value); if (value === 'rejected') setReviewStatus('needs_update'); }} /><SelectField label="Arabic NDA" value={ndaArabicStatus} options={ndaOptions} disabled={Boolean(selected.correction_token_id)} onChange={value => { setNdaArabicStatus(value); if (value === 'rejected') setReviewStatus('needs_update'); }} /></div><div className="mt-4"><SelectField label="Overall review" value={reviewStatus} options={reviewOptions} disabled={Boolean(selected.correction_token_id)} onChange={setReviewStatus} /></div><label className="mt-4 block text-sm font-semibold text-gray-300">{reviewStatus === 'needs_update' || ndaEnglishStatus === 'rejected' || ndaArabicStatus === 'rejected' ? 'Correction reason sent to organizer' : 'Private review notes'}<textarea value={reviewNotes} onChange={e => setReviewNotes(e.target.value)} disabled={Boolean(selected.correction_token_id)} rows={4} maxLength={4000} className="mt-2 w-full resize-y rounded-xl border border-zinc-700 bg-black/30 p-3 text-sm font-normal text-white outline-none focus:border-ted-red disabled:cursor-not-allowed disabled:opacity-60" placeholder="Explain exactly what was rejected and what must be uploaded or corrected." /></label><button onClick={() => void saveReview()} disabled={saving || Boolean(selected.correction_token_id)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-ted-red px-5 font-bold text-white hover:bg-red-600 disabled:opacity-50">{saving ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />} {selected.correction_token_id ? 'Awaiting replacement submission' : reviewStatus === 'needs_update' || ndaEnglishStatus === 'rejected' || ndaArabicStatus === 'rejected' ? 'Request correction & notify' : 'Save review'}</button></section>
          </div>
        </div>
      </div>}
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string }) {
  return <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-gray-600">{label}</p><p className="mt-1 break-words text-sm leading-6 text-gray-300">{value || '—'}</p></div>;
}

function SelectField({ label, value, options, onChange, disabled = false }: { label: string; value: string; options: string[]; onChange: (value: string) => void; disabled?: boolean }) {
  return <label className="block text-sm font-semibold text-gray-300">{label}<select value={value} disabled={disabled} onChange={event => onChange(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm text-white outline-none focus:border-ted-red disabled:cursor-not-allowed disabled:opacity-60">{options.map(option => <option key={option} value={option}>{humanize(option)}</option>)}</select></label>;
}
