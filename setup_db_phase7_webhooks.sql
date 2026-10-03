-- ==============================================================================
-- TEDxAmman Phase 7: Webhooks Hub
-- Creates the table for managing developer webhooks.
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    events JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN DEFAULT true,
    secret_key TEXT NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
    last_triggered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
-- Basic RLS
ALTER TABLE public.webhooks ENABLE ROW LEVEL SECURITY;

-- Allow admin full access
CREATE POLICY "Allow admin full access to webhooks"
    ON public.webhooks
    USING (auth.role() = 'authenticated');

COMMIT;
