import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { voiceClipId } from '../../../lib/role-studio-voice-id';

export default function ShiftVoiceNote({
  text,
  locale,
  elevenLabsAudio,
  muted,
  onPlayed,
  onRead,
}: {
  text: string;
  locale: 'en' | 'ar';
  elevenLabsAudio?: string;
  muted: boolean;
  onPlayed?: () => void;
  onRead?: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const ar = locale === 'ar';
  const src = elevenLabsAudio ?? `/role-studio-audio/${voiceClipId(text, locale)}.m4a`;
  useEffect(() => {
    const node = audio.current;
    const pause = () => node?.pause();
    const visibility = () => {
      if (document.hidden) pause();
    };
    if (muted) pause();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      pause();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [text, locale, muted]);
  return (
    <div className="shift-voice" data-voice-note data-voice-source={elevenLabsAudio ? 'elevenlabs' : 'demo'}>
      <div>
        <button
          type="button"
          disabled={muted}
          onClick={() => {
            const a = audio.current;
            if (!a) return;
            if (playing) a.pause();
            else {
              setFailed(false);
              void a.play().catch(() => setFailed(true));
            }
          }}
          aria-label={
            playing
              ? ar
                ? 'إيقاف الرسالة الصوتية'
                : 'Pause voice note'
              : ar
                ? 'اسمع الرسالة الصوتية'
                : 'Play voice note'
          }
        >
          {playing ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <span className="shift-wave" data-playing={playing} aria-hidden="true">
          {[4, 8, 13, 8, 18, 11, 23, 16, 10, 18, 22, 12, 6, 10, 7, 13, 19, 11, 6, 10, 7, 4].map((h, i) => (
            <i key={i} style={{ height: h }} />
          ))}
        </span>
        <small lang={locale}>{elevenLabsAudio
          ? ar ? 'أداء صوتي عبر ElevenLabs' : 'Voiced with ElevenLabs'
          : ar ? 'صوت تجريبي' : 'Demo voice'}</small>
      </div>
      <audio
        ref={audio}
        preload="none"
        src={src}
        onPlaying={() => {
          setPlaying(true);
          onPlayed?.();
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) onRead?.();
        }}
      >
        <summary>{ar ? 'اقرأ نص الرسالة' : 'Read transcript'}</summary>
        <p dir="auto">{text}</p>
      </details>
      {failed && (
        <small role="status">
          {ar ? 'افتح نص الرسالة لقراءتها.' : 'Open the transcript to read this message.'}
        </small>
      )}
    </div>
  );
}
export { ShiftVoiceNote };
