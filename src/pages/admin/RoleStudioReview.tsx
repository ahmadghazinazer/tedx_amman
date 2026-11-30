import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, ChevronRight, Copy, Download, RefreshCw } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { STUDIO_ROLES } from '../../lib/role-studio';
import { fetchNetlifyFunction } from '../../utils/api';
import ShiftResultPanel from './ShiftResultPanel';
import {
  downloadStudioFile, progressStatus, statusLabels, studioResultJson, studioResultsCsv,
  type StudioDetail, type StudioInvite, type StudioMediaKind, type StudioResult,
} from './role-studio-results';
import './RoleStudioReview.css';

type InviteLink = { id: string; name: string; url: string; expiresAt: string };
type StatusFilter = ReturnType<typeof progressStatus> | '';
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman',
});
const dateLabel = (value: string) => dateFormat.format(new Date(value)) + ' Amman time';
const messageOf = (error: unknown) => error instanceof Error ? error.message : 'Please try again.';

async function request<T>(token: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetchNetlifyFunction('admin-role-studio', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    cache: 'no-store', body: JSON.stringify(body), signal,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) throw new Error(payload?.error || 'Role Studio could not complete the request.');
  return payload as T;
}

export default function RoleStudioReview() {
  const { token } = useAdminAuth();
  return token ? <ReviewWorkspace key={token} token={token} /> : <p>Please sign in to review Role Studio invitations.</p>;
}

function ReviewWorkspace({ token }: { token: string }) {
  const [items, setItems] = useState<StudioInvite[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [link, setLink] = useState<InviteLink | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const lastSelected = useRef<HTMLButtonElement | null>(null);

  const refresh = useCallback(() => setVersion(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    request<{ invites: StudioInvite[] }>(token, { action: 'list' }, controller.signal)
      .then(result => { if (!controller.signal.aborted) setItems(result.invites); })
      .catch(err => { if (!controller.signal.aborted) setError(messageOf(err)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, version]);

  async function exportResults() {
    setExporting(true);
    setExportStatus('');
    try {
      const { results } = await request<{ results: StudioResult[] }>(token, { action: 'export' });
      if (!results.length) { setExportStatus('There are no completed results to download.'); return; }
      downloadStudioFile(studioResultsCsv(results), 'text/csv;charset=utf-8', 'TEDxAmman-2027-Role-Studio-Results.csv');
      setExportStatus(`Downloaded results for ${results.length} ${results.length === 1 ? 'organizer' : 'organizers'}.`);
    } catch (err) { setExportStatus(messageOf(err)); } finally { setExporting(false); }
  }
  const query = search.trim().toLocaleLowerCase();
  const displayed = items.filter(item => (!status || progressStatus(item) === status) && item.name.toLocaleLowerCase().includes(query));
  return (
    <section className="rs-admin" aria-label="Role Studio">
      <header className="rs-admin-heading">
        <h2>Role Studio</h2>
        <p>Issue private shift invitations and use each organizer’s work to discuss team placement.</p>
      </header>
      {!loading && !error && items.length > 0 && <div className="rs-admin-counts" aria-label="Invitation counts">
        {(['invited', 'in-progress', 'submitted', 'reviewed'] as const).map(value => <button
          key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(status === value ? '' : value)}>
          <strong>{items.filter(item => progressStatus(item) === value).length}</strong>
          <span>{statusLabels[value]}</span>
        </button>)}
      </div>}
      <InviteCreator token={token} link={link} onDismiss={() => setLink(null)} onCreate={created => {
        setLink(created);
        refresh();
      }} />
      <div className="rs-admin-card">
        <div className="rs-admin-bar">
          <h3>Invitations</h3>
          <div className="rs-admin-actions">
          <button className="rs-admin-secondary" type="button" disabled={exporting || loading || !items.some(item => item.submittedAt)}
            onClick={() => void exportResults()}><Download size={15} aria-hidden="true" /> {exporting ? 'Preparing CSV…' : 'Download all completed results (CSV)'}</button>
          <button type="button" className="rs-admin-secondary" onClick={refresh} disabled={loading}>
            <RefreshCw aria-hidden="true" size={15} /> Refresh
          </button></div>
        </div>
        {exportStatus && <p role="status">{exportStatus}</p>}
        <div className="rs-admin-filters">
          <label>Organizer name<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name" /></label>
          <label>Status<select value={status} onChange={e => setStatus(e.target.value as StatusFilter)}>
            <option value="">All statuses</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
        {error && <p role="alert" className="rs-admin-error">{error}</p>}
        {loading && <p role="status">Loading invitations…</p>}
        {!loading && !error && !displayed.length && <p>{items.length ? 'No invitations match these filters.' : 'No invitations yet.'}</p>}
        {!error && displayed.length > 0 && <ul className="rs-admin-list">{displayed.map(item => (
          <li key={item.id}>
            <button type="button" className="rs-admin-record" aria-expanded={selected === item.id} onClick={event => {
              lastSelected.current = event.currentTarget;
              setSelected(selected === item.id ? null : item.id);
            }}>
              <span><strong>{item.name}</strong><small>{item.decision || (progressStatus(item) === 'in-progress' && item.version === 3 ? `${item.progress ?? 0} moments answered` : `Invited ${dateLabel(item.createdAt)}`)}</small></span>
              <span className={`rs-admin-status rs-admin-status--${item.status}`}>{statusLabels[progressStatus(item)]}</span>
              <ChevronRight aria-hidden="true" size={17} />
            </button>
          </li>
        ))}</ul>}
      </div>
      {selected && <InviteInspector key={selected} token={token} id={selected} onChanged={refresh}
        onRevoked={() => setLink(current => current?.id === selected ? null : current)}
        onClose={() => { setSelected(null); lastSelected.current?.focus(); }} />}
    </section>
  );
}

function InviteCreator({ token, link, onCreate, onDismiss }: {
  token: string; link: InviteLink | null; onCreate: (link: InviteLink) => void; onDismiss: () => void;
}) {
  const [name, setName] = useState('');
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copyState, setCopyState] = useState('');
  const linkField = useRef<HTMLInputElement>(null);
  const pending = useRef<{ name: string; days: number; key: string } | null>(null);
  async function create(event: FormEvent) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError('');
    setCopyState('');
    try {
      if (pending.current?.name !== name.trim() || pending.current.days !== days) {
        pending.current = { name: name.trim(), days, key: crypto.randomUUID() };
      }
      const result = await request<{ id: string; token: string; expiresAt: string }>(token, {
        action: 'create', version: 3, name: name.trim(), expiresInDays: days, requestKey: pending.current.key,
      });
      pending.current = null;
      const url = new URL('/role-studio', window.location.origin);
      url.hash = new URLSearchParams({ token: result.token }).toString();
      onCreate({ id: result.id, name: name.trim(), url: url.href, expiresAt: result.expiresAt });
      setName('');
    } catch (err) { setError(messageOf(err)); } finally { setBusy(false); }
  }
  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopyState('Link copied.');
    } catch {
      linkField.current?.focus();
      linkField.current?.select();
      setCopyState('The link is selected. Use your device’s copy command.');
    }
  }

  return <section className="rs-admin-card">
    <h3>Create a private invitation</h3>
    {link ? <div className="rs-admin-fresh">
      <p role="status"><strong>{link.name}</strong> can use this link until {dateLabel(link.expiresAt)}.</p>
      <label>Private invitation link<input ref={linkField} readOnly value={link.url} spellCheck={false} /></label>
      <p>Copy it before closing. Share it directly with {link.name}.</p>
      <div className="rs-admin-actions">
        <button type="button" className="rs-admin-primary" onClick={() => void copy()}><Copy size={15} aria-hidden="true" /> Copy link</button>
        <button type="button" className="rs-admin-secondary" onClick={() => { setCopyState(''); onDismiss(); }}>Dismiss link</button>
      </div>
      <span role="status">{copyState}</span>
    </div> : <form onSubmit={event => void create(event)}>
      <div className="rs-admin-create">
        <label>Organizer name<input type="text" value={name} maxLength={100} required onChange={e => setName(e.target.value)} autoComplete="off" /></label>
        <label>Link expires after<select value={days} onChange={e => setDays(Number(e.target.value))}>
          {[1, 3, 7, 14, 30].map(n => <option key={n} value={n}>{n} {n === 1 ? 'day' : 'days'}</option>)}
        </select></label>
        <button type="submit" className="rs-admin-primary" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create link'}</button>
      </div>
      {error && <p className="rs-admin-error" role="alert">{error}</p>}
    </form>}
  </section>;
}

function InviteInspector({ token, id, onChanged, onRevoked, onClose }: {
  token: string; id: string; onChanged: () => void; onRevoked: () => void; onClose: () => void;
}) {
  const [detail, setDetail] = useState<StudioDetail | null>(null);
  const [version, setVersion] = useState(0);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [revoking, setRevoking] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setFetching(true);
    request<StudioDetail>(token, { action: 'detail', id }, controller.signal)
      .then(result => { if (!controller.signal.aborted) setDetail(result); })
      .catch(err => { if (!controller.signal.aborted) setError(messageOf(err)); })
      .finally(() => { if (!controller.signal.aborted) setFetching(false); });
    return () => controller.abort();
  }, [token, id, version]);

  async function revoke() {
    if (revoking) return;
    setRevoking(true);
    setError('');
    try {
      await request(token, { action: 'revoke', id });
      onRevoked();
      onChanged();
      setDetail(null);
      setVersion(v => v + 1);
    } catch (err) { setError(messageOf(err)); } finally { setRevoking(false); setConfirm(false); }
  }
  const invite = detail?.invite;
  return <section className="rs-admin-card rs-admin-inspector" aria-label="Organizer review">
    <div className="rs-admin-bar">
      <h3 ref={heading} tabIndex={-1}>{invite?.name || 'Invitation details'}</h3>
      <button type="button" onClick={onClose} className="rs-admin-secondary"><ArrowLeft size={15} aria-hidden="true" /> Close review</button>
    </div>
    {error && <div role="alert" className="rs-admin-error">{error} <button type="button" onClick={() => setVersion(v => v + 1)} disabled={fetching}>Reload record</button></div>}
    {fetching && <p role="status">Loading invitation details…</p>}
    {detail && invite && <>
      <p><span className={`rs-admin-status rs-admin-status--${invite.status}`}>{statusLabels[progressStatus(invite)]}</span>{' '}
        {invite.submittedAt ? `Submitted ${dateLabel(invite.submittedAt)}` : `Link expiry · ${dateLabel(invite.expiresAt)}`}</p>
      {progressStatus(invite) === 'in-progress' && invite.openedAt && <p>First opened {dateLabel(invite.openedAt)}{invite.version === 3 ? ` · ${invite.progress ?? 0} moments answered` : ''}</p>}
      {invite.status === 'invited' && (confirm ? <div className="rs-admin-confirm">
        <p>Revoke the link for <strong>{invite.name}</strong>? They will need a new invitation to submit.</p>
        <div className="rs-admin-actions"><button type="button" className="rs-admin-danger" disabled={revoking} onClick={() => void revoke()}>{revoking ? 'Revoking…' : 'Confirm revocation'}</button>
          <button type="button" className="rs-admin-secondary" disabled={revoking} onClick={() => setConfirm(false)}>Keep invitation</button></div>
      </div> : <button type="button" className="rs-admin-secondary" onClick={() => setConfirm(true)}>Revoke invitation</button>)}
      {(invite.status === 'submitted' || invite.status === 'reviewed') && <SubmissionReview key={invite.reviewedAt ?? invite.id} token={token} detail={detail} refreshing={fetching}
        onRefresh={() => setVersion(v => v + 1)} onSaved={() => { setVersion(v => v + 1); onChanged(); }} />}
    </>}
  </section>;
}

function SubmissionReview({ token, detail, refreshing, onRefresh, onSaved }: {
  token: string; detail: StudioDetail; refreshing: boolean; onRefresh: () => void; onSaved: () => void;
}) {
  const roles = detail.roleOptions ?? STUDIO_ROLES;
  const suggestions = detail.suggestions.filter(item => item.evidence.length > 0);
  const [decision, setDecision] = useState(detail.invite.decision || '');
  const [notes, setNotes] = useState(detail.notes || '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !decision) return;
    setBusy(true);
    setFeedback('');
    setError('');
    try {
      await request(token, { action: 'review', id: detail.invite.id, decision, notes: notes.trim(), previousReviewedAt: detail.invite.reviewedAt });
      setFeedback('Placement saved.');
      onSaved();
    } catch (err) { setError(messageOf(err)); } finally { setBusy(false); }
  }
  return <>
    <div className="rs-admin-actions"><button className="rs-admin-secondary" type="button" onClick={() =>
      downloadStudioFile(studioResultJson(detail), 'application/json;charset=utf-8', `TEDxAmman-2027-Role-Studio-${detail.invite.id}.json`)}>
      <Download size={15} aria-hidden="true" /> Download individual result (JSON)</button></div>
    {detail.shift && <ShiftResultPanel shift={detail.shift} />}
    <section className="rs-admin-section"><h4>Scenario responses</h4>
      {detail.responseRows.length ? <dl className="rs-admin-answers">{detail.responseRows.map(({ label, value }, i) => (
        <div key={i}><dt>{label}</dt><dd dir="auto">{value}</dd></div>
      ))}</dl> : <p role="alert">These responses could not be displayed. Reload the record to try again.</p>}
    </section>
    <SubmissionMedia token={token} detail={detail} refreshing={refreshing} onRefresh={onRefresh} />
    {detail.version !== 3 && (!detail.roleOptions || suggestions.length > 0) && <section className="rs-admin-section"><h4>Role suggestions</h4>
      <p>Use the choices below alongside the organizer’s handoff and preferences when discussing placement.</p>
      {suggestions.length ? <ul className="rs-admin-suggestions">{suggestions.map(suggestion => (
        <li key={suggestion.role}><strong>{suggestion.label}</strong><ul>{suggestion.evidence.map((line, i) => <li key={i}>{line}</li>)}</ul></li>
      ))}</ul> : <p>No role suggestions available.</p>}
    </section>}
    <form className="rs-admin-section rs-admin-placement" onSubmit={event => void save(event)}>
      <h4>Placement decision</h4>
      {detail.invite.reviewedAt && <p>Last reviewed {dateLabel(detail.invite.reviewedAt)}.</p>}
      <label>Assigned role<select required value={decision} onChange={e => { setDecision(e.target.value); setFeedback(''); }}>
        <option value="">Choose a role</option>
        {decision && !roles.some(role => role.label === decision) && <option value={decision}>{decision}</option>}
        {roles.map(role => <option key={role.id} value={role.label}>{role.label}</option>)}
      </select></label>
      <label>Private placement notes<textarea rows={3} maxLength={2000} value={notes} onChange={e => { setNotes(e.target.value); setFeedback(''); }} /></label>
      <button className="rs-admin-primary" type="submit" disabled={busy || !decision}><Check size={16} aria-hidden="true" /> {busy ? 'Saving…' : 'Save placement'}</button>
      {error && <p role="alert" className="rs-admin-error">{error}</p>}
      <p role="status">{feedback}</p>
    </form>
  </>;
}


function SubmissionMedia({ token, detail, refreshing, onRefresh }: {
  token: string; detail: StudioDetail; refreshing: boolean; onRefresh: () => void;
}) {
  const [downloading, setDownloading] = useState<StudioMediaKind | null>(null);
  const [error, setError] = useState('');
  const labels = { photo: 'Badge photo', video: 'Video response', handover: 'Audio handover' };
  const available = (Object.keys(labels) as StudioMediaKind[]).filter(kind => detail.media[kind]);
  async function download(kind: StudioMediaKind) {
    setDownloading(kind);
    setError('');
    try {
      const { url } = await request<{ url: string }>(token, { action: 'media-download', id: detail.invite.id, kind });
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = '';
      anchor.referrerPolicy = 'no-referrer';
      anchor.rel = 'noreferrer';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
    } catch (err) { setError(messageOf(err)); } finally { setDownloading(null); }
  }
  return <section className="rs-admin-section"><h4>Submitted media</h4>
    {available.length > 0 ? <>
      <div className="rs-admin-media">{available.map(kind => {
        const src = detail.media[kind]!;
        return <figure key={kind}>
          <figcaption>{labels[kind]}</figcaption>
          {kind === 'photo' && <img src={src} loading="lazy" alt="Organizer’s submitted badge photo" referrerPolicy="no-referrer" />}
          {kind === 'video' && <video aria-label={labels[kind]} src={src} controls playsInline preload="metadata" />}
          {kind === 'handover' && <audio aria-label={labels[kind]} src={src} controls preload="none" />}
          <button type="button" className="rs-admin-secondary" disabled={downloading !== null} onClick={() => void download(kind)}>
            <Download size={15} aria-hidden="true" /> {downloading === kind ? 'Preparing download…' : `Download ${labels[kind].toLowerCase()}`}
          </button>
        </figure>;
      })}</div>
      <button type="button" className="rs-admin-secondary" onClick={onRefresh} disabled={refreshing}>Refresh media links</button>
    </> : <p>No media available.</p>}
    {error && <p role="alert" className="rs-admin-error">{error}</p>}
  </section>;
}
