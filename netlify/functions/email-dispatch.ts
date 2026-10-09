import {monitoredService} from '../shared/service-health';
import { verifyRuntimeSmtp } from '../shared/smtp-runtime';
import type { Config } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { processEmailJob, type EmailDeliveryJob } from '../shared/email-jobs';

export default async () => {
  // Explicit rollout switch: preview deployments and local work never send jobs.
  if (process.env.EMAIL_JOBS_ENABLED !== 'true') return;
  const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '', {
    db: { retry: false },
    global: { fetch: (input,init) => fetch(input,{ ...init,signal: init?.signal ? AbortSignal.any([init.signal,AbortSignal.timeout(5000)]) : AbortSignal.timeout(5000) }) },
  });
  await monitoredService(db,'email-dispatch',async () => {
  // Leave jobs queued during SMTP outages so credential repair can resume them.
  await verifyRuntimeSmtp();
  // Clear expired/consumed encrypted invitation codes, retaining audit records.
  const {error:purgeError}=await db.rpc('purge_team_onboarding_secrets');
  if(purgeError)throw new Error('Onboarding secret retention is unavailable. Apply phase 33 before rollout.');
  const { data, error } = await db.rpc('claim_email_jobs');
  if (error) throw new Error('Unable to claim email jobs');
  const results = await Promise.allSettled((data as EmailDeliveryJob[] || []).map(job => processEmailJob(db,job)));
  if (results.some(result => result.status === 'rejected')) throw new Error('Some email jobs require reconciliation.');
  return results.length;
  });
};

// Netlify scheduled functions are not publicly invocable in production.
export const config: Config = { schedule: '* * * * *' };
