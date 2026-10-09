# Interview scheduling button hotfix — 5 October 2026

## Cause

Reproduced on the live `/interview` page. After the reveal animation settled, the absolutely positioned radial-gradient background was the top hit-tested element at the centre of `#iv-proceed-btn`. Its default `pointer-events: auto` swallowed mouse/touch input without causing a JavaScript error. Keyboard activation with Enter successfully opened the live scheduler, confirming the invitation and scheduling handler worked.

## Fix

Set `pointer-events-none` and `aria-hidden` on the interview reveal decorations (background and horizontal line), and on token-screen decorative layers. The existing appearance, invitation verification and booking logic are retained.

## Verification

- Production build and frontend/function TypeScript checks passed.
- Browser hit testing after the reveal animation settled confirmed the button receives pointer input.
- Local pointer activation opened the slot picker at normal browser and 390px phone widths; no horizontal overflow at phone width.
- Local test fixture verified invitation access, slot selection, prefilling, confirmation and success. All fixture API responses run on localhost and create no Supabase records, real calendar events or candidate emails.
- Live keyboard workaround verified, without selecting or booking a real interview.

The fix is synchronized to both local source checkouts. A minimal patch containing only this hotfix is saved at `outputs/interview-button-hotfix-2026-10-05/interview-button-only.patch`; it was checked against the Git index without staging changes. This separates the urgent fix from pending website design work.

Published on 5 October 2026 after the user explicitly authorized deploying all updates. Production deploy `6ac374b10e5c4c0f5eb4cece` is live. Live mouse/touch activation now opens the scheduler at 390px phone width after animations settle; no real interview was booked during verification. No GitHub push was performed. See `docs/NETLIFY_PRODUCTION_RELEASE_2026-10-05.md` for the full release record.

Local fixture: `node scripts/interview-preview-fixture.mjs` after `npm run build`, then open `http://127.0.0.1:8891/interview` and use `TEST-TEST-TEST`. This code is a local fixture only. The fixture process must remain running while testing.
