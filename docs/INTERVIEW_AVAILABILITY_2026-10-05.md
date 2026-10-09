# Interview availability adjustment — 5 October 2026

Applied to Supabase project `gdxqtmdgotbokzhrvfnn` using authenticated MCP on 5 October 2026, at the user's explicit request.

## Scope and outcome

- Recruitment round: **2027 Team Recruitment**.
- Time zone: **Asia/Amman (UTC+03:00)**.
- Closed six available 10-minute slots starting at **20:00, 20:10, 20:20, 20:30, 20:40 and 20:50**, on **5 October 2026 only**.
- Remaining availability today: **19:00–20:00 and 21:00–21:30** (nine 10-minute slots).
- Slots are marked `cancelled`; records and meeting details are retained.
- The mutation and six audit records committed in the same PostgreSQL transaction. Row locks and availability predicates prevent cancelling a slot booked concurrently.
- No candidate notifications were sent.

## Verification

Compared all 71 slot IDs and their date/time, duration, round and status before and after the change. Exactly the six requested availability statuses changed. All eight booked slots and the other 57 slot records matched the pre-change snapshot. Verified six committed audit records with `available` → `cancelled` transitions.

The shared Supabase database is the source of interview availability for both local and deployed applications. No frontend deployment is required for this data change. The optional localhost endpoint check could not run because port 8888 was not serving; database verification succeeded directly.

SQL record: [2026-10-05-close-evening-interviews.sql](operations/2026-10-05-close-evening-interviews.sql). This is a one-off operation, not a schema migration. Re-running it will affect only still-available slots within the same explicit date, hour and recruitment round.

This report and SQL record are synchronized to both local checkouts. No GitHub push or Netlify deployment was performed.
