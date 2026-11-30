import { useEffect, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { adminFetch } from '../../utils/admin-fetch';
import {
  answerLabels,
  applicationKinds,
  applicationLabels,
  type ApplicationKind,
  type WorkshopSettings,
} from '../../lib/application-forms';

type Entry = {
  id: string;
  kind: ApplicationKind;
  received_at: string;
  answers: Record<string, string | string[] | boolean>;
};
const control = 'rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white disabled:opacity-50';

export default function EventApplicationInbox({ talkOnly = false }: { talkOnly?: boolean }) {
  const { token } = useAdminAuth();
  const [kind, setKind] = useState<ApplicationKind | 'all'>(talkOnly ? 'talk' : 'all'),
    [page, setPage] = useState(0);
  const [items, setItems] = useState<Entry[]>([]),
    [total, setTotal] = useState(0),
    [workshop, setWorkshop] = useState<WorkshopSettings | null>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false),
    [saveMessage, setSaveMessage] = useState('');
  useEffect(() => {
    const c = new AbortController();
    setError('');
    setLoading(true);
    setItems([]);
    setWorkshop(null);
    void (async () => {
      try {
        const response = await adminFetch(`/.netlify/functions/admin-applications?kind=${kind}&page=${page}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: c.signal,
        });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.items))
          throw new Error(data.error || 'Unable to load applications.');
        if (!c.signal.aborted) {
          setItems(data.items);
          setTotal(data.total);
          setWorkshop(data.workshop);
        }
      } catch (e) {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to load applications.');
      } finally {
        if (!c.signal.aborted) setLoading(false);
      }
    })();
    return () => c.abort();
  }, [kind, page, reload, token]);
  async function saveSettings() {
    if (!workshop || saving) return;
    setSaving(true);
    setSaveMessage('');
    try {
      const response = await adminFetch('/.netlify/functions/admin-applications', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(workshop),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save workshop settings.');
      setWorkshop(data);
      setSaveMessage('Workshop settings saved.');
    } catch (e) {
      setSaveMessage(e instanceof Error ? e.message : 'Unable to save workshop settings.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h2 className="text-xl text-white font-bold">{talkOnly ? 'Talk submissions' : 'Application inbox'}</h2>
        {!talkOnly && (
          <label className="flex gap-2 items-center">
            Application type
            <select
              className={control}
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as typeof kind);
                setPage(0);
              }}
            >
              <option value="all">All applications</option>
              {applicationKinds.map((k) => (
                <option key={k} value={k}>
                  {applicationLabels[k]}
                </option>
              ))}
            </select>
          </label>
        )}
        <button className={control} onClick={() => setReload((n) => n + 1)} disabled={loading || saving}>
          Refresh applications
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : loading ? (
        <p role="status">Loading applications…</p>
      ) : (
        <>
          {!items.length && <p>No applications match this view.</p>}
          {items.map((item) => (
            <details key={item.id} className="rounded-lg border border-zinc-700 p-3">
              <summary className="cursor-pointer">
                {String(item.answers.name)} · {applicationLabels[item.kind]} ·{' '}
                {new Date(item.received_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Amman' })}
              </summary>
              <p className="my-2 break-all text-sm">Reference {item.id}</p>
              <dl className="space-y-2">
                {Object.entries(item.answers).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-sm text-zinc-400">{answerLabels[k] || k}</dt>
                    <dd className="whitespace-pre-wrap break-words">
                      {Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v || '—'}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
          {(page > 0 || total > 25) && (
            <div className="flex items-center gap-3">
              <button className={control} disabled={!page} onClick={() => setPage((n) => n - 1)}>
                Previous
              </button>
              <span>
                Page {page + 1} of {Math.max(1, Math.ceil(total / 25))}
              </span>
              <button
                className={control}
                disabled={(page + 1) * 25 >= total}
                onClick={() => setPage((n) => n + 1)}
              >
                Next
              </button>
            </div>
          )}
          {!talkOnly && workshop && (
            <details className="rounded-lg border border-zinc-700 p-3">
              <summary className="cursor-pointer">Workshop registration settings</summary>
              <div className="mt-4 flex flex-wrap items-end gap-4">
                <label className="grid gap-1">
                  Confirmed workshop date
                  <input
                    className={control}
                    type="date"
                    value={workshop.workshop_date || ''}
                    onChange={(e) => setWorkshop({ ...workshop, workshop_date: e.target.value || null })}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={workshop.accepting}
                    onChange={(e) => setWorkshop({ ...workshop, accepting: e.target.checked })}
                  />{' '}
                  Accept registrations
                </label>
                <button className={control} disabled={saving} onClick={saveSettings}>
                  {saving ? 'Saving…' : 'Save workshop settings'}
                </button>
              </div>
              <p role="status">{saveMessage}</p>
            </details>
          )}
        </>
      )}
    </section>
  );
}
