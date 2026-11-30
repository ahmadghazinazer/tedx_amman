import {monitoredService} from '../shared/service-health';
import type { Config } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import type { EmailDeliveryJob } from '../shared/email-jobs';

export default async () => {
  // Explicit rollout switch: preview deployments and local work never send jobs.
  if (process.env.EMAIL_JOBS_ENABLED !== 'true') return;
  const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '', {
    db: { retry: false },
    global: { fetch: (input,init) => fetch(input,{ ...init,signal: init?.signal ? AbortSignal.any([init.signal,AbortSignal.timeout(5000)]) : AbortSignal.timeout(5000) }) },
  });
  await monitoredService(db,'email-dispatch',async () => {
    let stage = 'sponsorship-preparation';
    try {
      const {syncSponsorshipCalendar}=await import('../shared/sponsor-calendar');
      await syncSponsorshipCalendar(db);
      stage='calendar-team-invitations';
      const {processSponsorTeamInvitations}=await import('../shared/sponsor-meeting-actions');
      await processSponsorTeamInvitations(db);
      stage='calendar-scheduling';
      const {processSponsorMeetingOperations}=await import('../shared/sponsor-meeting-scheduler');
      await processSponsorMeetingOperations(db);
      const {prepareSponsorshipNotifications}=await import('../shared/sponsor-notifications');
      await prepareSponsorshipNotifications(db);
      stage='curation-calendar';
      const {processCurationCalendar}=await import('../shared/curation-calendar');
      await processCurationCalendar(db);
      stage='curation-notifications';
      const {prepareCurationNotifications}=await import('../shared/curation-notifications');
      await prepareCurationNotifications(db);
      stage='queue-preparation';
      // Housekeeping must run even on idle minutes. This does not lease jobs.
      const { data: ready, error: prepareError } = await db.rpc('prepare_email_dispatch');
      if (prepareError) throw new Error('Email queue preparation is unavailable. Apply phase 41 before rollout.');
      if (ready === false) return 0;
      if (ready !== true) throw new Error('Email queue readiness could not be verified.');

      // Keep SMTP and delivery dependencies off the idle execution path.
      // Authenticate before claiming, preserving queued jobs during outages.
      stage = 'smtp-preflight';
      const { verifyRuntimeSmtp } = await import('../shared/smtp-runtime');
      await verifyRuntimeSmtp();
      stage = 'queue-claim';
      const { data, error } = await db.rpc('claim_email_jobs');
      if (error) throw new Error('Unable to claim email jobs');
      const jobs = (data || []) as EmailDeliveryJob[];
      if (!jobs.length) return 0;
      stage = 'delivery';
      const { processEmailJob } = await import('../shared/email-jobs');
      // Proposal PDFs are large: serialize this batch to keep MIME buffers within
      // the Free Worker's memory allowance and finish inside the two-minute lease.
      const results:PromiseSettledResult<unknown>[]=[];
      if(jobs.some(job=>['BAE_PAID_TICKET','PARTNERSHIP_EMAIL','CURATION_OUTREACH'].includes(String(job.context?.kind)))){
        for(const job of jobs)results.push(...await Promise.allSettled([processEmailJob(db,job)]));
      }else results.push(...await Promise.allSettled(jobs.map(job => processEmailJob(db,job))));
      if (results.some(result => result.status === 'rejected')) throw new Error('Some email jobs require reconciliation.');
      return results.length;
    } catch (error) {
      // A safe stage marker makes caught failures useful without provider data.
      console.error(JSON.stringify({ event: 'email_dispatch_failure', stage }));
      throw error;
    }
  });
};

// Netlify scheduled functions are not publicly invocable in production.
export const config: Config = { schedule: '* * * * *' };
