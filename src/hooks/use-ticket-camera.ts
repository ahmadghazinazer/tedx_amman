import { useCallback, useEffect, useRef, useState } from 'react';
import type { Html5Qrcode } from 'html5-qrcode';

export function useTicketCamera(elementId: string, enabled: boolean) {
  const reader = useRef<Html5Qrcode | null>(null);
  const generation = useRef(0);
  const starting = useRef(false);
  const paused = useRef(false);
  const started = useRef(false);
  const [state, setState] = useState<'idle' | 'starting' | 'running' | 'stopping'>('idle');
  const [error, setError] = useState('');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState('');

  const stop = useCallback(async () => {
    const current = ++generation.current;
    const scanner = reader.current;
    reader.current = null;
    paused.current = false;
    if (scanner && started.current) {
      started.current = false;
      setState('stopping');
      await scanner.stop().catch(() => {});
    }
    if (generation.current === current) setState('idle');
  }, []);

  useEffect(() => {
    if (!enabled) void stop();
    return () => { void stop(); };
  }, [enabled, stop]);

  async function start(onDecode: (ticket: string) => void, selected = deviceId) {
    if (!enabled || starting.current || reader.current) return;
    starting.current = true;
    const current = ++generation.current;
    setError('');
    setState('starting');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (current !== generation.current) return;
      const scanner = new Html5Qrcode(elementId);
      reader.current = scanner;
      // A disconnected camera must not prevent the next attempt with the default device.
      const available = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []) || [];
      let preferred = selected;
      if (!preferred) {
        try { preferred = localStorage.getItem('ticket-camera-id') || ''; } catch { /* Device storage is optional. */ }
      }
      if (current !== generation.current) return;
      const source = preferred && available.some(device => device.deviceId === preferred) ? preferred : { facingMode: 'environment' };
      await scanner.start(source, { fps: 10, qrbox: { width: 240, height: 240 } }, onDecode, undefined);
      if (current !== generation.current) {
        await scanner.stop().catch(() => {});
        return;
      }
      started.current = true;
      setState('running');
      try {
        const activeId = scanner.getRunningTrackSettings().deviceId || '';
        setDeviceId(activeId);
        if (activeId) localStorage.setItem('ticket-camera-id', activeId);
      } catch { /* Device metadata and storage are optional. */ }
      void navigator.mediaDevices?.enumerateDevices?.().then(list => {
        if (current === generation.current) setDevices(list.filter(device => device.kind === 'videoinput'));
      }).catch(() => {});
    } catch {
      if (current === generation.current) {
        reader.current = null;
        setState('idle');
        setError('Camera unavailable. Allow camera access and try again, or enter the ticket ID below.');
      }
    } finally {
      starting.current = false;
    }
  }

  const pause = useCallback(() => {
    if (reader.current?.isScanning && !paused.current) {
      reader.current.pause(true);
      paused.current = true;
    }
  }, []);

  const resume = useCallback(() => {
    if (reader.current?.isScanning && paused.current) {
      reader.current.resume();
      paused.current = false;
    }
  }, []);

  return { start, stop, pause, resume, state, error, devices, deviceId, setDeviceId };
}
