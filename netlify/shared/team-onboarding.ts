import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createInvitationCode, formatInvitationCode, hashInvitationCode } from './invitation-security';
import { decryptEmailPayload, encryptEmailPayload, type EncryptedEmailPayload } from './email-jobs';
import { buildInterviewAcceptanceEmail, buildInterviewRefusalEmail } from './interview-decision-emails';
import { renderOrganizerRegistrationReminderEmail } from './organizer-email-templates';
import { onboardingAge, type OnboardingCandidate } from '../../src/utils/team-onboarding';

export type OnboardingDecision = { candidateId: string; name: string; email: string; status: string; notes: string; expectedStatus: string };
export async function onboardingReport(db: SupabaseClient, adminId: string, roundId?: string) {
  const { data, error } = await db.rpc('admin_team_onboarding_report', { p_admin: adminId, p_round: roundId || null });
  if (error || !data || !Array.isArray(data.candidates)) throw new Error('Team onboarding is not available. Apply the prepared phase 33 migration before using these controls.');
  return data.candidates as OnboardingCandidate[];
}

export function onboardingRequestFingerprint(action: string, roundId: string | undefined, sendEmail: boolean,
  decisions: Array<{candidateId:string;status:string;notes:string}>) {
  return crypto.createHash('sha256').update(JSON.stringify({ action, roundId: roundId || null,
    sendEmail, decisions: decisions.map(({candidateId,status,notes}) => ({candidateId,status,notes})).sort((a,b) => a.candidateId.localeCompare(b.candidateId)) })).digest('hex');
}

/** Service-side only. Never returns invitation secrets to the dashboard. */
export async function applyOnboarding(db: SupabaseClient, input: {
  adminId: string; roundId?: string; ruleId?: string; requestKey: string; action: 'decide' | 'prepare' | 'remind'; sendEmail: boolean; decisions: OnboardingDecision[];
}) {
  const { data: preparation, error: preparationError } = await db.rpc('admin_team_onboarding_prepare', {
    p_admin: input.adminId, p_ids: input.decisions.map(d => d.candidateId),
  });
  if (preparationError || !Array.isArray(preparation)) throw new Error('Onboarding is not available. Apply the prepared phase 33 migration first.');
  const preparedById = new Map((preparation as Array<{ id: string; token_id: string | null; token_hash: string | null; encrypted_code: EncryptedEmailPayload | null; decided_at: string | null }>).map(c => [c.id, c]));
  const batchId = crypto.randomUUID();
  const items = [];
  for (const d of input.decisions) {
    let existingTokenId: string | null = null;
    let code: string | undefined;
    let tokenId: string = crypto.randomUUID();
    let tokenHash: string | undefined;
    let tokenLast4: string | undefined;
    let encryptedCode: EncryptedEmailPayload | undefined;
    if (d.status === 'approved') {
      const prepared = preparedById.get(d.candidateId);
      if (!prepared) throw new Error('Candidate is unavailable. Refresh before continuing.');
      existingTokenId = prepared.token_id;
      if (existingTokenId) {
        tokenId = existingTokenId;
        if (prepared.encrypted_code) {
          code = decryptEmailPayload(prepared.encrypted_code, tokenId).html;
          if (hashInvitationCode(code) !== prepared.token_hash) throw new Error('Original invitation verification failed. No changes were made.');
        }
      } else if (input.action !== 'remind') {
        const raw = createInvitationCode();
        code = formatInvitationCode(raw); tokenHash = hashInvitationCode(raw); tokenLast4 = raw.slice(-4);
        encryptedCode = encryptEmailPayload({ subject: 'Organizer invitation secret', html: code, audience: 'ONBOARDING_SECRET' }, tokenId);
      }
    }
    const html = input.action === 'remind'
      ? renderOrganizerRegistrationReminderEmail({ name: d.name, formattedCode: code, daysElapsed: onboardingAge(preparedById.get(d.candidateId) || { decided_at: null } as OnboardingCandidate) })
      : d.status === 'approved' ? buildInterviewAcceptanceEmail(d.name, code) : buildInterviewRefusalEmail(d.name);
    items.push({ ...d, ruleId: input.ruleId, existingTokenId, tokenId, hasOriginalCode:Boolean(code), tokenHash, tokenLast4, encryptedCode, jobId: crypto.randomUUID(),
      payload: input.sendEmail ? encryptEmailPayload({
        subject: input.action === 'remind' ? 'Reminder: Complete Your TEDxAmman Organizer Registration' : d.status === 'approved' ? 'Welcome to TEDxAmman — Complete Your Team Registration' : 'Your TEDxAmman Team Application Update',
        html, audience: input.action === 'remind' ? 'ORGANIZER_REMINDER' : 'TEAM_ONBOARDING',
        // Private access codes belong only to their recipient, never a CC list.
      }, batchId) : undefined });
  }
  const fingerprint = onboardingRequestFingerprint(input.action,input.roundId,input.sendEmail,input.decisions);
  const { data, error } = await db.rpc('admin_apply_team_onboarding', {
    p_admin: input.adminId, p_round: input.roundId || null, p_request: input.requestKey, p_fingerprint: fingerprint,
    p_batch: batchId, p_action: input.action, p_send: input.sendEmail, p_items: items,
  });
  if (error) throw new Error('Onboarding could not be saved. Refresh and retry; no partial decision, token, or email changes were committed.');
  return data as { updated: number; tokensGenerated: number; emailQueued: number; skipped: number; batchId: string | null; replayed: boolean };
}
