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
  paused?: boolean;
  loop?: boolean;
  restartKey?: number;
  onEnded?: () => void;
  onUnavailable?: (reason: 'autoplay' | 'error') => void;
};

/** Silent atmosphere footage: download and play only while visible. */
export function AmbientVideo({ src, mobileSrc, poster, mobilePoster, description, className = '', priority = false, paused = false, loop = true, restartKey, onEnded, onUnavailable }: AmbientVideoProps) {
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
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
    const connection = (navigator as Navigator & {
      connection?: EventTarget & { saveData?: boolean; effectiveType?: string };
    }).connection;
    let visible = false;
    let disposed = false;
    element.muted = true;
    element.defaultMuted = true;

    const update = () => {
      const saveData = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType ?? '');
      if (motion.matches || saveData) {
        element.pause();
        element.removeAttribute('src');
        element.load();
        setPlaying(false);
        return;
      }
      if (pauseRequested.current || !visible || document.visibilityState !== 'visible') {
        element.pause();
        return;
      }
      if (element.ended && !element.loop) return;
      const selected = mobile.matches && mobileSrc ? mobileSrc : src;
      if (element.getAttribute('src') !== selected) {
        setPlaying(false);
        element.src = selected;
        element.load();
      }
      // Browser autoplay/low-power restrictions should leave the photograph visible.
      void element.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (!disposed && visible && element.paused) {
          setPlaying(false);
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
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', update);
    mobile.addEventListener('change', update);
    connection?.addEventListener('change', update);
    return () => {
      disposed = true;
      syncPlayback.current = null;
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
      motion.removeEventListener('change', update);
      mobile.removeEventListener('change', update);
      connection?.removeEventListener('change', update);
      element.pause();
      element.removeAttribute('src');
      element.load();
    };
  }, [src, mobileSrc]);

  return (
    <div ref={container} className={`ambient-video ${className}`} role="img" aria-label={description}>
      <picture>
        {mobilePoster && <source media="(max-width: 767px)" srcSet={mobilePoster} />}
        <img src={poster} alt="" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async" />
      </picture>
      <video ref={video} className={playing ? 'ambient-video__playing' : ''} autoPlay muted loop={loop} playsInline preload="none" aria-hidden="true" tabIndex={-1} disablePictureInPicture disableRemotePlayback onPlaying={() => setPlaying(true)} onEnded={onEnded} onError={() => { setPlaying(false); unavailable.current?.('error'); }} />
    </div>
  );
}
