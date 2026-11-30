import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Music2 } from 'lucide-react';
import score from './theatre-rehearsal.m4a?url';
import './studio-soundtrack.css';

const preferenceKey = 'tedxamman.role-studio.music';
function musicPreference() {
  try { return window.localStorage.getItem(preferenceKey) !== 'off'; }
  catch { return true; }
}

export default function StudioSoundtrack({ step, locale = 'en', quietMode, onPreference, controlsCues = false }: { step: number; locale?: 'ar' | 'en'; quietMode?: boolean; controlsCues?: boolean; onPreference?: (enabled: boolean) => void }) {
  const player = useRef<HTMLAudioElement>(null);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const playRequest = useRef(0);
  const pageHidden = useRef(false);
  const [enabled, setEnabled] = useState(musicPreference);
  useEffect(() => { onPreference?.(enabled); }, [enabled, onPreference]);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const detailId = useId();
  const quiet = quietMode ?? (step === 4 || step === 5 || step === 6);
  const ar = locale === 'ar';

  const pause = useCallback(() => {
    playRequest.current++;
    player.current?.pause();
  }, []);

  const play = useCallback(() => {
    const audio = player.current;
    if (!audio || !audio.paused || document.hidden || pageHidden.current) return;
    if (!audio.hasAttribute('src')) {
      audio.volume = 0.5;
      audio.src = score;
    }
    const request = ++playRequest.current;
    void audio.play().catch((error: DOMException) => {
      if (request !== playRequest.current) return;
      // Autoplay policies leave the preference on. A gesture can retry immediately.
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') setFailed(true);
    });
  }, []);

  useEffect(() => {
    function preferenceChanged(event: StorageEvent) {
      if (event.key === preferenceKey || event.key === null) setEnabled(musicPreference());
    }
    window.addEventListener('storage', preferenceChanged);
    return () => window.removeEventListener('storage', preferenceChanged);
  }, []);

  useEffect(() => {
    function sync() {
      if (enabled && !quiet && !failed && !document.hidden) play();
      else pause();
    }
    function startOnInteraction(event: Event) {
      if (!event.isTrusted || (event.target instanceof Node && toggleButton.current?.contains(event.target))) return;
      if (event instanceof KeyboardEvent && (event.isComposing || event.repeat || event.ctrlKey || event.altKey || event.metaKey || ['Escape','Shift','Control','Alt','Meta'].includes(event.key))) return;
      if (typeof PointerEvent !== 'undefined' && event instanceof PointerEvent && (!event.isPrimary || event.button !== 0)) return;
      play();
    }
    function hide() { pageHidden.current = true; pause(); }
    function show() { pageHidden.current = false; sync(); }
    sync();
    const waiting = enabled && !quiet && !failed && !playing;
    if (waiting) {
      document.addEventListener('pointerup', startOnInteraction, true);
      document.addEventListener('click', startOnInteraction, true);
      document.addEventListener('keydown', startOnInteraction, true);
    }
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    return () => {
      document.removeEventListener('pointerup', startOnInteraction, true);
      document.removeEventListener('click', startOnInteraction, true);
      document.removeEventListener('keydown', startOnInteraction, true);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
    };
  }, [enabled, quiet, failed, playing, pause, play]);

  useEffect(() => {
    const audio = player.current;
    return () => {
      pause();
      if (audio?.hasAttribute('src')) {
        audio.removeAttribute('src');
        audio.load();
      }
    };
  }, [pause]);

  function toggle() {
    const next = !enabled;
    try { window.localStorage.setItem(preferenceKey, next ? 'on' : 'off'); }
    catch { /* Keep this session's preference when persistent storage is unavailable. */ }
    setFailed(false);
    if (!next) pause();
    else if (!quiet) play();
    setEnabled(next);
  }

  const detail = controlsCues ? (ar ? 'يتحكّم هذا الزر بالموسيقى والتنبيهات والرسائل الصوتية.' : 'Toggle the soundtrack, radio cues and voice notes.') : failed
    ? (ar ? 'تعذّر تشغيل الموسيقى. أوقفها ثم فعّلها للمحاولة مجدداً.' : 'Music could not play. Switch it off and on to retry.')
    : quiet
      ? (ar ? 'تتوقف الموسيقى أثناء الكتابة أو استخدام الكاميرا.' : 'Music pauses while you write or use the camera.')
      : (ar ? 'تبدأ الموسيقى تلقائياً أو عند أول تفاعل. يمكنك كتمها في أي وقت.' : 'Music starts automatically or with your first interaction. You can mute it at any time.');
  const active = enabled && !quiet && playing;
  const label = controlsCues ? (enabled ? (ar ? 'الصوت مفعّل' : 'Sound on') : (ar ? 'الصوت مكتوم' : 'Sound off')) : !enabled ? (ar ? 'الموسيقى مغلقة' : 'Music off')
    : quiet ? (ar ? 'الموسيقى متوقفة مؤقتاً' : 'Music paused')
    : failed ? (ar ? 'الموسيقى غير متاحة' : 'Music unavailable')
    : active ? (ar ? 'الموسيقى مفعّلة' : 'Music on') : (ar ? 'الموسيقى جاهزة' : 'Music ready');
  return <div className="rs-sound">
    <button ref={toggleButton} type="button" className="rs-sound-toggle" data-playing={active}
      aria-label={controlsCues ? (ar ? 'صوت المناوبة' : 'Shift sound') : (ar ? 'موسيقى الخلفية' : 'Background music')} aria-pressed={enabled} aria-describedby={detailId} title={detail} onClick={toggle}>
      <Music2 size={15} aria-hidden="true" /><span>{label}</span>
      <span aria-hidden="true" className="rs-sound-meter"><i /><i /><i /><i /></span>
    </button>
    <span id={detailId} className={failed ? 'rs-sound-error' : 'rs-sr'} role={failed ? 'status' : undefined}>{detail}</span>
    <audio ref={player} preload="none" loop hidden onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} />
  </div>;
}
