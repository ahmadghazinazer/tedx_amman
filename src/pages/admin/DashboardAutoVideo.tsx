import { useEffect, useRef, useState } from 'react';
import { useDashboardReducedMotion } from './useDashboardReducedMotion';
import './DashboardAutoVideo.css';

type Props = {
  src: string;
  mobileSrc?: string;
  poster: string;
  label: string;
  className?: string;
  autoEnabled?: boolean;
  loop?: boolean;
  controls?: boolean;
};

export function DashboardAutoVideo({ src, mobileSrc, poster, label, className = '', autoEnabled, loop = false, controls = true }: Props) {
  const player = useRef<HTMLVideoElement>(null);
  const [failedSource, setFailedSource] = useState('');
  const reducedMotion = useDashboardReducedMotion();
  const allowAutoplay = autoEnabled ?? !reducedMotion;
  const auto = useRef(allowAutoplay);
  const changeAutoplay = useRef<(() => void) | null>(null);

  useEffect(() => {
    auto.current = allowAutoplay;
    changeAutoplay.current?.();
  }, [allowAutoplay]);

  useEffect(() => {
    const video = player.current;
    if (!video) return;
    let visible = false;
    let manuallyPaused = false;
    let automaticPauses = 0;
    video.defaultMuted = true;
    video.muted = true;

    function unobstructed() {
      if (!visible || document.hidden) return false;
      // The report options can open on top of the presentation itself.
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
      return !dialogs.length || dialogs[dialogs.length - 1].contains(video);
    }

    function pauseAutomatically() {
      if (video && !video.paused) {
        automaticPauses++;
        video.pause();
      }
    }

    const sync = () => {
      if (!unobstructed()) {
        pauseAutomatically();
        return;
      }
      if (!video.hasAttribute('src')) {
        video.src = mobileSrc && window.matchMedia('(max-width: 767px)').matches ? mobileSrc : src;
      }
      if (auto.current && !manuallyPaused && video.paused && !video.ended && !video.error) {
        // Browsers that restrict autoplay still expose the native play control.
        void video.play().catch(() => {});
      }
    };

    changeAutoplay.current = () => {
      manuallyPaused = false;
      if (auto.current) sync();
      else pauseAutomatically();
    };
    const onPause = () => {
      if (automaticPauses > 0) automaticPauses--;
      else if (!video.ended && unobstructed()) manuallyPaused = true;
    };
    const keepOneSoundtrack = () => {
      if (video.muted || video.volume === 0 || video.paused) return;
      video.closest('.p25')?.querySelectorAll<HTMLVideoElement>('.dashboard-auto-video video').forEach(other => {
        if (other !== video && !other.muted) other.muted = true;
      });
    };
    const onPlay = () => {
      manuallyPaused = false;
      if (unobstructed()) keepOneSoundtrack();
      else pauseAutomatically();
    };
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      sync();
    }, { threshold: [0, 0.25] });
    visibility.observe(video);
    const dialogs = new MutationObserver(records => {
      if (records.some(record => record.target instanceof HTMLDialogElement)) sync();
    });
    dialogs.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
    document.addEventListener('visibilitychange', sync);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('volumechange', keepOneSoundtrack);
    return () => {
      changeAutoplay.current = null;
      visibility.disconnect();
      dialogs.disconnect();
      document.removeEventListener('visibilitychange', sync);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('volumechange', keepOneSoundtrack);
      video.pause();
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
    };
  }, [src, mobileSrc]);

  return <div className={'dashboard-auto-video ' + className}>
    <video ref={player} controls={controls} muted playsInline loop={loop} preload="none"
      aria-label={label} poster={poster}
      onError={event => setFailedSource(event.currentTarget.getAttribute('src') ?? '')}
      onPlaying={() => setFailedSource('')} />
    {failedSource && (failedSource === src || failedSource === mobileSrc) &&
      <p role="status">This film couldn’t play. <a href={failedSource} target="_blank" rel="noreferrer">Open the video file</a></p>}
  </div>;
}
