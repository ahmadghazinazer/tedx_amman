# Sponsorship call requests — 9 October 2026

The sponsorship hero has a third transparent call-request action. Its accessible native dialog collects name, phone, email, company, position and partnership interests; it supports keyboard dismissal, focus return, mobile scrolling and pending/error/success states.

The server validates and rate limits submissions, and saves the private request and encrypted confirmation job in one transaction. A stable request UUID prevents retry duplicates and rejects changed content under a previously used key. The existing scheduled email dispatcher sends the confirmation to the requester and copies a.alnazer@tedxamman.org, t.sarayji@tedxamman.org and sponsorship@tedxamman.org. Ambiguous SMTP outcomes remain in review rather than being automatically resent.

Review enquiries at `/admin/sponsor-call-requests` (Communications & partners → Call Requests). Active Super Admins and Communications Leads with the page assigned can see searchable, paginated records, all contact fields and confirmation status. This page is read-only; email recovery remains in the existing Super Admin email queue tools.

All outgoing mail passes through the shared email presentation, which includes Beyond Why, its three current pillars, the planned 10 July 2027 date and event details. The shared 2025 speakers link now points to `/legacy#talks`, alongside a correctly labelled 2027 potential-speakers link.

## Database and rollout

Apply `setup_db_phase35_sponsor_call_requests.sql` after phases 18, 20 and 34, immediately followed by `setup_db_phase36_public_email_ownership.sql`, before deploying the new handlers. Both migrations were applied to the connected project. Phase 36 preserves existing queue routines while making ownership comparisons safe for public batches, which have no admin actor. No existing administrator's explicit page access is expanded.

Production requires the existing Supabase service-role configuration, JWT_SECRET or RATE_LIMIT_SECRET, EMAIL_JOB_ENCRYPTION_KEY, EMAIL_JOBS_ENABLED=true, configured SMTP and the scheduled email-dispatch function. The handler refuses new submissions when delivery rollout is disabled, instead of claiming an email will be sent. Local previews use synthetic fixtures and send no mail. Website/Netlify deployment was not performed for this change.

## Verification

- Production build and function type checks pass.
- 43 relevant tests pass: validation, escaping, current event facts, server authorization, database RLS, atomic rollback, duplicate submissions, ownership isolation and mocked delivery with the corrected CC list.
- Browser test: synthetic form submission appears in the new admin page with all six fields and queued status.
- Popup checked at desktop, 390px and 320px; email checked at desktop and 390px, with no horizontal overflow.
- Connected database has RLS enabled, no anon/authenticated access to requests, service-only RPC execution and zero real request rows after verification.
- Security advisor reports informational no-policy notices for intentionally server-only private tables; no new security warning/error.
- No real SMTP send/inbox-delivery test was performed.

TED's official 2027 event listing supports “largest TEDx conference in MENA”: https://www.ted.com/tedx/events/70736 . The Europe superlative was not verified and is not added.
