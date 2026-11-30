import type { Config } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';

export default async () => {
  if (process.env.CONTEXT !== 'production' || process.env.ETIHAD_ENV !== 'production' || !process.env.BAE_WEBHOOK_SIGNATURE_KEY_ID) return;
  const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  const { error } = await db.rpc('process_bae_webhook_backlog');
  if (error) throw new Error('Stored payment notifications could not be reconciled.');
  const {data:counts,error:reviewError} = await db.rpc('bae_reconciliation_counts');
  if (reviewError) throw new Error('Bank review counts unavailable.');
  if (counts && (counts.unmatched || counts.pending_over_15m || counts.conflicts)) {
    console.warn('Bank payments awaiting review.',counts);
  }
  const {error:pruneError} = await db.rpc('prune_bae_notification_quarantine');
  if (pruneError) throw new Error('Bank notification quarantine cleanup failed.');
};

export const config: Config = { schedule: '*/5 * * * *' };
