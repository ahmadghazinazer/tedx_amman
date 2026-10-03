-- ==============================================================================
-- TEDxAmman Phase 7: Interactive Schedule Builder
-- Creates the table for managing the event schedule dynamically.
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.event_schedule (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    duration TEXT NOT NULL,
    time_range TEXT NOT NULL,
    description TEXT,
    highlight BOOLEAN DEFAULT false,
    icon TEXT DEFAULT 'FiClock',
    included JSONB DEFAULT '[]'::jsonb,
    order_index INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Basic RLS
ALTER TABLE public.event_schedule ENABLE ROW LEVEL SECURITY;

-- Allow public read
DROP POLICY IF EXISTS "Allow public read of event_schedule" ON public.event_schedule;
CREATE POLICY "Allow public read of event_schedule"
    ON public.event_schedule FOR SELECT
    USING (true);

-- Allow admin full access
DROP POLICY IF EXISTS "Allow admin full access to event_schedule" ON public.event_schedule;
CREATE POLICY "Allow admin full access to event_schedule"
    ON public.event_schedule
    USING (auth.role() = 'authenticated');

-- Insert default rows if empty
INSERT INTO public.event_schedule (title, duration, time_range, description, highlight, icon, included, order_index)
SELECT 'Doors Open & Welcome Reception', '3h 45m', '01:00 PM-04:45 PM', 'Check-in, networking, and enjoy our recess area activities.', true, 'FiHeart', '["Registration Desk", "Welcome Drinks"]'::jsonb, 1
WHERE NOT EXISTS (SELECT 1 FROM public.event_schedule);

INSERT INTO public.event_schedule (title, duration, time_range, description, highlight, icon, order_index)
SELECT 'Transition to Main Stage', '15m', '04:45 PM-05:00 PM', 'Moving to the main stage area.', false, 'FiZap', 2
WHERE NOT EXISTS (SELECT 1 FROM public.event_schedule WHERE title = 'Transition to Main Stage');

COMMIT;
