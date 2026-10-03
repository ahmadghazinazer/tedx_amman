-- TEDxAmman phase 19: incident remediation and database invariants.
-- Apply after phases 16-18. Safe to run more than once.
BEGIN;

-- Repair the team hierarchy schema expected by the deployed admin API.
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS reports_to_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tier_title TEXT,
  ADD COLUMN IF NOT EXISTS department TEXT;
CREATE INDEX IF NOT EXISTS idx_team_members_reports_to ON public.team_members(reports_to_id);
CREATE INDEX IF NOT EXISTS idx_team_members_tier ON public.team_members(tier ASC);

-- Invitation plaintext must never survive the request that sends it.
UPDATE public.invitation_tokens
SET metadata = metadata - 'plaintext_code', updated_at = now()
WHERE metadata ? 'plaintext_code';

-- Normalize interview addresses before enforcing one active token per candidate.
UPDATE public.invitation_tokens
SET invitee_email = lower(btrim(invitee_email)), updated_at = now()
WHERE token_type = 'interview'
  AND invitee_email IS NOT NULL
  AND invitee_email <> lower(btrim(invitee_email));

WITH ranked AS (
  SELECT id,
    row_number() OVER (
      PARTITION BY lower(btrim(invitee_email))
      ORDER BY created_at DESC, id DESC
    ) AS position
  FROM public.invitation_tokens
  WHERE token_type = 'interview'
    AND status = 'active'
    AND nullif(btrim(invitee_email), '') IS NOT NULL
)
UPDATE public.invitation_tokens AS token
SET status = 'revoked',
    revoked_at = coalesce(token.revoked_at, now()),
    revocation_reason = coalesce(token.revocation_reason, 'Superseded during active interview invitation deduplication'),
    notes = concat_ws(' · ', nullif(token.notes, ''), 'Superseded by the newest active invitation'),
    updated_at = now()
FROM ranked
WHERE token.id = ranked.id AND ranked.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS invitation_tokens_one_active_interview_email_idx
  ON public.invitation_tokens (lower(btrim(invitee_email)))
  WHERE token_type = 'interview'
    AND status = 'active'
    AND nullif(btrim(invitee_email), '') IS NOT NULL;

ALTER TABLE public.invitation_tokens
  DROP CONSTRAINT IF EXISTS invitation_tokens_no_plaintext_code;
ALTER TABLE public.invitation_tokens
  ADD CONSTRAINT invitation_tokens_no_plaintext_code
  CHECK (NOT (metadata ? 'plaintext_code'));

NOTIFY pgrst, 'reload schema';
COMMIT;
