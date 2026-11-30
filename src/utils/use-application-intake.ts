import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { ApplicationKind } from '../lib/application-forms';

export function useApplicationIntake(kind: ApplicationKind) {
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [error, setError] = useState(''),
    [reference, setReference] = useState('');
  const active = useRef(false),
    localKey = useRef({ fingerprint: '', id: '' });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current) return;
    active.current = true;
    setStatus('submitting');
    setError('');
    try {
      const fields = new FormData(event.currentTarget);
      const answers: Record<string, string | string[]> = {};
      for (const [name, value] of fields) {
        if (typeof value === 'string')
          answers[name] = name.endsWith('[]') ? fields.getAll(name).map(String) : value;
      }
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(answers)));
      const fingerprint = Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
      const key = 'tedx-application:' + kind;
      let prior = localKey.current;
      try {
        prior = JSON.parse(sessionStorage.getItem(key) || 'null') || prior;
      } catch {
        /* Memory still supports retries when storage is disabled. */
      }
      const next =
        prior.fingerprint === fingerprint && prior.id ? prior : { fingerprint, id: crypto.randomUUID() };
      localKey.current = next;
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* Storage is optional. */
      }
      const response = await fetch('/.netlify/functions/application-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, answers, requestId: next.id }),
      });
      const result = await response.json();
      if (!response.ok || typeof result.reference !== 'string' || !result.reference)
        throw new Error(result.error || 'We could not confirm receipt. Please retry.');
      setReference(result.reference);
      setStatus('success');
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError)
          ? e.message
          : 'We could not confirm receipt. Check your connection and retry.',
      );
      setStatus('error');
    } finally {
      active.current = false;
    }
  }
  const focusStatus = useCallback((element: HTMLElement | null) => {
    element?.focus();
  }, []);
  return { status, error, reference, submit, focusStatus };
}
