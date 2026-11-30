import { useEffect, useRef, useState } from 'react';
import './AmbientVideo.css';

type AmbientVideoProps = {
  src: string;
  mobileSrc?: string;
  poster: string;
  mobilePoster?: string;
  description: string;
  className?: string;
  priority?: boolean;
  interactiveHero?: boolean;
  paused?: boolean;
  loop?: boolean;
  restartKey?: number;
  onEnded?: () => void;
  onUnavailable?: (reason: 'autoplay' | 'error') => void;
};

/** Silent atmosphere footage: download and play only while visible. */
export function AmbientVideo({ src, mobileSrc, poster, mobilePoster, description, className = '', priority = false, interactiveHero = false, paused = false, loop = true, restartKey, onEnded, onUnavailable }: AmbientVideoProps) {
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [frameVisible, setFrameVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const playbackChoice = useRef<'auto' | 'play' | 'pause'>('auto');
  const pauseRequested = useRef(paused);
  const syncPlayback = useRef<(() => void) | null>(null);
  const unavailable = useRef(onUnavailable);
  unavailable.current = onUnavailable;
  useEffect(() => {
    if (restartKey === undefined || !video.current) return;
    video.current.currentTime = 0;
    syncPlayback.current?.();
  }, [restartKey]);
  useEffect(() => { pauseRequested.current = paused; syncPlayback.current?.(); }, [paused]);

  useEffect(() => {
    const element = video.current;
    const frame = container.current;
    if (!element || !frame) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = window.matchMedia('(max-width: 767px)');
    const touchDevice = window.matchMedia('(hover: none) and (pointer: coarse)');
    const connection = (navigator as Navigator & {
      connection?: EventTarget & { saveData?: boolean; effectiveType?: string };
    }).connection;
    let visible = false;
    let disposed = false;
    element.muted = true;
    element.defaultMuted = true;

    const update = () => {
      const saveData = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType ?? '');
      const explicitPlay = interactiveHero && playbackChoice.current === 'play';
      const needsRequest = motion.matches || saveData || (interactiveHero && (mobile.matches || touchDevice.matches));
      if (needsRequest && !explicitPlay && playbackChoice.current !== 'pause') {
        element.pause();
        if (element.hasAttribute('src')) {
          element.removeAttribute('src');
          element.load();
        }
        setFrameVisible(false);
        setPlaying(false);
        return;
      }
      if (pauseRequested.current || playbackChoice.current === 'pause' || !visible || document.visibilityState !== 'visible') {
        element.pause();
        return;
      }
      if (element.ended && !element.loop) return;
      const selected = mobile.matches && mobileSrc ? mobileSrc : src;
      if (element.getAttribute('src') !== selected || element.error) {
        setFrameVisible(false);
        setPlaying(false);
        element.src = selected;
        element.load();
      }
      // Browser autoplay/low-power restrictions should leave the photograph visible.
      void element.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (!disposed && visible && element.paused) {
          setPlaying(false);
          if (interactiveHero) playbackChoice.current = 'pause';
          if (!pauseRequested.current) unavailable.current?.('autoplay');
        }
      });
    };
    syncPlayback.current = update;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }, { threshold: 0 });
    observer.observe(frame);
    const resetForPreference = () => {
      playbackChoice.current = 'auto';
      update();
    };
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', resetForPreference);
    mobile.addEventListener('change', resetForPreference);
    touchDevice.addEventListener('change', resetForPreference);
    connection?.addEventListener('change', resetForPreference);
    return () => {
      disposed = true;
      syncPlayback.current = null;
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      motion.removeEventListener('change', resetForPreference);
      mobile.removeEventListener('change', resetForPreference);
      touchDevice.removeEventListener('change', resetForPreference);
      connection?.removeEventListener('change', resetForPreference);
      element.pause();
      element.removeAttribute('src');
      element.load();
    };
  }, [src, mobileSrc, interactiveHero]);

  return (
    <>
    <div ref={container} className={`ambient-video ${className}`} role="img" aria-label={description}>
      <picture>
        {mobilePoster && <source media="(max-width: 767px)" srcSet={mobilePoster} />}
        <img src={poster} alt="" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async" />
      </picture>
      <video ref={video} className={frameVisible ? 'ambient-video__playing' : ''} muted loop={loop} playsInline preload="none" aria-hidden="true" tabIndex={-1} disablePictureInPicture disableRemotePlayback onPlaying={() => { setPlaying(true); setFrameVisible(true); setFailed(false); }} onPause={() => { if (interactiveHero) setPlaying(false); }} onEnded={onEnded} onError={() => {
        if (!video.current?.hasAttribute('src')) return;
        setFrameVisible(false);
        setPlaying(false);
        if (interactiveHero) { playbackChoice.current = 'pause'; setFailed(true); }
        unavailable.current?.('error');
      }} />
    </div>
    {interactiveHero && <button type="button" className="ambient-video__control" onClick={() => {
      playbackChoice.current = playing ? 'pause' : 'play';
      setFailed(false);
      syncPlayback.current?.();
    }}>
      <svg viewBox="0 0 20 20" aria-hidden="true" width="15" height="15" fill="currentColor">
        {playing ? <path d="M5 3h4v14H5zm7 0h4v14h-4z" /> : <path d="M5 3v14l12-7z" />}
      </svg>
      {playing ? 'Pause video' : failed ? 'Retry video' : 'Play video'}
    </button>}
    </>
  );
}
