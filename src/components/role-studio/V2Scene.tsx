import { useEffect, useState, useSyncExternalStore } from 'react';
import { MapPin, Pause, Play } from 'lucide-react';
import { AmbientVideo } from '../AmbientVideo';
import type { V2Locale } from './V2Types';
import theatrePhoto from '../../assets/moments/2025/roman-theatre-concert-1600.webp';
import venue from '../../assets/ambient/venue-desktop.mp4';
import venuePoster from '../../assets/ambient/venue-desktop-poster.webp';
import venueMobile from '../../assets/ambient/venue-mobile.mp4';
import venueMobilePoster from '../../assets/ambient/venue-mobile-poster.webp';
import arrivals from '../../assets/ambient/gathering-arrivals.mp4';
import arrivalsPoster from '../../assets/ambient/gathering-arrivals-poster.jpg';
import speaker from '../../assets/ambient/speakers-desktop.mp4';
import speakerPoster from '../../assets/ambient/speakers-desktop-poster.webp';
import speakerMobile from '../../assets/ambient/speakers-mobile.mp4';
import speakerMobilePoster from '../../assets/ambient/speakers-mobile-poster.webp';
import performance from '../../assets/ambient/violin.mp4';
import performancePoster from '../../assets/ambient/violin-poster.webp';
import hospitality from '../../assets/ambient/afters-conversations.mp4';
import hospitalityPoster from '../../assets/ambient/afters-conversations-poster.jpg';
import './V2Scene.css';

interface Scene {
  en: string; ar: string; src: string; poster: string; mobileSrc?: string; mobilePoster?: string;
}
const venueScene: Scene = { en:'The Roman Theatre', ar:'المدرّج الروماني', src:venue, poster:venuePoster, mobileSrc:venueMobile, mobilePoster:venueMobilePoster };
const arrivalScene: Scene = { en:'Arriving at the theatre', ar:'الوصول إلى المدرّج', src:arrivals, poster:arrivalsPoster };
const teamScenes: Record<string, Scene> = {
  curation: { en:'The speaker on stage', ar:'المتحدّث على المسرح', src:speaker, poster:speakerPoster, mobileSrc:speakerMobile, mobilePoster:speakerMobilePoster },
  partnerships: { en:'Conversations at The Afters', ar:'لقاءات ما بعد المؤتمر', src:hospitality, poster:hospitalityPoster },
  social: { en:'A live violin performance', ar:'عزف حيّ على الكمان', src:performance, poster:performancePoster },
  cx: arrivalScene, swat: arrivalScene, international: arrivalScene,
};

function connection() {
  return (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean; effectiveType?: string } }).connection;
}
function prefersStill() {
  const network = connection();
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!network?.saveData || ['slow-2g','2g'].includes(network?.effectiveType ?? '');
}
function subscribeToPreferences(notify: () => void) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const network = connection();
  motion.addEventListener('change',notify);
  network?.addEventListener('change',notify);
  return () => { motion.removeEventListener('change',notify); network?.removeEventListener('change',notify); };
}

export default function V2Scene({ stage, teamId, locale }: { stage: number; teamId?: string; locale: V2Locale }) {
  const useStill = useSyncExternalStore(subscribeToPreferences,prefersStill,() => true);
  const [paused,setPaused] = useState(false);
  const [writing,setWriting] = useState(false);
  const [unavailable,setUnavailable] = useState('');
  const film = stage === 0 ? venueScene : stage === 3 ? arrivalScene : stage === 4 ? teamScenes[teamId ?? ''] ?? venueScene : undefined;
  const title = film?.[locale] ?? venueScene[locale];
  const ar = locale === 'ar';
  const canPlay = !!film && !useStill;
  useEffect(() => {
    if (!canPlay) return;
    function focusChanged() {
      setWriting(document.activeElement instanceof Element && document.activeElement.matches('.rs-v2 textarea'));
    }
    function leaving() { queueMicrotask(focusChanged); }
    focusChanged();
    document.addEventListener('focusin',focusChanged);
    document.addEventListener('focusout',leaving);
    return () => {
      document.removeEventListener('focusin',focusChanged);
      document.removeEventListener('focusout',leaving);
    };
  },[canPlay]);

  const retry = !!film && unavailable === film.src;
  const buttonLabel = paused || retry ? (ar ? 'تشغيل المشاهد' : 'Play scenes') : (ar ? 'إيقاف المشاهد مؤقتاً' : 'Pause scenes');
  function toggle() {
    if (retry) { setUnavailable(''); setPaused(false); }
    else setPaused(value => !value);
  }
  return <aside className="rs-scene v2-scene" aria-label={ar ? 'موقع المناوبة' : 'Shift setting'} data-writing={writing || undefined}>
    {film && canPlay ? <AmbientVideo key={film.src} src={film.src} mobileSrc={film.mobileSrc} poster={film.poster}
      mobilePoster={film.mobilePoster} description={title} priority={stage === 0}
      paused={paused || writing || retry} onUnavailable={() => setUnavailable(film.src)} />
      : <picture key={film?.poster || theatrePhoto} className="v2-scene-still">
        {film?.mobilePoster && <source media="(max-width:767px)" srcSet={film.mobilePoster} />}
        <img src={film?.poster ?? theatrePhoto} alt="" width="1600" height="1067" />
      </picture>}
    {canPlay && <button type="button" className="v2-scene-control" onClick={toggle}>
      {paused || retry ? <Play size={14} aria-hidden="true"/> : <Pause size={14} aria-hidden="true"/>}{buttonLabel}
    </button>}
    <div className="rs-scene-caption" key={'caption-' + (film?.src ?? 'still')}><span><MapPin size={15} aria-hidden="true"/>{ar ? 'عمّان · أرشيف ٢٠٢٥' : 'Amman · 2025 archive'}</span><strong>{title}</strong></div>
  </aside>;
}
