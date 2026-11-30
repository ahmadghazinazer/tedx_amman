import { useCallback, useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import type { V2Locale } from './V2Types';
import './radio-call-playback.css';

function localVoice(synth: SpeechSynthesis, locale: V2Locale) {
  const matches = synth.getVoices().filter(voice => voice.localService && voice.lang.toLowerCase().split(/[-_]/)[0] === locale);
  return matches.find(voice => locale === 'ar' && voice.lang.toLowerCase().replace('_', '-') === 'ar-jo')
    ?? matches.find(voice => voice.default) ?? matches[0];
}

export default function RadioCallPlayback({ prompt, locale, onPlay }: { prompt: string; locale: V2Locale; onPlay?: () => void }) {
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const [available, setAvailable] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  const stop = useCallback(() => {
    const utterance = active.current;
    if (!utterance) return;
    active.current = null;
    utterance.onend = utterance.onerror = null;
    window.speechSynthesis.cancel();
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
    const synth = window.speechSynthesis;
    function refresh() {
      const chosen = localVoice(synth,locale);
      if (active.current && !synth.getVoices().some(voice => voice.localService && voice.voiceURI === active.current?.voice?.voiceURI)) stop();
      setAvailable(Boolean(chosen));
    }
    function visibilityChanged() { if (document.hidden) stop(); }
    refresh();
    synth.addEventListener('voiceschanged',refresh);
    document.addEventListener('visibilitychange',visibilityChanged);
    window.addEventListener('pagehide',stop);
    return () => {
      synth.removeEventListener('voiceschanged',refresh);
      document.removeEventListener('visibilitychange',visibilityChanged);
      window.removeEventListener('pagehide',stop);
      stop();
    };
  }, [locale,prompt,stop]);

  function toggle() {
    if (active.current) { stop(); return; }
    const synth = window.speechSynthesis;
    const voice = localVoice(synth,locale);
    if (!voice || document.hidden) { setAvailable(Boolean(voice)); return; }
    const utterance = new SpeechSynthesisUtterance(prompt);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    active.current = utterance;
    setFailed(false);
    setPlaying(true);
    function finish(error: boolean) {
      if (active.current !== utterance) return;
      active.current = null;
      setPlaying(false);
      setFailed(error);
    }
    utterance.onstart = () => { if (active.current === utterance) onPlay?.(); };
    utterance.onend = () => finish(false);
    utterance.onerror = () => finish(true);
    try { synth.speak(utterance); }
    catch { finish(true); }
  }

  if (!available) return null;
  const ar = locale === 'ar';
  return <div className="v2-call-audio">
    <button type="button" onClick={toggle}>
      {playing ? <Square size={14} aria-hidden="true"/> : <Volume2 size={16} aria-hidden="true"/>}
      {playing ? (ar ? 'إيقاف التشغيل' : 'Stop playback') : (ar ? 'استمع إلى النداء' : 'Listen to call')}
    </button>
    {failed && <span role="status">{ar ? 'تعذّر تشغيل الصوت على هذا الجهاز.' : 'The voice could not play on this device.'}</span>}
  </div>;
}
