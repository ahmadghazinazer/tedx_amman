import { useEffect, useRef, useState } from 'react';

// Each job owns its worker so a replaced photo cannot finish in the next
// member's form. Termination also releases the model's working memory.
function removeBackground(photo: Blob, signal: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./portrait-cutout.worker.ts', import.meta.url), { type: 'module' });
    const abort = () => {
      worker.terminate();
      reject(new DOMException('Portrait selection changed.', 'AbortError'));
    };
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }: MessageEvent<Blob | string>) => {
      signal.removeEventListener('abort', abort);
      worker.terminate();
      if (data instanceof Blob) resolve(data);
      else reject(new Error(data));
    };
    worker.onerror = () => {
      signal.removeEventListener('abort', abort);
      worker.terminate();
      reject(new Error('The portrait editor could not process this photo.'));
    };
    worker.postMessage(photo);
  });
}

async function decodePhoto(blob: Blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function usePortraitCutout(setMessage: (text: string) => void, setError: (text: string) => void) {
  const current = useRef<AbortController | null>(null);
  const [cutoutImage, setImage] = useState<HTMLImageElement | null>(null);
  const [processing, setProcessing] = useState(false);
  useEffect(() => () => current.current?.abort(), []);

  function clear() {
    current.current?.abort();
    current.current = null;
    setImage(null);
    setProcessing(false);
  }

  async function select(file: File, showOriginal: (image: HTMLImageElement) => void) {
    clear();
    const controller = new AbortController();
    current.current = controller;
    setProcessing(true);
    setMessage('Removing the photo background…');
    setError('');
    try {
      const source = await decodePhoto(file);
      if (controller.signal.aborted) return;
      showOriginal(source);
      const mask = await removeBackground(file, controller.signal);
      const image = await decodePhoto(mask);
      if (controller.signal.aborted) return;
      setImage(image);
      setMessage('Background removed. Your portrait is ready to adjust.');
    } catch {
      if (!controller.signal.aborted) {
        setMessage('');
        setError('Background removal failed. You can choose another photo or use the original.');
      }
    } finally {
      if (!controller.signal.aborted) setProcessing(false);
    }
  }
  return { cutoutImage, processing, clear, select };
}
