-- ═══════════════════════════════════════════════════════════════
-- TEDxAmman Interview Slots — Phase 25: Admin Enhancements
-- Adds: admin_notes, check-in tracking, interview outcome columns
-- Run after phase 20. Safe to re-run (IF NOT EXISTS / DO NOTHING).
-- ═══════════════════════════════════════════════════════════════
BEGIN;

-- ── Admin internal notes per interview slot ──────────────────────────────────
ALTER TABLE public.interview_slots
  ADD COLUMN IF NOT EXISTS admin_notes text;

-- ── Day-of attendance / check-in ─────────────────────────────────────────────
ALTER TABLE public.interview_slots
  ADD COLUMN IF NOT EXISTS checked_in boolean NOT NULL DEFAULT false;

ALTER TABLE public.interview_slots
  ADD COLUMN IF NOT EXISTS checked_in_at timestamptz;

ALTER TABLE public.interview_slots
  ADD COLUMN IF NOT EXISTS checked_in_by_admin_id uuid
    REFERENCES public.admin_users(id) ON DELETE SET NULL;

-- ── Post-interview outcome ────────────────────────────────────────────────────
ALTER TABLE public.interview_slots
  ADD COLUMN IF NOT EXISTS interview_outcome text
    CHECK (interview_outcome IS NULL
           OR interview_outcome IN ('pending','completed','no_show'));

ALTER TABLE public.interview_slots
  ADD COLUMN IF NOT EXISTS outcome_recorded_at timestamptz;

ALTER TABLE public.interview_slots
  ADD COLUMN IF NOT EXISTS outcome_recorded_by_admin_id uuid
    REFERENCES public.admin_users(id) ON DELETE SET NULL;

-- Default outcome = pending for all currently booked slots
UPDATE public.interview_slots
  SET interview_outcome = 'pending'
  WHERE status = 'booked' AND interview_outcome IS NULL;

-- ── Indexes ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS interview_slots_outcome_idx
  ON public.interview_slots(interview_round_id, interview_outcome);

CREATE INDEX IF NOT EXISTS interview_slots_checkin_idx
  ON public.interview_slots(interview_round_id, checked_in);

COMMIT;
