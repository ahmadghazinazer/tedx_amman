export interface OnboardingCandidate {
  id: string; round_id: string; name: string; email: string; decided_at: string | null;
  token_id: string | null; token_last4: string | null; token_status: string | null;
  code_available?: boolean;
  reminder_count?: number;
  token_expires_at: string | null; token_use_count: number | null; token_max_uses: number | null;
  delivery_status: string; invitation_job_id: string | null; reminder_status: string | null; last_reminded_at: string | null;
  registration_id: string | null; review_status: string | null; submitted_at: string | null;
  followup_owner?: string | null; followup_team?: string | null; followup_due_date?: string | null; followup_notes?: string | null; followup_updated_at?: string | null;
  nda_english_status: string | null; nda_arabic_status: string | null; preferred_position: string | null;
}
export type OnboardingStage = 'needs_invitation' | 'delivery_issue' | 'awaiting_registration' | 'access_issue' | 'needs_review' | 'needs_update' | 'ready' | 'archived';
export const onboardingLabels: Record<OnboardingStage, string> = {
  needs_invitation: 'Invitation needed', delivery_issue: 'Check email delivery', awaiting_registration: 'Awaiting registration',
  access_issue: 'Check invitation access', needs_review: 'Review documents', needs_update: 'Changes requested', ready: 'Ready for team assignment', archived: 'Archived registration',
};
export function onboardingStage(c: OnboardingCandidate, now = Date.now()): OnboardingStage {
  if (c.registration_id) {
    if (c.review_status === 'archived') return 'archived';
    if (c.review_status === 'needs_update') return 'needs_update';
    return c.review_status === 'verified' && c.nda_english_status === 'verified' && c.nda_arabic_status === 'verified' ? 'ready' : 'needs_review';
  }
  if (!c.token_id) return 'needs_invitation';
  if (c.token_status !== 'active' || (c.token_use_count ?? 0) >= (c.token_max_uses ?? 1)
    || (c.token_expires_at && !(Date.parse(c.token_expires_at) > now))) return 'access_issue';
  if (c.code_available === false && !['SENT','QUEUED','SENDING','REVIEW'].includes(c.delivery_status)) return 'access_issue';
  if (['FAILED', 'REVIEW', 'SKIPPED'].includes(c.delivery_status)) return 'delivery_issue';
  if (!['SENT', 'QUEUED', 'SENDING'].includes(c.delivery_status)) return 'needs_invitation';
  return 'awaiting_registration';
}
export function reminderBlock(c: OnboardingCandidate, now = Date.now()): string | null {
  if (c.registration_id) return 'Registration already submitted';
  if (onboardingStage(c, now) === 'access_issue' || !c.token_id) return 'A usable invitation is required';
  if (c.delivery_status !== 'SENT') return 'Wait for the invitation to be delivered';
  if (['QUEUED', 'SENDING', 'REVIEW'].includes(c.reminder_status || '')) return 'A reminder is pending or needs delivery review';
  if (c.last_reminded_at && Date.parse(c.last_reminded_at) > now - 48 * 3600_000) return 'A reminder was queued within the last 48 hours';
  return null;
}
export function onboardingAge(c: Pick<OnboardingCandidate,'decided_at'>, now = Date.now()) {
  return c.decided_at ? Math.max(0, Math.floor((now - Date.parse(c.decided_at)) / 86_400_000)) : 0;
}
export function followupDue(c: OnboardingCandidate, now = Date.now()) {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now));
  const part=(kind:string)=>parts.find(p=>p.type===kind)?.value || '';
  const today=`${part('year')}-${part('month')}-${part('day')}`;
  return Boolean(c.followup_due_date && c.followup_due_date<=today && c.review_status!=='archived');
}
export function onboardingSummary(rows: OnboardingCandidate[], now = Date.now()) {
  const unique = [...new Map(rows.map(c => [c.email.toLowerCase(), c])).values()];
  const stages = Object.fromEntries(Object.keys(onboardingLabels).map(key => [key, unique.filter(c => onboardingStage(c, now) === key).length])) as Record<OnboardingStage, number>;
  return { total: unique.length, registered: unique.filter(c => c.registration_id).length, ready: stages.ready,
    invitationDelivered: unique.filter(c => c.delivery_status === 'SENT' || c.registration_id).length,
    followupsDue: unique.filter(c => followupDue(c,now)).length,
    dueReminders: unique.filter(c => !reminderBlock(c, now) && onboardingAge(c, now) >= 2).length,
    waitingSevenDays: unique.filter(c => !c.registration_id && onboardingAge(c, now) >= 7).length, stages };
}
