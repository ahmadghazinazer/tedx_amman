# Potential speaker management rollout

Project: gdxqtmdgotbokzhrvfnn. Migration: 20261010194819 / phase40_potential_speakers.

Applied the tested setup_db_phase40_potential_speakers.sql after the user authorized the Supabase connection and the production release. It creates a separate editorial lineup and seeds the existing 13 potential profiles without changing confirmed speakers or replacing existing records on rerun.

Verified: 13 profiles, all visible; RLS enabled; anon and authenticated cannot read the table directly; anon cannot call the mutation function; service_role has table and function access. The existing speaker_photos bucket is present and public. Current admin role and page access are checked inside the function. An invalid admin was rejected without changing the profiles. Audit entries and profile mutations are transactional.

Security advisor returned informational RLS-enabled/no-policy notices only. The potential-speaker table deliberately has no public RLS policy: public profile projection and authenticated admin access are served through the server endpoint. Six local migration tests and the full 157-test suite passed.

No synthetic profiles, email submissions, tickets, or real bookings were created for verification. Photo upload and authenticated production edits were verified in the local fixture; no live profile was altered for testing.
