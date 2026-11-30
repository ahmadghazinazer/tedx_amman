import { useCallback, useEffect, useId, useRef, useState } from 'react';
import './media-capture.css';

type Props = { kind: 'photo' | 'video'; value: File | null; onChange: (file: File | null) => void; disabled?: boolean; locale?: 'ar' | 'en'; maxSeconds?: 30 | 60 };
export default function MediaCapture({ kind, value, onChange, disabled, locale = 'en', maxSeconds = 30 }: Props) {
  const isPhoto = kind === 'photo';
  const ar = locale === 'ar';
  const t = (english: string, arabic: string) => ar ? arabic : english;
  const inputId = useId();
  const preview = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const version = useRef(0);
  const [mode, setMode] = useState<'idle' | 'opening' | 'ready' | 'recording'>('idle');
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  const [elapsed, setElapsed] = useState(0);

  const release = useCallback(() => {
    version.current++;
    const current = recorder.current;
    if (current && current.state !== 'inactive') current.stop();
    recorder.current = null;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  }, []);
  const cancel = useCallback(() => { release(); setMode('idle'); }, [release]);
  useEffect(() => {
    function hidden() { if (document.hidden) cancel(); }
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', cancel);
    return () => {
      release();
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', cancel);
    };
  }, [release, cancel]);
  useEffect(() => {
    const next = value ? URL.createObjectURL(value) : '';
    setUrl(next);
    return () => { if (next) URL.revokeObjectURL(next); };
  }, [value]);
  useEffect(() => {
    if (preview.current && stream.current) preview.current.srcObject = stream.current;
  }, [mode]);
  useEffect(() => {
    if (mode !== 'recording') return;
    const start = Date.now();
    const timer = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - start) / 1000);
      setElapsed(seconds);
      if (seconds >= maxSeconds && recorder.current?.state === 'recording') recorder.current.stop();
    }, 200);
    return () => clearInterval(timer);
  }, [mode, maxSeconds]);

  async function openCamera() {
    cancel();
    const request = version.current;
    setError(''); setMode('opening');
    try {
      if (!navigator.mediaDevices?.getUserMedia || (!isPhoto && typeof MediaRecorder === 'undefined')) throw new Error();
      const live = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 20 } },
        audio: !isPhoto,
      });
      if (request !== version.current) { live.getTracks().forEach(track => track.stop()); return; }
      stream.current = live;
      setMode('ready');
    } catch {
      if (request !== version.current) return;
      cancel(); setError(t('Camera unavailable. Choose a file from your device.', 'تعذّر فتح الكاميرا. اختر ملفاً من جهازك.'));
    }
  }

  async function takePhoto() {
    const live = preview.current;
    if (!live?.videoWidth) { setError(t('Wait a moment for the preview and try again.', 'انتظر حتى تظهر المعاينة ثم حاول مجدداً.')); return; }
    const canvas = document.createElement('canvas');
    canvas.width = live.videoWidth; canvas.height = live.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) { cancel(); setError(t('Photo capture is unavailable. Choose a file instead.', 'تعذّر التقاط الصورة. يمكنك اختيار ملف.')); return; }
    const request = version.current;
    context.drawImage(live, 0, 0);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    if (request !== version.current) return;
    cancel();
    if (blob) { onChange(new File([blob], 'portrait.jpg', { type: 'image/jpeg' })); setError(''); }
    else setError(t('The photo could not be captured. Try again or choose a file.', 'تعذّر التقاط الصورة. حاول مجدداً أو اختر ملفاً.'));
  }

  function record() {
    if (!stream.current) return;
    const request = version.current;
    try {
      const type = ['video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(t => MediaRecorder.isTypeSupported(t));
      const current = new MediaRecorder(stream.current, { ...(type && { mimeType: type }), videoBitsPerSecond: maxSeconds === 60 ? 300000 : 500000, audioBitsPerSecond: maxSeconds === 60 ? 32000 : 48000 });
      recorder.current = current;
      const parts: Blob[] = [];
      current.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      current.onerror = () => { if (request === version.current) { cancel(); setError(t('Recording stopped. Try again or choose a video file.', 'توقف التسجيل. حاول مجدداً أو اختر ملف فيديو.')); } };
      current.onstop = () => {
        if (request !== version.current) return;
        const mime = (current.mimeType || parts[0]?.type || '').split(';')[0];
        const file = new File(parts, mime === 'video/mp4' ? 'handover.mp4' : 'handover.webm', { type: mime });
        cancel(); choose(file);
      };
      current.start(250); setElapsed(0); setMode('recording');
    } catch { cancel(); setError(t('This browser could not record. Choose a video file.', 'تعذّر التسجيل بهذا المتصفح. اختر ملف فيديو.')); }
  }

  function choose(file: File) {
    const allowed = isPhoto ? ['image/jpeg', 'image/png'] : ['video/webm', 'video/mp4'];
    const limit = isPhoto ? 1 : 3;
    if (!allowed.includes(file.type) || !file.size || file.size > limit * 1024 * 1024) {
      setError(t(`Choose a ${isPhoto ? 'JPG or PNG' : 'WebM or MP4'} file up to ${limit} MB.`, `اختر ملف ${isPhoto ? 'JPG / PNG' : 'WebM / MP4'} بحجم أقصاه ${limit} ميغابايت.`)); return;
    }
    setError(''); onChange(file);
  }

  return <div className="studio-capture">
    {mode === 'ready' || mode === 'recording' ? <video ref={preview} className="studio-camera" aria-label={t('Live camera preview', 'معاينة الكاميرا المباشرة')} autoPlay muted playsInline />
      : url && (isPhoto ? <img src={url} alt={t('Your selected portrait', 'الصورة التي اخترتها')} /> : <video aria-label={t('Review your recording', 'معاينة التسجيل')} src={url} controls playsInline />)}
    <div className="studio-capture-tools">
      {mode === 'idle' && <>
        <button type="button" disabled={disabled} onClick={openCamera}>{value ? t('Retake', 'إعادة الالتقاط') : isPhoto ? t('Open camera', 'فتح الكاميرا') : t('Open camera & microphone', 'فتح الكاميرا والميكروفون')}</button>
        <label htmlFor={inputId}>{t('Choose a file', 'اختر ملفاً')}</label>
        <input id={inputId} type="file" disabled={disabled} accept={isPhoto ? 'image/jpeg,image/png' : 'video/webm,video/mp4'} onChange={e => { const file = e.target.files?.[0]; if (file) choose(file); e.target.value = ''; }} />
        {value && <button type="button" disabled={disabled} onClick={() => { onChange(null); setError(''); }}>{isPhoto ? t('Remove photo', 'إزالة الصورة') : t('Remove video', 'إزالة الفيديو')}</button>}
      </>}
      {mode === 'opening' && <span role="status">{t('Waiting for camera permission…', 'بانتظار إذن استخدام الكاميرا…')}</span>}
      {mode === 'ready' && <button type="button" onClick={isPhoto ? takePhoto : record}>{isPhoto ? t('Take photo', 'التقاط صورة') : t('Start recording', 'بدء التسجيل')}</button>}
      {mode === 'recording' && <button type="button" onClick={() => { if (recorder.current?.state === 'recording') recorder.current.stop(); }}>{t('Stop recording', 'إيقاف التسجيل')} · {elapsed} / {maxSeconds} {t('s', 'ث')}</button>}
      {mode !== 'idle' && <button type="button" onClick={cancel}>{t('Cancel', 'إلغاء')}</button>}
    </div>
    {error && <p role="alert">{error}</p>}
  </div>;
}
