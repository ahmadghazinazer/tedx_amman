-- Apply after phase 29. Preserve business records and existing public content.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Payment monitoring includes client IP addresses and is an internal server view.
ALTER VIEW public.payment_session_stats SET (security_invoker = true);
REVOKE ALL ON public.payment_session_stats FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.payment_session_stats TO service_role;

REVOKE ALL ON public.webhooks FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.webhooks TO service_role;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.event_schedule FROM PUBLIC, anon, authenticated;

-- Internal routines and trigger functions do not need browser execution.
ALTER FUNCTION public.update_payment_sessions_updated_at() SET search_path = pg_catalog, public;
ALTER FUNCTION public.increment_promo_usage(UUID) SET search_path = pg_catalog, public;
ALTER FUNCTION public.update_team_members_updated_at() SET search_path = pg_catalog, public;
ALTER FUNCTION public.set_current_timestamp_updated_at() SET search_path = pg_catalog, public;
REVOKE ALL ON FUNCTION public.rls_auto_enable(), public.update_payment_sessions_updated_at(),
  public.increment_promo_usage(UUID), public.update_team_members_updated_at(),
  public.set_current_timestamp_updated_at() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_promo_usage(UUID) TO service_role;

-- Express service-only policies through TO, avoiding auth.role() and PUBLIC policies.
ALTER POLICY "Enable all for service role" ON public.ticket_inventory TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Enable read for authenticated users only" ON public.ticket_inventory;
ALTER POLICY "Enable all for service role" ON public.invoices TO service_role USING (true) WITH CHECK (true);
ALTER POLICY service_role_full_access ON public.interview_slots TO service_role USING (true) WITH CHECK (true);
ALTER POLICY service_role_full_access_newsletter ON public.newsletter_subscribers TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS newsletter_anon_insert ON public.newsletter_subscribers;
DROP POLICY IF EXISTS newsletter_service_read ON public.newsletter_subscribers;
DROP POLICY IF EXISTS newsletter_service_update ON public.newsletter_subscribers;
ALTER POLICY service_role_full_access_contact ON public.contact_messages TO service_role USING (true) WITH CHECK (true);
ALTER POLICY "Allow service_role full access to sponsor_pipeline" ON public.sponsor_pipeline TO service_role USING (true) WITH CHECK (true);
ALTER POLICY service_role_only ON public.ai_chat_usage TO service_role USING (true) WITH CHECK (true);
ALTER POLICY "Service role full access on speakers" ON public.speakers TO service_role USING (true) WITH CHECK (true);
ALTER POLICY "Public can view active revealed speakers" ON public.speakers TO anon, authenticated
  USING (status = 'active' AND is_revealed IS TRUE);

REVOKE ALL ON public.ticket_inventory, public.invoices, public.interview_slots, public.newsletter_subscribers,
  public.contact_messages, public.sponsor_pipeline, public.ai_chat_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ticket_inventory, public.invoices, public.interview_slots, public.newsletter_subscribers,
  public.contact_messages, public.sponsor_pipeline, public.ai_chat_usage TO service_role;

-- The two newsletter email indexes have identical definitions; keep one.
DROP INDEX IF EXISTS public.idx_newsletter_email;

-- Missing foreign-key indexes identified by the live database advisor are added below.
CREATE INDEX IF NOT EXISTS admin_users_created_by_admin_id_fk_idx ON public.admin_users (created_by_admin_id);
CREATE INDEX IF NOT EXISTS email_logs_sent_by_admin_id_fk_idx ON public.email_logs (sent_by_admin_id);
CREATE INDEX IF NOT EXISTS interview_candidates_decided_by_admin_id_fk_idx ON public.interview_candidates (decided_by_admin_id);
CREATE INDEX IF NOT EXISTS interview_candidates_invitation_token_id_fk_idx ON public.interview_candidates (invitation_token_id);
CREATE INDEX IF NOT EXISTS interview_rounds_created_by_admin_id_fk_idx ON public.interview_rounds (created_by_admin_id);
CREATE INDEX IF NOT EXISTS interview_slots_checked_in_by_admin_id_fk_idx ON public.interview_slots (checked_in_by_admin_id);
CREATE INDEX IF NOT EXISTS interview_slots_outcome_recorded_by_admin_id_fk_idx ON public.interview_slots (outcome_recorded_by_admin_id);
CREATE INDEX IF NOT EXISTS invitation_token_audit_admin_id_fk_idx ON public.invitation_token_audit (admin_id);
CREATE INDEX IF NOT EXISTS invitation_tokens_created_by_admin_id_fk_idx ON public.invitation_tokens (created_by_admin_id);
CREATE INDEX IF NOT EXISTS invitation_tokens_interview_round_id_fk_idx ON public.invitation_tokens (interview_round_id);
CREATE INDEX IF NOT EXISTS invitation_tokens_revoked_by_admin_id_fk_idx ON public.invitation_tokens (revoked_by_admin_id);
CREATE INDEX IF NOT EXISTS invoices_generated_by_admin_id_fk_idx ON public.invoices (generated_by_admin_id);
CREATE INDEX IF NOT EXISTS invoices_order_id_fk_idx ON public.invoices (order_id);
CREATE INDEX IF NOT EXISTS orders_manually_updated_by_admin_id_fk_idx ON public.orders (manually_updated_by_admin_id);
CREATE INDEX IF NOT EXISTS orders_promo_code_id_fk_idx ON public.orders (promo_code_id);
CREATE INDEX IF NOT EXISTS organizer_registrations_correction_notification_batch_id_fk_idx ON public.organizer_registrations (correction_notification_batch_id);
CREATE INDEX IF NOT EXISTS organizer_registrations_correction_notification_job_id_fk_idx ON public.organizer_registrations (correction_notification_job_id);
CREATE INDEX IF NOT EXISTS organizer_registrations_reviewed_by_admin_id_fk_idx ON public.organizer_registrations (reviewed_by_admin_id);
CREATE INDEX IF NOT EXISTS organizer_registrations_supersedes_registration_id_fk_idx ON public.organizer_registrations (supersedes_registration_id);
CREATE INDEX IF NOT EXISTS page_controls_updated_by_admin_id_fk_idx ON public.page_controls (updated_by_admin_id);
CREATE INDEX IF NOT EXISTS payment_sessions_promo_code_id_fk_idx ON public.payment_sessions (promo_code_id);
CREATE INDEX IF NOT EXISTS promo_codes_created_by_admin_id_fk_idx ON public.promo_codes (created_by_admin_id);
CREATE INDEX IF NOT EXISTS promo_codes_deleted_or_deactivated_by_admin_id_fk_idx ON public.promo_codes (deleted_or_deactivated_by_admin_id);
CREATE INDEX IF NOT EXISTS site_settings_updated_by_admin_id_fk_idx ON public.site_settings (updated_by_admin_id);
CREATE INDEX IF NOT EXISTS smtp_profiles_created_by_admin_id_fk_idx ON public.smtp_profiles (created_by_admin_id);
CREATE INDEX IF NOT EXISTS smtp_profiles_updated_by_admin_id_fk_idx ON public.smtp_profiles (updated_by_admin_id);
CREATE INDEX IF NOT EXISTS sponsor_pipeline_assigned_admin_id_fk_idx ON public.sponsor_pipeline (assigned_admin_id);
CREATE INDEX IF NOT EXISTS team_members_created_by_admin_id_fk_idx ON public.team_members (created_by_admin_id);
CREATE INDEX IF NOT EXISTS tickets_cancelled_by_admin_id_fk_idx ON public.tickets (cancelled_by_admin_id);
CREATE INDEX IF NOT EXISTS tickets_created_by_admin_id_fk_idx ON public.tickets (created_by_admin_id);
CREATE INDEX IF NOT EXISTS tickets_order_id_fk_idx ON public.tickets (order_id);
CREATE INDEX IF NOT EXISTS tickets_scanned_by_admin_id_fk_idx ON public.tickets (scanned_by_admin_id);

NOTIFY pgrst, 'reload schema';
COMMIT;
