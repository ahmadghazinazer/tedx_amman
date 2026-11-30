import type { SupabaseClient } from '@supabase/supabase-js';
import { paymentLibrary, type CardGatewayMode } from '../../src/lib/payment-library';
import { resultVerification } from './bae-signatures';
import { webhookKeysReady } from './bae-webhook';

export function bankEnvironment(env: Record<string, string | undefined>): CardGatewayMode | null {
  const mode = env.ETIHAD_ENV;
  if (mode !== 'production' && mode !== 'sandbox') return null;
  if ((env.CONTEXT === 'production') !== (mode === 'production')) return null;
  return mode;
}

export function configuredCardGateway(env: Record<string, string | undefined> = process.env): CardGatewayMode | null {
  const mode = bankEnvironment(env);
  if (!mode || !env.ETIHAD_AUTH_TOKEN?.trim()) return null;
  if (mode === 'production' && (env.ETIHAD_CHECKOUT_ENABLED !== 'true' || !webhookKeysReady(env))) return null;
  return resultVerification(env.ETIHAD_RESULT_VERIFICATION, mode) ? mode : null;
}

export async function readyCardGateway(db: SupabaseClient | null): Promise<CardGatewayMode | null> {
  const mode = configuredCardGateway();
  if (!db || !mode) return null;
  try {
    const {data,error} = await db.from('bae_merchant_environment').select('environment')
      .eq('singleton',true).maybeSingle();
    return !error && data?.environment === mode ? mode : null;
  } catch { return null; }
}

export async function requestBankCapture(
  mode: CardGatewayMode, token: string, targetOrigin: string, amount: number, currency: string, fetcher = fetch,
) {
  const origin = new URL(targetOrigin);
  if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Hosted checkout requires an exact HTTPS origin.');
  }
  const endpoint = mode === 'production'
    ? 'https://merchant-order-token.bankaletihad.com/v1/payments/app2/capture-context'
    : 'https://merchant-order-token.baelab.net/v1/payments/capture-context';
  const response = await fetcher(endpoint, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json', Accept:'application/json', Authorization:token},
    body:JSON.stringify({targetOrigins:[origin.origin], totalAmount:amount.toFixed(3), currency, withDecode:true}),
  });
  if (!response.ok) throw new Error('Bank capture context request failed.');
  return readCaptureContext(await response.json(), mode);
}

export function readCaptureContext(value: unknown, mode: CardGatewayMode) {
  if (!value || typeof value !== 'object') throw new Error('Invalid bank capture context.');
  const { token, clientLibrary, clientLibraryIntegrity } = value as Record<string, unknown>;
  if (typeof token !== 'string' || !token.trim() || /\s/.test(token)) throw new Error('Invalid bank capture token.');
  const library = paymentLibrary(clientLibrary, clientLibraryIntegrity, mode);
  return { token, clientLibrary: library.url, clientLibraryIntegrity: library.integrity };
}
