import { adminFetch } from '../../utils/admin-fetch';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, FileText, Loader2, MailCheck, RefreshCw, Search, UserRoundSearch } from 'lucide-react';

export type SpeakerNominationStatus = 'new' | 'under_review' | 'shortlisted' | 'contacted' | 'accepted' | 'declined' | 'spam' | 'archived';

export interface SpeakerNominationRecord {
  id: string;
  reference: string;
  edition_year: number;
  nominator_first_name: string;
  nominator_last_name: string;
  nominator_email: string;
  nominator_phone: string;
  is_self_nomination: boolean;
  nominee_first_name: string;
  nominee_last_name: string;
  nominee_email: string;
  nominee_phone: string;
  nominee_city: string;
  nominee_country: string;
  gender?: string | null;
  nominee_bio: string;
  unique_idea: string;
  key_takeaway: string;
  categories: string[];
  previous_speaking?: string | null;
  video_links?: string | null;
  article_links?: string | null;
  cv_link?: string | null;
  personal_connection?: string | null;
  status: SpeakerNominationStatus;
  review_notes?: string | null;
  confirmation_delivery_status: 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';
  confirmation_sent_at?: string | null;
  source: string;
  created_at: string;
  updated_at: string;
}

const statuses: Array<{ value: SpeakerNominationStatus; label: string }> = [
  { value: 'new', label: 'New' },
  { value: 'under_review', label: 'Under review' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'declined', label: 'Declined' },
  { value: 'spam', label: 'Spam' },
  { value: 'archived', label: 'Archived' },
];

const statusClass: Record<SpeakerNominationStatus, string> = {
  new: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  under_review: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  shortlisted: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  contacted: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  accepted: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  declined: 'bg-red-500/15 text-red-300 border-red-500/30',
  spam: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  archived: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
};

const statusLabel = (value: SpeakerNominationStatus) => statuses.find(item => item.value === value)?.label || value;
const fullName = (first: string, last: string) => `${first || ''} ${last || ''}`.trim();
const displayDate = (value: string) => new Intl.DateTimeFormat('en-JO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Amman' }).format(new Date(value));

function safeLinks(value?: string | null) {
  return String(value || '').split(/\r?\n/).map(item => item.trim()).filter(Boolean).map((item, index) => {
    try {
      const url = new URL(item);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      return <a key={`${item}-${index}`} href={url.href} target="_blank" rel="noopener noreferrer" className="block break-all text-blue-300 hover:text-blue-200 underline underline-offset-2">{item}</a>;
    } catch {
      return <span key={`${item}-${index}`} className="block break-words text-gray-300">{item}</span>;
    }
  });
}

export default function SpeakerNominationsPanel({ token }: { token?: string | null }) {
  const [records, setRecords] = useState<SpeakerNominationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | SpeakerNominationStatus>('all');
  const [drafts, setDrafts] = useState<Record<string, { status: SpeakerNominationStatus; reviewNotes: string }>>({});
  const [savingId, setSavingId] = useState('');
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const response = await adminFetch('/.netlify/functions/admin-speaker-nominations', { headers: { Authorization: `Bearer ${token}` } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to load speaker nominations.');
      const nominations = (payload.nominations || []) as SpeakerNominationRecord[];
      setRecords(nominations);
      setDrafts(Object.fromEntries(nominations.map(item => [item.id, { status: item.status, reviewNotes: item.review_notes || '' }])));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load speaker nominations.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return records.filter(item => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!term) return true;
      return [item.reference, item.nominee_first_name, item.nominee_last_name, item.nominee_email, item.nominator_first_name, item.nominator_last_name, item.nominator_email, item.unique_idea]
        .some(value => String(value || '').toLowerCase().includes(term));
    });
  }, [records, query, filter]);

  const summary = useMemo(() => ({
    total: records.length,
    newCount: records.filter(item => item.status === 'new').length,
    activeReview: records.filter(item => ['under_review', 'shortlisted', 'contacted'].includes(item.status)).length,
    confirmed: records.filter(item => item.confirmation_delivery_status === 'SENT').length,
  }), [records]);

  const reviewAttempts = useRef(new Map<string,{signature:string;key:string}>());
  const save = async (id: string) => {
    const draft = drafts[id];
    if (!draft || !token) return;
    setSavingId(id);
    setError('');
    setNotice('');
    try {
      const expectedUpdatedAt=records.find(item=>item.id===id)?.updated_at;
      const signature=JSON.stringify({draft,expectedUpdatedAt});
      if(reviewAttempts.current.get(id)?.signature!==signature)reviewAttempts.current.set(id,{signature,key:crypto.randomUUID()});
      const response = await adminFetch('/.netlify/functions/admin-speaker-nominations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, status: draft.status, reviewNotes: draft.reviewNotes, expectedUpdatedAt, requestKey:reviewAttempts.current.get(id)!.key }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to save the nomination review.');
      reviewAttempts.current.delete(id);
      setRecords(current => current.map(item => item.id === id ? payload.nomination : item));
      setNotice(`Saved review for ${payload.nomination.reference}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save the nomination review.');
    } finally {
      setSavingId('');
    }
  };

  const exportCsv = async () => {
    if (!token) return;
    setExporting(true);
    setError('');
    try {
      const response = await adminFetch('/.netlify/functions/admin-speaker-nominations?export=csv', { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || 'Unable to export nominations.');
      }
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = `TEDxAmman_Speaker_Nominations_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(href);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to export nominations.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="space-y-4" aria-labelledby="speaker-nominations-heading">
      <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#111116] p-5 shadow-xl lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <UserRoundSearch className="h-5 w-5 text-ted-red" />
            <h2 id="speaker-nominations-heading" className="text-lg font-black text-white">Speaker nominations</h2>
          </div>
          <p className="mt-1 text-xs text-gray-400">Submissions received through the public nomination form and stored privately in Supabase.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-gray-200 hover:bg-white/10 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button type="button" onClick={exportCsv} disabled={exporting || loading} className="inline-flex items-center gap-2 rounded-xl bg-ted-red px-3 py-2 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-50">
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Export all CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Total', summary.total], ['New', summary.newCount], ['In review', summary.activeReview], ['Confirmation sent', summary.confirmed],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-white/10 bg-[#111116] p-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">{label}</div>
            <div className="mt-1 text-2xl font-black text-white">{value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 rounded-2xl border border-white/10 bg-[#111116] p-4 md:grid-cols-[1fr_220px]">
        <label className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
          <input aria-label="Search speaker nominations" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search nominee, nominator, email, reference, or idea" className="w-full rounded-xl border border-white/10 bg-black/30 py-2.5 pl-10 pr-3 text-sm text-white outline-none focus:border-ted-red" />
        </label>
        <select aria-label="Nomination review status" value={filter} onChange={event => setFilter(event.target.value as 'all' | SpeakerNominationStatus)} className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red">
          <option value="all">All review statuses</option>
          {statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>

      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}
      {notice && <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" />{notice}</div>}

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#111116] p-10 text-center text-gray-400"><Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin text-ted-red" />Loading nominations…</div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#111116] p-10 text-center text-gray-400"><FileText className="mx-auto mb-3 h-8 w-8" />No nominations match this view.</div>
      ) : (
        <div className="space-y-3">
          {visible.map(item => {
            const draft = drafts[item.id] || { status: item.status, reviewNotes: item.review_notes || '' };
            return (
              <details key={item.id} className="group rounded-2xl border border-white/10 bg-[#111116] open:border-white/20">
                <summary className="cursor-pointer list-none p-5 marker:hidden">
                  <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-black text-white">{fullName(item.nominee_first_name, item.nominee_last_name)}</h3>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${statusClass[item.status]}`}>{statusLabel(item.status)}</span>
                        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-gray-300">{item.reference}</span>
                      </div>
                      <p className="mt-1 text-xs text-gray-400">{item.nominee_email} · {item.nominee_city}, {item.nominee_country} · {displayDate(item.created_at)}</p>
                      <p className="mt-2 line-clamp-2 text-sm text-gray-300">{item.unique_idea}</p>
                    </div>
                    <div className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${item.confirmation_delivery_status === 'SENT' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
                      <MailCheck className="h-3.5 w-3.5" /> Email {item.confirmation_delivery_status.toLowerCase()}
                    </div>
                  </div>
                </summary>
                <div className="space-y-6 border-t border-white/10 p-5">
                  <div className="grid gap-5 lg:grid-cols-2">
                    <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-4 text-sm">
                      <h4 className="font-bold text-white">Nominee details</h4>
                      <p className="text-gray-300"><strong className="text-gray-100">Name:</strong> {fullName(item.nominee_first_name, item.nominee_last_name)}</p>
                      <p className="text-gray-300"><strong className="text-gray-100">Email:</strong> <a className="text-blue-300 underline" href={`mailto:${item.nominee_email}`}>{item.nominee_email}</a></p>
                      <p className="text-gray-300"><strong className="text-gray-100">Phone:</strong> {item.nominee_phone}</p>
                      <p className="text-gray-300"><strong className="text-gray-100">Location:</strong> {item.nominee_city}, {item.nominee_country}</p>
                      <p className="text-gray-300"><strong className="text-gray-100">Gender:</strong> {item.gender || 'Not provided'}</p>
                      <p className="text-gray-300"><strong className="text-gray-100">Categories:</strong> {(item.categories || []).join(', ')}</p>
                    </div>
                    <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-4 text-sm">
                      <h4 className="font-bold text-white">Nominator details</h4>
                      <p className="text-gray-300"><strong className="text-gray-100">Name:</strong> {fullName(item.nominator_first_name, item.nominator_last_name)}</p>
                      <p className="text-gray-300"><strong className="text-gray-100">Email:</strong> <a className="text-blue-300 underline" href={`mailto:${item.nominator_email}`}>{item.nominator_email}</a></p>
                      <p className="text-gray-300"><strong className="text-gray-100">Phone:</strong> {item.nominator_phone}</p>
                      <p className="text-gray-300"><strong className="text-gray-100">Nomination type:</strong> {item.is_self_nomination ? 'Self nomination' : 'Nominated by another person'}</p>
                      <p className="text-gray-300"><strong className="text-gray-100">Source:</strong> {item.source}</p>
                    </div>
                  </div>

                  {[
                    ['Biography', item.nominee_bio], ['Proposed idea', item.unique_idea], ['Key takeaway', item.key_takeaway],
                    ['Previous speaking', item.previous_speaking], ['Personal connection', item.personal_connection],
                  ].filter(([, value]) => value).map(([label, value]) => (
                    <div key={String(label)}><h4 className="mb-1 text-xs font-bold uppercase tracking-wider text-ted-red">{label}</h4><p className="whitespace-pre-wrap text-sm leading-6 text-gray-300">{value}</p></div>
                  ))}

                  {(item.video_links || item.article_links || item.cv_link) && (
                    <div className="grid gap-4 lg:grid-cols-3">
                      {item.video_links && <div><h4 className="mb-1 text-xs font-bold uppercase tracking-wider text-ted-red">Video links</h4><div className="text-xs leading-5">{safeLinks(item.video_links)}</div></div>}
                      {item.article_links && <div><h4 className="mb-1 text-xs font-bold uppercase tracking-wider text-ted-red">Article links</h4><div className="text-xs leading-5">{safeLinks(item.article_links)}</div></div>}
                      {item.cv_link && <div><h4 className="mb-1 text-xs font-bold uppercase tracking-wider text-ted-red">CV / profile</h4><div className="text-xs leading-5">{safeLinks(item.cv_link)}</div></div>}
                    </div>
                  )}

                  <div className="grid gap-3 rounded-xl border border-white/10 bg-black/20 p-4 md:grid-cols-[220px_1fr_auto] md:items-end">
                    <label className="text-xs font-bold text-gray-300">Review status
                      <select value={draft.status} onChange={event => setDrafts(current => ({ ...current, [item.id]: { ...draft, status: event.target.value as SpeakerNominationStatus } }))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 py-2.5 text-sm text-white outline-none focus:border-ted-red">
                        {statuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-bold text-gray-300">Internal review notes
                      <textarea rows={2} value={draft.reviewNotes} onChange={event => setDrafts(current => ({ ...current, [item.id]: { ...draft, reviewNotes: event.target.value } }))} className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-ted-red" placeholder="Private curation notes" />
                    </label>
                    <button type="button" onClick={() => save(item.id)} disabled={savingId === item.id} className="inline-flex items-center justify-center gap-2 rounded-lg bg-ted-red px-4 py-2.5 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-50">
                      {savingId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Save review
                    </button>
                  </div>
                  <p className="flex items-center gap-1.5 text-[11px] text-gray-500"><ExternalLink className="h-3 w-3" /> Links open in a new tab. Review notes are private and never shown to nominees.</p>
                </div>
              </details>
            );
          })}
        </div>
      )}
    </section>
  );
}
