-- ==============================================================================
-- TEDxAmman Phase 16: Nested Team Hierarchy Architecture & Reporting Structure
-- ==============================================================================

-- 1. Add hierarchy and nested reporting columns to team_members
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS reports_to_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tier_title TEXT,
  ADD COLUMN IF NOT EXISTS department TEXT;

-- 2. Index for fast recursive/nested tree lookups
CREATE INDEX IF NOT EXISTS idx_team_members_reports_to ON public.team_members(reports_to_id);
CREATE INDEX IF NOT EXISTS idx_team_members_tier ON public.team_members(tier ASC);
