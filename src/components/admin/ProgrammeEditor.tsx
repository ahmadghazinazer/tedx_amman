import { useEffect, useState } from 'react';
import type { EditionProgramme, ProgrammeSession } from '../../lib/programme';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { adminFetch } from '../../utils/admin-fetch';
import ProgrammeListing from '../ProgrammeListing';

const url = '/.netlify/functions/admin-schedule?edition=2027';
const button = 'ops-button disabled:opacity-50';
const field = 'mt-1 w-full rounded-md border border-zinc-700 bg-zinc-950 p-2 text-white';
function isProgramme(v: EditionProgramme) {
  return (
    v?.edition === 2027 && Number.isInteger(v.revision) && Array.isArray(v.draft) && Array.isArray(v.published)
  );
}

export default function ProgrammeEditor() {
  const { token } = useAdminAuth();
  const [record, setRecord] = useState<EditionProgramme | null>(null),
    [edit, setEdit] = useState<ProgrammeSession | null>(null);
  const [view, setView] = useState<'edit' | 'preview' | 'live'>('edit'),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    void (async () => {
      try {
        const res = await adminFetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: c.signal });
        const data = await res.json();
        if (!res.ok || !isProgramme(data)) throw new Error(data.error || 'Unable to open the 2027 programme.');
        if (!c.signal.aborted) setRecord(data);
      } catch (e) {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to open the programme.');
      } finally {
        if (!c.signal.aborted) setLoading(false);
      }
    })();
    return () => c.abort();
  }, [token, attempt]);
  async function update(action: 'save' | 'publish' | 'unpublish', draft?: ProgrammeSession[]) {
    if (!record || busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await adminFetch(url, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: record.revision, action, draft }),
      });
      const result = await res.json();
      if (!res.ok || !isProgramme(result))
        throw new Error(result.error || 'Could not confirm the update. Reload the draft to check.');
      setRecord(result);
      setEdit(null);
      setNotice(
        action === 'publish'
          ? 'The 2027 programme is now public.'
          : action === 'unpublish'
            ? 'The public programme was withdrawn. The draft is available to edit.'
            : 'Draft saved.',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update the programme.');
    } finally {
      setBusy(false);
    }
  }
  const locked = busy || loading;
  function move(index: number, offset: number) {
    if (!record) return;
    const next = [...record.draft];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    void update('save', next);
  }
  const mismatch = record && JSON.stringify(record.draft) !== JSON.stringify(record.published);
  const showRefresh = () => {
    if (!edit || window.confirm('Discard this unsaved session and reload the latest draft?')) {
      setEdit(null);
      setAttempt((n) => n + 1);
    }
  };
  return (
    <section className="space-y-4" aria-labelledby="programme-title">
      <header>
        <h2 id="programme-title" className="text-2xl font-bold text-white">
          2027 programme
        </h2>
        <p className="mt-1 text-sm text-zinc-300">
          {record?.published_at
            ? 'Published ' +
              new Date(record.published_at).toLocaleString('en-GB', { timeZone: 'Asia/Amman' }) +
              ' Amman time.'
            : 'Publication pending.'}{' '}
          {mismatch ? 'The draft has unpublished changes.' : ''}
        </p>
      </header>
      {notice && (
        <p role="status" className="text-green-300">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-800 p-3">
          <span>{error}</span>{' '}
          <button className="underline" onClick={showRefresh} disabled={locked}>
            Reload draft
          </button>
        </p>
      )}
      {loading ? (
        <p role="status">Opening programme…</p>
      ) : (
        record && (
          <>
            <div className="flex flex-wrap gap-2" aria-label="Programme views">
              {(['edit', 'preview', 'live'] as const).map((v) => (
                <button
                  key={v}
                  className={button}
                  disabled={busy || !!edit}
                  aria-pressed={view === v}
                  onClick={() => {
                    setView(v);
                    setNotice('');
                  }}
                >
                  {v === 'edit' ? 'Edit draft' : v === 'preview' ? 'Preview draft' : 'Published version'}
                </button>
              ))}
            </div>
            {view === 'edit' ? (
              <>
                {!edit && (
                  <button
                    className={button}
                    onClick={() => {
                      setEdit({
                        id: crypto.randomUUID(),
                        title: '',
                        time_range: '',
                        duration: '',
                        description: '',
                      });
                      setNotice('');
                    }}
                    disabled={locked}
                  >
                    Add Session
                  </button>
                )}
                {edit && (
                  <form
                    className="grid gap-3 rounded-lg border border-zinc-700 bg-zinc-900 p-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const exists = record.draft.some((s) => s.id === edit.id);
                      void update(
                        'save',
                        exists ? record.draft.map((s) => (s.id === edit.id ? edit : s)) : [...record.draft, edit],
                      );
                    }}
                  >
                    <label>
                      Session title
                      <input
                        className={field}
                        required
                        maxLength={400}
                        autoFocus
                        value={edit.title}
                        onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                      />
                    </label>
                    <label>
                      Time in Amman
                      <input
                        className={field}
                        required
                        maxLength={200}
                        placeholder="10:00–10:30"
                        value={edit.time_range}
                        onChange={(e) => setEdit({ ...edit, time_range: e.target.value })}
                      />
                    </label>
                    <label>
                      Duration (optional)
                      <input
                        className={field}
                        maxLength={100}
                        value={edit.duration}
                        onChange={(e) => setEdit({ ...edit, duration: e.target.value })}
                      />
                    </label>
                    <label>
                      Description (optional)
                      <textarea
                        className={field}
                        maxLength={4000}
                        value={edit.description}
                        onChange={(e) => setEdit({ ...edit, description: e.target.value })}
                      />
                    </label>
                    <div className="flex gap-2">
                      <button className={button} disabled={locked}>
                        Save
                      </button>
                      <button
                        className={button}
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          setEdit(null);
                          setError('');
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
                {!record.draft.length && !edit && <p>Add the first session to start the draft.</p>}
                <ol className="space-y-2">
                  {record.draft.map((s, i) => (
                    <li
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 p-3"
                    >
                      <div>
                        <p className="font-semibold">{s.title}</p>
                        <p className="text-sm text-zinc-400">{s.time_range}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          aria-label={'Move ' + s.title + ' earlier'}
                          className={button}
                          disabled={locked || !!edit || !i}
                          onClick={() => move(i, -1)}
                        >
                          Earlier
                        </button>
                        <button
                          aria-label={'Move ' + s.title + ' later'}
                          className={button}
                          disabled={locked || !!edit || i === record.draft.length - 1}
                          onClick={() => move(i, 1)}
                        >
                          Later
                        </button>
                        <button className={button} disabled={locked || !!edit} onClick={() => setEdit({ ...s })}>
                          Edit
                        </button>
                        <button
                          className={button}
                          disabled={locked || !!edit}
                          onClick={() => {
                            if (window.confirm('Remove this session from the draft?'))
                              void update(
                                'save',
                                record.draft.filter((item) => item.id !== s.id),
                              );
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <>
                {(view === 'preview' ? record.draft : record.published).length ? (
                  <ProgrammeListing sessions={view === 'preview' ? record.draft : record.published} />
                ) : (
                  <p>
                    {view === 'preview'
                      ? 'There are no sessions in this draft.'
                      : 'Visitors currently see the programme announcement.'}
                  </p>
                )}
                {view === 'preview' && (
                  <button
                    className={button}
                    disabled={locked || !record.draft.length || !mismatch}
                    onClick={() => {
                      if (window.confirm('Publish this draft on the public 2027 Schedule page?'))
                        void update('publish');
                    }}
                  >
                    Publish 2027 programme
                  </button>
                )}
                {view === 'live' && record.published_at && (
                  <button
                    className={button}
                    disabled={locked}
                    onClick={() => {
                      if (window.confirm('Remove the published programme from the public Schedule page?'))
                        void update('unpublish');
                    }}
                  >
                    Withdraw publication
                  </button>
                )}
              </>
            )}
          </>
        )
      )}
    </section>
  );
}
