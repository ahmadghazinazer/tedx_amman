-- ═══════════════════════════════════════════════════════════════
-- TEDxAmman Sponsor Pipeline CRM — Phase 26
-- Adds a kanban-style CRM for tracking sponsorship deals
-- ═══════════════════════════════════════════════════════════════
BEGIN;

-- ── 1. Create sponsor_pipeline table ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sponsor_pipeline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  industry text NOT NULL,
  contact_name text,
  contact_email text,
  stage text NOT NULL DEFAULT 'lead'
    CHECK (stage IN ('lead', 'pitched', 'negotiating', 'closed_won', 'closed_lost')),
  expected_value numeric(10,2) DEFAULT 0.00,
  confidence_percentage integer DEFAULT 50 CHECK (confidence_percentage BETWEEN 0 AND 100),
  notes text,
  assigned_admin_id uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── 2. Add Trigger for updated_at ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_current_timestamp_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_sponsor_pipeline_updated_at ON public.sponsor_pipeline;
CREATE TRIGGER set_sponsor_pipeline_updated_at
BEFORE UPDATE ON public.sponsor_pipeline
FOR EACH ROW
EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- ── 3. RLS Policies ───────────────────────────────────────────────────────────
ALTER TABLE public.sponsor_pipeline ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow service_role full access to sponsor_pipeline" ON public.sponsor_pipeline;
CREATE POLICY "Allow service_role full access to sponsor_pipeline"
  ON public.sponsor_pipeline
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- ── 4. Indexes ────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS sponsor_pipeline_stage_idx ON public.sponsor_pipeline(stage);
CREATE INDEX IF NOT EXISTS sponsor_pipeline_industry_idx ON public.sponsor_pipeline(industry);

COMMIT;
