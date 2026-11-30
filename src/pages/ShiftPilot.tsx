import { useEffect, useRef, useState } from 'react';
import { Check, MapPin, Radio } from 'lucide-react';
import type { ShiftAct, ShiftView } from '../lib/role-studio-shift';
import type { StudioRequest } from './RoleStudio';
import StudioSoundtrack from '../components/role-studio/StudioSoundtrack';
import { encodedFile } from '../components/role-studio/encodedFile';
import { DeskChat, JobBoard, TeamDebrief } from '../components/role-studio/shift/ShiftDesk';
import { OrganizerCard, ShiftBadgeCapture, ShiftReplay } from '../components/role-studio/shift/ShiftClosing';
import { DeskRoute, DeskStation } from '../components/role-studio/shift/TeamStations';
import ShiftFloor from '../components/role-studio/shift/ShiftFloor';
import ShiftVoiceNote from '../components/role-studio/shift/ShiftVoiceNote';
import theatre from '../assets/moments/2025/roman-theatre-concert-800.webp';
import './ShiftPilot.css';

type Meta = Pick<ShiftAct, 'elapsedMs' | 'activeClockMs' | 'audioPlayed' | 'transcriptRead'>;
const sections = {
  desk: ['Organizer Desk', 'مكتب المنظّمين'],
  jobs: ['Backstage', 'الكواليس'],
  core: ['Duty radio', 'لاسلكي المناوبة'],
  cx: ['Guest desk', 'مكتب الضيوف'],
  team: ['Team desk', 'مكتب الفريق'],
  camera: ['Backstage pass', 'بطاقة الكواليس'],
  closing: ['Lights down', 'ختام المناوبة'],
} as const;

export default function ShiftPilot({ initial, request }: { initial: ShiftView; request: StudioRequest }) {
  const [view, setView] = useState(initial);
  const [locale, setLocale] = useState(initial.locale);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [music, setMusic] = useState(false);
  const [narrating, setNarrating] = useState(false);
  const [typing, setTyping] = useState(false);
  const [nonce, setNonce] = useState(0);
  const active = useRef(false);
  const clock = useRef({ stored: 0, since: 0 });
  const listened = useRef(false);
  const read = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(initial.moment.id);
  const { moment } = view;
  const ar = locale === 'ar';
  const floor = moment.section === 'core' || moment.section === 'cx';
  const deskIndex = view.teamStops?.findIndex((t) => moment.id.startsWith(t.id + '.')) ?? -1;
  const currentDesk = deskIndex >= 0 ? view.teamStops?.[deskIndex] : null;
  const writing = ['handover', 'work', 'media'].includes(moment.kind);
  useEffect(() => {
    const html = document.documentElement,
      prior = html.lang;
    html.lang = locale;
    return () => {
      html.lang = prior;
    };
  }, [locale]);
  useEffect(() => {
    clock.current = { stored: 0, since: document.hidden ? 0 : performance.now() };
    read.current = false;
    listened.current = false;
    setTyping(false);
    setNarrating(false);
    function visibility() {
      const now = performance.now(),
        c = clock.current;
      if (c.since) c.stored += now - c.since;
      c.since = document.hidden ? 0 : now;
    }
    document.addEventListener('visibilitychange', visibility);
    if (previous.current !== moment.id) {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
      previous.current = moment.id;
    }
    return () => document.removeEventListener('visibilitychange', visibility);
  }, [moment.id, nonce]);
  async function act(move: string, value?: unknown, meta: Meta = {}) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError('');
    const c = clock.current;
    const elapsedMs = Math.max(0, Math.round(c.stored + (c.since ? performance.now() - c.since : 0)));
    try {
      const next = await request<ShiftView>('shift-act', {
        revision: view.revision,
        moment: moment.id,
        move,
        value,
        ...meta,
        elapsedMs: meta.elapsedMs ?? elapsedMs,
        audioPlayed: meta.audioPlayed ?? listened.current,
        transcriptRead: meta.transcriptRead ?? read.current,
      });
      setView(next);
      setLocale(next.locale);
    } catch (caught) {
      const status = (caught as { status?: number }).status;
      // A lost acknowledgement or another tab may already have committed this choice.
      try {
        const saved = await request<ShiftView>('shift-open');
        if (saved.revision > view.revision) {
          setView(saved);
          setLocale(saved.locale);
          setNonce((n) => n + 1);
          return;
        }
      } catch {
        /* Keep the candidate's current reply on screen for retry. */
      }
      setError(
        status === 401 || status === 410
          ? ar
            ? 'انتهت صلاحية الدعوة. تواصل مع المنظّم.'
            : 'Your invitation has expired. Contact the organizer.'
          : status === 400 || status === 422
            ? ar
              ? 'راجع اختيارك وحاول مجدداً.'
              : 'Check your response and try again.'
            : ar
              ? 'تعذّر حفظ الرد. حاول مجدداً.'
              : 'Your reply is still here. Try sending it again.',
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  async function upload(kind: 'photo' | 'video' | 'handover', file: File) {
    const result = await request<{ mediaId: string }>('upload', {
      kind,
      contentType: file.type,
      data: await encodedFile(file),
      cameraConsent: true,
      ...(kind === 'video' ? { promptTeam: view.promptTeam ?? 'cx' } : {}),
    });
    if (!result.mediaId) throw new Error('Upload failed');
    return result.mediaId;
  }
  const props = { view, locale, act };
  const kind = moment.kind;
  return (
    <div className="shift-pilot" dir={ar ? 'rtl' : 'ltr'} lang={locale}>
      <div
        className="shift-phone"
        dir={ar ? 'rtl' : 'ltr'}
        data-moment={moment.id}
        onPlayCapture={(e) => {
          if ((e.target as HTMLElement).closest('.shift-voice')) setNarrating(true);
        }}
        onPauseCapture={(e) => {
          if ((e.target as HTMLElement).closest('.shift-voice')) setNarrating(false);
        }}
        onEndedCapture={(e) => {
          if ((e.target as HTMLElement).closest('.shift-voice')) setNarrating(false);
        }}
      >
        <header className="shift-top">
          <div className="shift-wordmark" aria-label="TEDxAmman">
            <b>TEDx</b>Amman
          </div>
          <div className="shift-audio">
            <StudioSoundtrack
              step={0}
              controlsCues
              quietMode={floor || writing || typing || narrating}
              locale={locale}
              onPreference={setMusic}
            />
          </div>
        </header>
        <div className="shift-mast">
          <div>
            <Radio size={15} aria-hidden="true" />{' '}
            {currentDesk?.label[locale] ?? sections[moment.section][ar ? 1 : 0]}
          </div>
          {kind === 'welcome' ? (
            <div className="shift-locale" role="group" aria-label="Language">
              {(['en', 'ar'] as const).map((l) => (
                <button
                  type="button"
                  key={l}
                  lang={l}
                  aria-pressed={locale === l}
                  onClick={() => setLocale(l)}
                >
                  {l === 'ar' ? 'العربية' : 'English'}
                </button>
              ))}
            </div>
          ) : (
            <small>{ar ? 'المناوبة' : 'The Shift'} / 2027</small>
          )}
        </div>
        <progress
          className="shift-progress"
          max={view.total}
          value={view.index + 1}
          aria-label={ar ? 'تقدّم المناوبة' : 'Shift progress'}
        />
        <div className="shift-screen" key={moment.id + nonce}>
          {currentDesk && (
            <p className="shift-team-progress">
              {ar ? `المكتب ${deskIndex + 1} من ٢` : `Desk ${deskIndex + 1} of 2`} ·{' '}
              {currentDesk.label[locale]}
            </p>
          )}
          {kind === 'welcome' && (
            <figure className="shift-cover">
              <img
                src={theatre}
                width="800"
                height="535"
                alt={ar ? 'المدرّج الروماني ليلاً' : 'Amman’s Roman Theatre at night'}
                fetchPriority="high"
              />
              <figcaption>
                <MapPin size={14} />
                {ar ? 'عمّان · المدرّج الروماني' : 'Amman · Roman Theatre'}
              </figcaption>
            </figure>
          )}
          <h1 className={floor ? 'rs-sr' : 'shift-heading'} ref={heading} tabIndex={-1}>
            {moment.title[locale]}
          </h1>
          {!floor && view.lastEvent && !['replay', 'card'].includes(kind) && (
            <p className="shift-receipt" role="status">
              <Check size={14} />
              {view.lastEvent.text[locale]}
            </p>
          )}
          <fieldset
            className="shift-content"
            disabled={busy}
            aria-label={moment.title[locale]}
            onFocus={(e) => {
              if (e.target instanceof HTMLTextAreaElement) setTyping(true);
            }}
            onBlur={() => setTyping(false)}
          >
            {!floor && kind !== 'card' && (
              <div className="shift-bubble">
                <strong>{moment.speaker?.[locale] ?? sections[moment.section][ar ? 1 : 0]}</strong>
                <p>{moment.message[locale]}</p>
                {moment.transcript && (
                  <ShiftVoiceNote
                    key={locale}
                    text={moment.transcript[locale]}
                    locale={locale}
                    elevenLabsAudio={moment.elevenLabsAudio?.[locale]}
                    muted={!music}
                    onPlayed={() => {
                      listened.current = true;
                    }}
                    onRead={() => {
                      read.current = true;
                    }}
                  />
                )}
              </div>
            )}
            {floor && (
              <ShiftFloor
                view={view}
                act={act}
                busy={busy}
                muted={!music}
                uploadHandover={(file) => upload('handover', file)}
              />
            )}
            {(kind === 'profile' || kind === 'welcome') && <DeskChat {...props} />}
            {kind === 'route' && <DeskRoute {...props} />}
            {moment.section === 'team' && <DeskStation {...props} />}
            {kind === 'tasks' && <JobBoard {...props} />}
            {kind === 'media' && <ShiftBadgeCapture {...props} upload={upload} />}
            {kind === 'debrief' && <TeamDebrief {...props} />}
            {kind === 'replay' && <ShiftReplay {...props} />}
            {kind === 'card' && <OrganizerCard {...props} request={request} />}
          </fieldset>
          {error && (
            <p className="shift-alert" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
