import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Download, Film, Pause, Play } from 'lucide-react';
import MediaCapture from '../MediaCapture';
import type { StudioRequest } from '../../../pages/RoleStudio';
import type { DeskProps } from './ShiftDesk';

type MediaKind = 'photo' | 'video';
export function ShiftBadgeCapture({
  locale,
  act,
  upload,
}: DeskProps & { upload: (kind: MediaKind, file: File) => Promise<string> }) {
  const ar = locale === 'ar';
  const [agree, setAgree] = useState(false);
  const [files, setFiles] = useState<Record<MediaKind, File | null>>({ photo: null, video: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ids = useRef(new WeakMap<File, string>());
  async function save() {
    if (!agree || !files.photo || !files.video || busy) return;
    setBusy(true);
    setError('');
    try {
      const id = async (kind: MediaKind, file: File) => {
        const saved = ids.current.get(file);
        if (saved) return saved;
        const result = await upload(kind, file);
        ids.current.set(file, result);
        return result;
      };
      const photo = await id('photo', files.photo);
      const video = await id('video', files.video);
      await act('save', { photo, video, cameraConsent: true });
    } catch {
      setError(
        ar
          ? 'تعذّر حفظ الملفات. احتفظنا باختياراتك، حاول مجدداً.'
          : 'Your files are still selected. Try saving them again.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset className="shift-media" disabled={busy}>
      <label className="shift-check">
        <input
          type="checkbox"
          checked={agree}
          onChange={(e) => {
            setAgree(e.target.checked);
            if (!e.target.checked) setFiles({ photo: null, video: null });
          }}
        />
        {ar
          ? 'أوافق على مشاركة صورتي وفيديو إجابتي مع فريق المراجعة.'
          : 'I agree to share my badge photo and video answer with the review team.'}
      </label>
      {agree &&
        (['photo', 'video'] as const).map((kind) => (
          <section key={kind} className="shift-media-slot" data-kind={kind}>
            <header>
              {kind === 'photo' ? <Camera size={18} /> : <Film size={18} />}
              <h3>
                {kind === 'photo'
                  ? ar
                    ? 'صورة البطاقة'
                    : 'Badge photo'
                  : ar
                    ? 'إجابتي المصوّرة'
                    : 'My video answer'}
              </h3>
              <span>
                {files[kind] ? <Check aria-label={ar ? 'جاهز' : 'Ready'} /> : ar ? 'مطلوب' : 'Required'}
              </span>
            </header>
            <small>
              {kind === 'photo'
                ? 'JPG / PNG · 1 MB'
                : ar
                  ? '٤٥–٦٠ ثانية · MP4 / WebM · ٣ ميغابايت'
                  : 'Aim for 45–60 seconds · MP4 / WebM · 3 MB'}
            </small>
            <MediaCapture
              kind={kind}
              locale={locale}
              value={files[kind]}
              onChange={(file) => setFiles((prev) => ({ ...prev, [kind]: file }))}
              disabled={busy}
              maxSeconds={60}
            />
          </section>
        ))}
      {error && <p role="alert">{error}</p>}
      <button
        className="shift-send"
        type="button"
        data-move="save"
        onClick={save}
        disabled={!agree || !files.photo || !files.video || busy}
      >
        {busy ? (ar ? 'جارٍ الحفظ…' : 'Saving…') : ar ? 'احفظ الصورة والفيديو' : 'Save photo and video'}
        <Check size={16} />
      </button>
    </fieldset>
  );
}

export function ShiftReplay({ view, locale, act }: DeskProps) {
  const ar = locale === 'ar';
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [index, setIndex] = useState(0);
  const events = view.replay;
  useEffect(() => {
    if (!playing || !events.length) return;
    const interval = window.setInterval(
      () => {
        if (document.hidden) return;
        if (index === events.length - 1) {
          setPlaying(false);
          return;
        }
        setIndex(index + 1);
      },
      Math.max(700, Math.round(24000 / events.length)),
    );
    return () => clearInterval(interval);
  }, [playing, index, events.length]);
  const event = events[index];
  return (
    <>
      <div className="shift-replay" data-replay>
        {event && (
          <div key={index} className="shift-replay-frame">
            <time>{event.time}</time>
            <p>{event.text[locale]}</p>
          </div>
        )}
        {events.length > 1 && (
          <>
            <input
              type="range"
              min={0}
              max={events.length - 1}
              value={index}
              aria-label={ar ? 'تصفّح المناوبة' : 'Scrub shift replay'}
              onChange={(e) => {
                setPlaying(false);
                setIndex(+e.target.value);
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (!playing && index === events.length - 1) setIndex(0);
                setPlaying(!playing);
              }}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
              {playing ? (ar ? 'إيقاف مؤقت' : 'Pause replay') : ar ? 'تشغيل' : 'Play replay'}
            </button>
          </>
        )}
        <details>
          <summary>{ar ? 'كل لحظات مناوبتي' : 'Read my full shift'}</summary>
          <ol>
            {events.map((e, i) => (
              <li key={i}>
                <time>{e.time}</time>
                {e.text[locale]}
              </li>
            ))}
          </ol>
        </details>
      </div>
      <button className="shift-send" data-move="finish" type="button" onClick={() => act('finish')}>
        {ar ? 'استلم بطاقتي' : 'Collect my Organizer Card'}
        <Check size={16} />
      </button>
    </>
  );
}

export function OrganizerCard({
  view,
  locale,
  request,
}: Pick<DeskProps, 'view' | 'locale'> & { request: StudioRequest }) {
  const ar = locale === 'ar';
  const [src, setSrc] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const portrait = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let live = true;
    request<{ src: string }>('shift-photo')
      .then((v) => {
        if (live) setSrc(v.src);
      })
      .catch(() => {
        if (live)
          setError(
            ar ? 'تعذّر تحميل الصورة. أعد فتح الدعوة.' : 'Reopen the invitation to load your badge photo.',
          );
      });
    return () => {
      live = false;
    };
  }, [request, ar]);
  const moments = view.cardMoments.slice(0, 3);
  async function download() {
    const image = portrait.current;
    if (!image || saving) return;
    setSaving(true);
    try {
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 880;
      canvas.height = 1120;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error();
      const x = ar ? 820 : 60;
      ctx.fillStyle = '#f4e7d6';
      ctx.fillRect(0, 0, 880, 1120);
      ctx.fillStyle = '#cc392d';
      ctx.fillRect(0, 0, 880, 18);
      ctx.direction = ar ? 'rtl' : 'ltr';
      ctx.textAlign = ar ? 'right' : 'left';
      ctx.fillStyle = '#2a211f';
      ctx.font = 'bold 34px Arial';
      ctx.fillText('TEDxAmman   /   2027', x, 92);
      const size = Math.min(image.naturalWidth, image.naturalHeight);
      ctx.drawImage(
        image,
        (image.naturalWidth - size) / 2,
        (image.naturalHeight - size) / 2,
        size,
        size,
        60,
        138,
        260,
        260,
      );
      ctx.fillStyle = '#be372c';
      ctx.font = 'bold 30px Arial';
      ctx.fillText(ar ? 'بطاقة المنظّم' : 'Organizer Card', x, 468);
      let y = 534;
      const lines = (text: string, font: string, lineHeight: number) => {
        ctx.font = font;
        let line = '';
        for (const word of text.split(/\s+/)) {
          const next = line ? line + ' ' + word : word;
          if (line && ctx.measureText(next).width > 760) {
            ctx.fillText(line, x, y, 760);
            y += lineHeight;
            line = word;
          } else line = next;
        }
        if (line) {
          ctx.fillText(line, x, y, 760);
          y += lineHeight;
        }
      };
      ctx.fillStyle = '#211a18';
      lines(view.name, 'bold 56px Arial', 64);
      for (const m of moments) {
        y += 19;
        lines(m[locale], '32px Arial', 43);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'TEDxAmman-2027-Organizer-Card.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setError(ar ? 'تعذّر حفظ البطاقة. حاول مجدداً.' : 'The card could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <article className="shift-card" data-organizer-card>
        <div className="shift-card-brand">
          <b>TEDx</b>Amman <span>2027</span>
        </div>
        {src && <img ref={portrait} src={src} alt={ar ? 'صورة بطاقتي' : 'My badge photo'} />}
        <small>{ar ? 'بطاقة المنظّم' : 'Organizer Card'}</small>
        <h2>{view.name}</h2>
        <ul>
          {moments.map((m, i) => (
            <li key={i}>{m[locale]}</li>
          ))}
        </ul>
      </article>
      <button type="button" disabled={!src || saving} className="shift-send" onClick={download}>
        <Download size={16} />
        {ar ? 'احفظ صورة البطاقة' : 'Save card as image'}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
