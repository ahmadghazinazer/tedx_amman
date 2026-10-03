-- TEDxAmman 2027
-- Phase 13: non-destructive invitation verification and atomic completion
-- Run once in the Supabase SQL Editor after phase 10. This single migration
-- contains both the ticket-issuance function and the hardened access flow.

BEGIN;

-- Preserve the originally assigned identity separately from the final RSVP
-- identity so any guest edit is visible to administrators and permanently
-- auditable without blocking a legitimate invitation holder.
ALTER TABLE tickets
  ADD COLUMN IF NOT EXISTS invitation_identity_edited BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS invitation_assigned_name VARCHAR(200),
  ADD COLUMN IF NOT EXISTS invitation_assigned_email VARCHAR(320);

-- Ensure every ticket class used by the website and invitation dashboard has
-- a corresponding inventory record. Existing administrator settings remain
-- untouched because conflicts are intentionally ignored.
INSERT INTO ticket_inventory (ticket_type, price, total_capacity, status)
VALUES
  ('Class C Maxima', 40, 0, 'active'),
  ('Class B Media', 65, 0, 'active'),
  ('Class A Prima', 85, 0, 'active'),
  ('Orchestra Class (VIP)', 150, 0, 'active'),
  ('Networking Class + Luxury Dinner', 177, 0, 'active')
ON CONFLICT (ticket_type) DO NOTHING;

-- Earlier access logic counted a use as soon as the code was verified. Repair
-- access sessions that never reached a completed RSVP or organizer submission.
WITH use_counts AS (
  SELECT
    token_id,
    COUNT(*) FILTER (WHERE completion_status = 'COMPLETED')::INTEGER AS completed_count,
    COUNT(*) FILTER (WHERE completion_status <> 'COMPLETED')::INTEGER AS pending_count
  FROM invitation_token_uses
  GROUP BY token_id
)
UPDATE invitation_tokens AS token
SET use_count = counts.completed_count,
    status = CASE
      WHEN counts.completed_count >= token.max_uses THEN 'exhausted'
      ELSE 'active'
    END,
    updated_at = NOW()
FROM use_counts AS counts
WHERE token.id = counts.token_id
  AND counts.pending_count > 0
  AND token.status IN ('active', 'exhausted');

-- Verify a code and create a short-lived access session without spending the
-- invitation. The allowed use is consumed only by a successful final form.
CREATE OR REPLACE FUNCTION grant_invitation_access(
  p_token_hash CHAR(64),
  p_token_type VARCHAR(24),
  p_ip_address VARCHAR(64),
  p_user_agent TEXT,
  p_access_jti UUID
) RETURNS TABLE (
  token_id UUID,
  label VARCHAR(200),
  invitee_name VARCHAR(200),
  invitee_email VARCHAR(320),
  remaining_uses INTEGER,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  token_row invitation_tokens%ROWTYPE;
BEGIN
  SELECT * INTO token_row
  FROM invitation_tokens
  WHERE token_hash = p_token_hash
    AND token_type = p_token_type;

  IF NOT FOUND
    OR token_row.status <> 'active'
    OR token_row.use_count >= token_row.max_uses
    OR (token_row.expires_at IS NOT NULL AND token_row.expires_at <= NOW()) THEN
    RETURN;
  END IF;

  INSERT INTO invitation_token_uses (
    token_id, access_jti, ip_address, user_agent, completion_status
  ) VALUES (
    token_row.id, p_access_jti, p_ip_address, p_user_agent, 'ACCESS_GRANTED'
  );

  INSERT INTO invitation_token_audit (
    token_id, action, new_value_json, reason, ip_address, user_agent
  ) VALUES (
    token_row.id,
    'ACCESS_GRANTED',
    jsonb_build_object('access_jti', p_access_jti),
    'Invitation code verified; use remains available until successful form completion',
    p_ip_address,
    p_user_agent
  );

  RETURN QUERY SELECT
    token_row.id,
    token_row.label,
    token_row.invitee_name,
    token_row.invitee_email,
    token_row.max_uses - token_row.use_count,
    token_row.expires_at;
END;
$$;

CREATE OR REPLACE FUNCTION complete_free_ticket_invitation(
  p_access_jti UUID,
  p_participant_name VARCHAR(240),
  p_participant_email VARCHAR(320),
  p_participant_phone VARCHAR(60),
  p_metadata JSONB,
  p_ticket_id UUID,
  p_order_id VARCHAR(50),
  p_ticket_number VARCHAR(100)
) RETURNS TABLE (
  token_id UUID,
  issued_ticket_id UUID,
  issued_order_id VARCHAR(50),
  issued_ticket_number VARCHAR(100),
  issued_ticket_type VARCHAR(100)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  use_row invitation_token_uses%ROWTYPE;
  token_row invitation_tokens%ROWTYPE;
  resolved_ticket_type VARCHAR(100);
  participant_age INTEGER;
  next_use_count INTEGER;
  identity_was_edited BOOLEAN;
BEGIN
  SELECT * INTO use_row
  FROM invitation_token_uses
  WHERE access_jti = p_access_jti
  FOR UPDATE;

  IF NOT FOUND OR use_row.completion_status = 'COMPLETED' THEN
    RETURN;
  END IF;

  SELECT * INTO token_row
  FROM invitation_tokens
  WHERE id = use_row.token_id AND token_type = 'free_ticket'
  FOR UPDATE;

  IF NOT FOUND
    OR token_row.status <> 'active'
    OR token_row.use_count >= token_row.max_uses
    OR (token_row.expires_at IS NOT NULL AND token_row.expires_at <= NOW()) THEN
    RETURN;
  END IF;

  resolved_ticket_type := COALESCE(NULLIF(token_row.metadata->>'ticket_type', ''), 'Class C Maxima');
  identity_was_edited := (
    (token_row.invitee_name IS NOT NULL AND LOWER(token_row.invitee_name) <> LOWER(p_participant_name))
    OR (token_row.invitee_email IS NOT NULL AND LOWER(token_row.invitee_email) <> LOWER(p_participant_email))
  );
  IF NOT EXISTS (SELECT 1 FROM ticket_inventory WHERE ticket_type = resolved_ticket_type) THEN
    RAISE EXCEPTION 'Assigned ticket type is not configured in ticket inventory';
  END IF;

  IF EXISTS (
    SELECT 1 FROM tickets
    WHERE LOWER(email) = LOWER(p_participant_email)
      AND ticket_type = resolved_ticket_type
      AND status = 'VALID'
  ) THEN
    RAISE EXCEPTION 'A valid ticket of this type already exists for this participant';
  END IF;

  participant_age := CASE
    WHEN COALESCE(p_metadata->>'age', '') ~ '^[0-9]{1,3}$' THEN (p_metadata->>'age')::INTEGER
    ELSE NULL
  END;

  INSERT INTO orders (
    id, buyer_name, buyer_email, buyer_phone, ticket_qty,
    base_cost, discount_amount, service_charge, net_amount,
    payment_method, payment_status, admin_note, invoice_status, paid_at
  ) VALUES (
    p_order_id, p_participant_name, LOWER(p_participant_email), p_participant_phone, 1,
    0, 0, 0, 0,
    'invitation', 'WAIVED',
    'Issued automatically after secure free-ticket invitation RSVP', 'NONE', NOW()
  );

  INSERT INTO tickets (
    id, ticket_number, order_id, full_name, email, phone_number,
    sex, age, organization, job_title, ticket_type, status,
    price_original, discount_amount, final_amount, payment_status,
    issue_type, created_by_admin_id, admin_note, notes, scan_status,
    invitation_identity_edited, invitation_assigned_name, invitation_assigned_email
  ) VALUES (
    p_ticket_id, p_ticket_number, p_order_id, p_participant_name, LOWER(p_participant_email), p_participant_phone,
    NULLIF(p_metadata->>'gender', ''), participant_age,
    NULLIF(p_metadata->>'company', ''), NULLIF(p_metadata->>'jobTitle', ''),
    resolved_ticket_type, 'VALID',
    0, 0, 0, 'WAIVED',
    'complimentary', token_row.created_by_admin_id,
    'Secure invitation RSVP · token ' || LEFT(token_row.id::TEXT, 8)
      || CASE WHEN identity_was_edited THEN ' · ALERT: invited identity was edited during RSVP' ELSE '' END,
    NULLIF(p_metadata->>'notes', ''), 'NOT_SCANNED',
    identity_was_edited, token_row.invitee_name, token_row.invitee_email
  );

  UPDATE ticket_inventory
  SET gifted = COALESCE(gifted, 0) + 1,
      updated_at = NOW()
  WHERE ticket_type = resolved_ticket_type;

  next_use_count := token_row.use_count + 1;
  UPDATE invitation_tokens
  SET use_count = next_use_count,
      last_used_at = NOW(),
      updated_at = NOW(),
      status = CASE WHEN next_use_count >= max_uses THEN 'exhausted' ELSE 'active' END
  WHERE id = token_row.id;

  UPDATE invitation_token_uses
  SET participant_name = p_participant_name,
      participant_email = LOWER(p_participant_email),
      completion_status = 'COMPLETED',
      metadata = COALESCE(p_metadata, '{}'::JSONB) || jsonb_build_object(
        'ticket_id', p_ticket_id,
        'ticket_number', p_ticket_number,
        'order_id', p_order_id,
        'ticket_type', resolved_ticket_type,
        'assigned_invitee_name', token_row.invitee_name,
        'assigned_invitee_email', token_row.invitee_email,
        'identity_edited', identity_was_edited
      )
  WHERE id = use_row.id;

  INSERT INTO invitation_token_audit (
    token_id, action, admin_id, new_value_json, reason
  ) VALUES (
    token_row.id,
    'INVITATION_TICKET_ISSUED',
    token_row.created_by_admin_id,
    jsonb_build_object(
      'participant_name', p_participant_name,
      'participant_email', LOWER(p_participant_email),
      'ticket_id', p_ticket_id,
      'ticket_number', p_ticket_number,
      'order_id', p_order_id,
      'ticket_type', resolved_ticket_type
    ),
    'Free-ticket invitation completed and official ticket issued atomically'
  );

  INSERT INTO audit_logs (
    admin_id, action, entity_type, entity_id, new_value_json, reason
  ) VALUES (
    token_row.created_by_admin_id,
    'ISSUE_INVITATION_TICKET',
    'TICKET',
    p_ticket_id::TEXT,
    jsonb_build_object(
      'order_id', p_order_id,
      'ticket_number', p_ticket_number,
      'ticket_type', resolved_ticket_type,
      'participant_email', LOWER(p_participant_email),
      'assigned_invitee_name', token_row.invitee_name,
      'assigned_invitee_email', token_row.invitee_email,
      'identity_edited', identity_was_edited,
      'source_invitation_token_id', token_row.id
    ),
    'Official complimentary ticket issued after secure invitation RSVP'
  );

  RETURN QUERY SELECT
    token_row.id,
    p_ticket_id,
    p_order_id,
    p_ticket_number,
    resolved_ticket_type;
END;
$$;

-- Organizer invitations follow the same rule: verification grants access, and
-- the invitation use is counted only after the organizer form is accepted.
CREATE OR REPLACE FUNCTION complete_invitation_token_use(
  p_access_jti UUID,
  p_participant_name VARCHAR(240),
  p_participant_email VARCHAR(320),
  p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  use_row invitation_token_uses%ROWTYPE;
  token_row invitation_tokens%ROWTYPE;
  next_use_count INTEGER;
BEGIN
  SELECT * INTO use_row
  FROM invitation_token_uses
  WHERE access_jti = p_access_jti
  FOR UPDATE;

  IF NOT FOUND OR use_row.completion_status = 'COMPLETED' THEN RETURN NULL; END IF;

  SELECT * INTO token_row
  FROM invitation_tokens
  WHERE id = use_row.token_id
  FOR UPDATE;

  IF NOT FOUND
    OR token_row.status <> 'active'
    OR token_row.use_count >= token_row.max_uses
    OR (token_row.expires_at IS NOT NULL AND token_row.expires_at <= NOW()) THEN
    RETURN NULL;
  END IF;

  next_use_count := token_row.use_count + 1;
  UPDATE invitation_tokens
  SET use_count = next_use_count,
      last_used_at = NOW(),
      updated_at = NOW(),
      status = CASE WHEN next_use_count >= max_uses THEN 'exhausted' ELSE 'active' END
  WHERE id = token_row.id;

  UPDATE invitation_token_uses
  SET participant_name = p_participant_name,
      participant_email = LOWER(p_participant_email),
      completion_status = 'COMPLETED',
      metadata = COALESCE(p_metadata, '{}'::jsonb) || jsonb_build_object(
        'assigned_invitee_name', token_row.invitee_name,
        'assigned_invitee_email', token_row.invitee_email,
        'identity_edited', (
          (token_row.invitee_email IS NOT NULL AND LOWER(token_row.invitee_email) <> LOWER(p_participant_email))
          OR (token_row.invitee_name IS NOT NULL AND LOWER(token_row.invitee_name) <> LOWER(p_participant_name))
        )
      )
  WHERE id = use_row.id;

  INSERT INTO invitation_token_audit (
    token_id, action, new_value_json, reason
  ) VALUES (
    token_row.id,
    'INVITATION_COMPLETED',
    jsonb_build_object('participant_name', p_participant_name, 'participant_email', LOWER(p_participant_email)),
    'Organizer invitation workflow completed'
  );

  RETURN token_row.id;
END;
$$;

REVOKE ALL ON FUNCTION grant_invitation_access(CHAR, VARCHAR, VARCHAR, TEXT, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION grant_invitation_access(CHAR, VARCHAR, VARCHAR, TEXT, UUID)
  TO service_role;

REVOKE ALL ON FUNCTION complete_free_ticket_invitation(
  UUID, VARCHAR, VARCHAR, VARCHAR, JSONB, UUID, VARCHAR, VARCHAR
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION complete_free_ticket_invitation(
  UUID, VARCHAR, VARCHAR, VARCHAR, JSONB, UUID, VARCHAR, VARCHAR
) TO service_role;

REVOKE ALL ON FUNCTION complete_invitation_token_use(UUID, VARCHAR, VARCHAR, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION complete_invitation_token_use(UUID, VARCHAR, VARCHAR, JSONB)
  TO service_role;

COMMIT;
