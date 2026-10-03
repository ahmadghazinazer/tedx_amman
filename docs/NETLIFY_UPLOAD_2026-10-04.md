# TEDxAmman upload — 4 October 2026

The enhancements are saved in the existing `tedx_amman` project. No production deployment was performed. Supabase migrations 27–31 were applied and verified on 3 October through the authenticated project MCP connection. The requested 63 interview slots (including Saturday 11:00–14:00) were added to the existing database and verified separately; see the [Supabase audit](SUPABASE_AUDIT_2026-10-03.md). The site returned Netlify `usage_exceeded` during the audit; upload after your quota resets.

## 1. Verify the five installed database migrations

These files are already installed in the existing TEDxAmman Supabase project. For another installation, apply them in order before deploying:

1. `setup_db_phase27_admin_reliability.sql`
2. `setup_db_phase28_checkout_reliability.sql`
3. `setup_db_phase29_interview_slot_creation.sql`
4. `setup_db_phase30_security_performance.sql`
5. `setup_db_phase31_interview_locking.sql`

They assume the earlier project migrations through phase 26 are installed, including both phase 7 schedule and webhook files. Each new migration is transactional, can be rerun, and does not delete existing records. Keep your normal database backup before applying schema updates.

Phase 27 adds the missing website settings fields and atomic routines for settings toggles, schedule reordering, payment updates, and check-in. It also removes browser write access to the schedule and browser access to webhook secrets.

Phase 28 adds public availability and atomic ticket checkout. It enforces sale status, class visibility/dates, finite capacity, promo limits, payment-session consumption, and the required audit together. A failed database operation leaves no partial checkout.

Phase 29 saves interview slot creation and its audit in one transaction, restricts creation to authorized administrators and active rounds, and rejects overlapping availability/bookings in the same round. Its trigger also protects direct edits and reopening. Existing bookings and candidate notifications are preserved. New slot creation requires this migration after deploying the updated function.

Phase 30 makes payment statistics a server-only view, fixes internal function permissions/search paths, scopes service policies to the service role, protects unrevealed speakers, removes a duplicate newsletter index, and adds the 32 missing foreign-key indexes identified by the live advisor.

Phase 31 uses dedicated advisory locks for interview intervals and avoids unnecessary locks when an ordinary booking keeps the same interval. This prevents overlap checks from competing with invitation queue round/token locks.

Verify installation with this read-only SQL:

```sql
SELECT p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anonymous_can_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS browser_can_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS server_can_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN (
  'admin_patch_site_setting', 'reorder_event_schedule',
  'admin_set_order_payment', 'admin_check_in_ticket',
  'public_ticket_availability', 'create_public_ticket_order', 'admin_create_interview_slots'
)
ORDER BY p.proname;
```

Expect seven routines, `false` for both browser identities, and `true` for `service_role`. Verify the overlap trigger separately:

```sql
SELECT tgname, tgenabled FROM pg_trigger
WHERE tgrelid = 'public.interview_slots'::regclass
  AND tgname = 'interview_slot_overlap_guard' AND NOT tgisinternal;
```

Expect one enabled trigger (`tgenabled = 'O'`). Reload PostgREST's schema cache if the API has not picked up the new routines:

```sql
NOTIFY pgrst, 'reload schema';
```

## 2. Build and deploy the entire application

Prefer your existing linked Git repository: include the source changes, new files, and `package-lock.json`, then run the existing Netlify build. Keep these settings:

- Build: `npm run build`
- Publish directory: `dist`
- Functions directory: `netlify/functions`
- Node: 22, as configured in `netlify.toml`

The frontend, backend functions, headers, redirects, and included email assets must all be deployed together. Uploading only `dist` does not include the changed backend source. The Netlify CLI's deploy command builds the project and uploads static files and functions. [Netlify CLI deployment reference](https://cli.netlify.com/commands/deploy/).

If you deploy from this local folder with the current CLI, first link it to your **existing** site, then deploy:

```sh
npx netlify-cli login
npx netlify-cli link
npx netlify-cli deploy --prod --context production
```

Review the selected site before the production command. It publishes to the live site. These commands were prepared for your use tomorrow and have not been run by the audit.

Retain your existing Netlify environment variables. `.env.example` lists required names. Build needs the public `VITE_SUPABASE_*` configuration; Functions need the service-role key, independent authentication/encryption secrets, SMTP configuration, and any enabled payment/Calendar/AI provider credentials. Server secrets belong in Netlify environment settings with Functions scope, never in Vite-prefixed variables or an uploaded public folder.

Enable Netlify form detection and verify both `join-team` and `publish-your-talk` appear in Forms. Their field declarations are in `index.html`.

## 3. Verify the deployed integrations

Use test recipients and a test order you control for these checks:

1. Home, public pages, `/admin/login`, and `/.netlify/functions/public-site-settings` return normal responses after the reset. Check a direct deep link as well as navigation.
2. Sign in and complete 2FA. Save a schedule session, reorder it and save, then reload `/schedule` to confirm persistence.
3. Change nominations/volunteer statuses and door times. Reload the public pages and verify the values, then restore your intended settings.
4. Set finite ticket capacities before opening sales. **Capacity 0 means unlimited**, preserving the project's previous convention. Pending orders reserve seats until resolved or marked cancelled/abandoned.
5. Verify the intended public ticket classes. Hidden/internal and unavailable classes cannot be purchased through the public endpoint.
6. Submit one controlled contact/newsletter/volunteer/talk test. Confirm storage in its destination and any expected email, then remove only your clearly identified test data.
7. Exercise the payment flow with the bank's approved test procedure. Public checkout remains **PENDING** until an authorized admin verifies payment. No authenticated bank-settlement callback is implemented; browser SDK success alone does not mark payment as paid.
8. Change the controlled order to PAID in the dashboard, confirm every ticket changed, and scan its QR using a physical camera. Confirm an unpaid ticket is denied and a second scan is rejected. Test Kiosk Mode and its Print badge button on the event device/printer.
9. Confirm invoice PDF download, a controlled ticket/invoice resend, and one Calendar booking/decision with your test account. Local tests do not establish actual email delivery or Calendar permission correctness.

If a new routine is missing, checkout/settings updates fail with a visible error. Complete the migrations rather than falling back to the old nontransactional behavior. If the application release must be rolled back, restore the previous Netlify deployment; the additive database changes can remain installed.
