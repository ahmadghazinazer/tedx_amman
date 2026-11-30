import type { HandlerEvent } from '@netlify/functions';
import { BAE_WEBHOOK_MAX_BYTES } from '../../src/lib/bae-webhook-limits';
import { createClient } from '@supabase/supabase-js';
import { readBaeNotification, UnreadableNotification, WebhookError } from '../shared/bae-webhook';

function liveDatabase() {
  if (process.env.ETIHAD_ENV !== 'production' || process.env.CONTEXT !== 'production') throw new WebhookError(503);
  return createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',process.env.SUPABASE_SERVICE_ROLE_KEY || '');
}

export async function handler(event: HandlerEvent, context?: {waitUntil?: (task:Promise<void>) => void}) {
  const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain', Allow: 'POST' };
  const respond = (statusCode:number) => ({statusCode,headers,body:statusCode===200?'OK':''});
  if (event.httpMethod!=='POST') return respond(405);
  try {
    const raw = Buffer.from(event.body || '',event.isBase64Encoded?'base64':'utf8');
    if (raw.length > BAE_WEBHOOK_MAX_BYTES) return respond(413);
    const signature = event.headers['v-c-signature'] ?? event.headers['V-C-Signature'];
    const txn = readBaeNotification(raw,signature,process.env);
    if (!txn) {
      console.info('Bank al Etihad webhook test verified.');
      return respond(200);
    }
    const db = liveDatabase();
    const stored = await db.rpc('store_bae_webhook',{
      p_transaction_id:txn.transactionId,p_status:txn.status,p_response_code:txn.responseCode,
      p_amount:txn.amount,p_currency:txn.currency,p_approval_code:txn.approvalCode,
      p_trace_id:txn.traceId,p_submit_time:txn.submitTime,
    });
    if (stored.error || typeof stored.data !== 'boolean') throw new WebhookError(503);
    if (!stored.data) return respond(200);
    console.info('Bank notification recorded.',{traceId:txn.traceId,transactionId:txn.transactionId,status:txn.status});
    const reconcile = async () => {
      const result = await db.rpc('reconcile_bae_payment',{p_environment:'production',p_transaction_id:txn.transactionId});
      if (result.error) console.warn('Bank payment reconciliation queued for retry.',{traceId:txn.traceId});
    };
    // A scheduled sweep also picks up the committed row after a process restart.
    if (context?.waitUntil) context.waitUntil(reconcile());
    else await reconcile();
    return respond(200);
  } catch (error) {
    if (error instanceof UnreadableNotification) {
      try {
        const {error:storageError} = await liveDatabase().rpc('quarantine_bae_notification',{p_ciphertext:error.ciphertext});
        if (storageError) throw new Error();
        console.error('Authenticated bank notification could not be decrypted. Check the encryption keys and private quarantine.');
      } catch {
        console.error('Bank notification quarantine unavailable.');
      }
    } else {
      console.warn('Bank notification rejected.',{httpStatus:error instanceof WebhookError ? error.status : 503});
    }
    return respond(error instanceof WebhookError ? error.status : 503);
  }
}
