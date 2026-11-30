import { paymentLibrary } from '../lib/payment-library';

export interface UnifiedPayments {
  show(options: { containers: { paymentSelection: string } }): Promise<string>;
  complete(token: string): Promise<unknown>;
  dispose?(): void | Promise<void>;
}
type Accept = (token: string) => Promise<{ unifiedPayments(): Promise<UnifiedPayments> }>;

export async function disposePaymentWidget(widget: UnifiedPayments | null) {
  try { await widget?.dispose?.(); } catch { /* Checkout may already have removed its frame. */ }
}

// A shared promise also covers a second checkout while the same script is loading.
let loaded: { url: string; integrity: string; promise: Promise<Accept> } | undefined;

export function loadPaymentSdk(url: string, integrity: string): Promise<Accept> {
  const library = paymentLibrary(url, integrity);
  if (loaded?.url === library.url && loaded.integrity === library.integrity) return loaded.promise;
  const script = document.createElement('script');
  script.src = library.url;
  script.integrity = library.integrity;
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  script.async = true;
  const promise = new Promise<Accept>((resolve, reject) => {
    const fail = () => {
      script.remove();
      if (loaded?.promise === promise) loaded = undefined;
      reject(new Error('The secure payment form could not load. Please try again.'));
    };
    script.onerror = fail;
    script.onload = () => {
      const accept = (window as Window & { Accept?: Accept }).Accept;
      if (typeof accept === 'function') resolve(accept);
      else fail();
    };
  });
  loaded = { ...library, promise };
  document.head.appendChild(script);
  return promise;
}
