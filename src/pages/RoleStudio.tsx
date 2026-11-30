import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { CircleCheck } from 'lucide-react';
import type { ShiftView } from '../lib/role-studio-shift';
import type { V2Invitation } from '../components/role-studio/V2Types';
import type { Station, StudioAction } from '../lib/role-studio';
import './RoleStudio.css';
import '../components/role-studio/submission.css';

const StudioSession = lazy(() => import('./RoleStudioSession'));
const StudioV2 = lazy(() => import('./RoleStudioV2'));
const ShiftPilot = lazy(() => import('./ShiftPilot'));
const SESSION_KEY = 'tedxamman.role-studio.invitation';

export interface StudioInvitation {
  version?: 1;
  name: string;
  status: 'invited' | 'submitted' | 'reviewed';
  expiresAt: string;
  stations?: Station[];
  tasks?: StudioAction[];
  roles?: { id: string; label: string }[];
}
export type StudioRequest = <T>(action: string, data?: Record<string, unknown>) => Promise<T>;

function currentToken() {
  const fragment = window.location.hash.slice(1);
  if (fragment) return new URLSearchParams(fragment).get('token') ?? '';
  try { return sessionStorage.getItem(SESSION_KEY) ?? ''; }
  catch { return ''; }
}

export default function RoleStudio() {
  const [token] = useState(currentToken);
  const [attempt, setAttempt] = useState(0);
  const [invite, setInvite] = useState<StudioInvitation | V2Invitation | ShiftView | null>(null);
  const [receiptLanguage, setReceiptLanguage] = useState<'en' | 'ar'>('en');
  const [gate, setGate] = useState<'loading' | 'closed' | 'error'>('loading');

  useEffect(() => {
    if (window.location.hash) {
      try {
        if (token) sessionStorage.setItem(SESSION_KEY, token);
        else sessionStorage.removeItem(SESSION_KEY);
      } catch { /* In-memory invitations still work when storage is disabled. */ }
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    const title = document.title;
    document.title = 'Private invitation | TEDxAmman';
    return () => { document.title = title; };
  }, [token]);

  const request: StudioRequest = useCallback(async <T,>(action: string, data: Record<string, unknown> = {}) => {
    const response = await fetch('/.netlify/functions/role-studio', {
      method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, action }),
    });
    if (!response.ok) {
      const failure = new Error('Your request could not be completed.');
      throw Object.assign(failure, { status: response.status });
    }
    return await response.json() as T;
  }, [token]);

  useEffect(() => {
    let current = true;
    if (!token) { setGate('closed'); return; }
    setGate('loading');
    request<(StudioInvitation | V2Invitation | ShiftView) & { locale?: 'ar' | 'en' }>('open').then(session => {
      if (!current) return;
      if (!['invited','submitted','reviewed'].includes(session.status)) { setGate('closed'); return; }
      if (!('experience' in session) && session.version !== 2 && session.status === 'invited' && !(session.stations?.length && session.tasks?.length && session.roles?.length)) {
        setGate('error'); return;
      }
      setReceiptLanguage(session.locale === 'ar' ? 'ar' : 'en');
      setInvite(session);
    }).catch((error: {status?: number}) => {
      if (current) setGate([400,401,403,404,410].includes(error.status ?? 0) ? 'closed' : 'error');
    });
    return () => { current = false; };
  }, [token, request, attempt]);

  if (invite && 'experience' in invite && (invite.experience === 'team-shift' || invite.experience === 'shift-pilot')) {
    return <main className="role-studio"><Suspense fallback={<div className="rs-gate" role="status">Opening your shift… · جارٍ فتح المناوبة…</div>}>
      <ShiftPilot initial={invite} request={request} />
    </Suspense></main>;
  }
  const sessionReady = invite && !('experience' in invite) && invite.version !== 2 && invite.status === 'invited' && invite.stations && invite.tasks && invite.roles;
  return <main className="role-studio">
    <header className="rs-bar">
      <span className="rs-brand" aria-label="TEDxAmman"><b>TEDx</b>Amman</span>
      <span className="rs-private" lang={receiptLanguage} dir={receiptLanguage === 'ar' ? 'rtl' : 'ltr'}><span aria-hidden="true" />{receiptLanguage === 'ar' ? 'دعوة خاصة' : 'Private invitation'}</span>
    </header>
    {invite?.version === 2 && 'bank' in invite && invite.status === 'invited' ? <Suspense fallback={<div className="rs-gate" role="status">Opening your shift… · <bdi lang="ar">جارٍ فتح المناوبة…</bdi></div>}>
      <StudioV2 session={invite} request={request} onLocaleChange={setReceiptLanguage} onComplete={locale => {
        setReceiptLanguage(locale);
        setInvite({ ...invite, status: 'submitted' });
      }} />
    </Suspense> : sessionReady ? <Suspense fallback={<div className="rs-gate" role="status">Opening your session…</div>}>
      <StudioSession name={invite.name} stations={invite.stations!} tasks={invite.tasks!} roles={invite.roles!}
        request={request} onComplete={() => setInvite({ ...invite, status: 'submitted' })} />
    </Suspense> : <div className="rs-gate" aria-live="polite"><div>
      {invite ? <div className="rs-submission" lang={receiptLanguage} dir={receiptLanguage === 'ar' ? 'rtl' : 'ltr'}>
        <span className="rs-submission-mark" aria-hidden="true"><CircleCheck size={38} strokeWidth={1.6} /></span>
        <h1>{receiptLanguage === 'ar' ? 'اكتملت مناوبتك.' : 'Your shift is complete.'}</h1>
        <p>{receiptLanguage === 'ar' ? 'وصلت إجاباتك إلى فريق التنظيم. سيراجع الفريق عملك والمهام التي اخترتها والفرق التي تود الانضمام إليها.' : 'Your rehearsal has reached the organizing team. A team lead can now review your handover alongside the work you chose and the team you’d like to join.'}</p>
      </div>
      : gate === 'closed' ? <><h1>Private invitation</h1><p>Open the personal invitation link shared by the TEDxAmman organizing team. If your link has expired, contact the person who invited you.</p></>
      : gate === 'error' ? <><h1>Connection interrupted</h1><p>We couldn’t open your invitation. Check your connection and try again.</p><button className="rs-primary" onClick={() => setAttempt(value => value + 1)}>Try again</button></>
      : <><p className="rs-kicker">TEDxAmman</p><h1>Opening your invitation…</h1></>}
    </div></div>}
  </main>;
}
