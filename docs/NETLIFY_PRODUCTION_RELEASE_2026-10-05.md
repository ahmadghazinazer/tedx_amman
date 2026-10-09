# Production release — 5 October 2026

The user explicitly authorized publishing all approved updates to TEDxAmman on Netlify. One full production deployment completed successfully.

- Production: https://tedxamman.org
- Netlify site: `tedx-amman` (`81fb29f0-4eb1-4592-883b-ebad019f3240`)
- Published deploy: `6ac374b10e5c4c0f5eb4cece`; state `ready`
- Published at: `2026-10-05T10:00:56.760Z`
- Immutable deployment: https://6ac374b10e5c4c0f5eb4cece--tedx-amman.netlify.app
- Deploy logs: https://app.netlify.com/projects/tedx-amman/deploys/6ac374b10e5c4c0f5eb4cece
- No GitHub push was performed.

## Published changes

All approved local website enhancements, the consolidated 2027 BEYOND WHY announcement, three pillars, theme and venue pages, decorative style cleanup and interview-button fix are included. The homepage retains the 2025 archive and removes the requested hero venue column and secondary setting button. Date and venue details remain planned rather than confirmed.

After deployment, approved announcement fields were published to the existing Supabase site-settings row in an atomic transaction with one audit record. The applied SQL is recorded in `docs/operations/2026-10-05-publish-conference-announcement.sql`. Operational ticket, nomination, volunteer and sponsorship flags were preserved. No database schema changes were applied in this release.

## Verification

- All 79 automated tests passed before release; frontend and function TypeScript checks passed.
- Netlify production-context build passed; 46 functions were freshly bundled.
- Initial JavaScript gzip size: 92,812 bytes, within the 100 KB budget.
- Browser bundle scan found no matches for the checked private local credentials.
- Netlify API confirms this deployment is the ready, published production deployment.
- Live entry JavaScript SHA-256 matches the deployed local production bundle.
- Live public settings return HTTP 200 from the database, with BEYOND WHY and the ordered YPS, Intelligence and Self pillars.
- Live homepage, expanded theme and planned-venue navigation rendered successfully with no observed JavaScript errors.
- Live invitation verification succeeded. After the reveal animation settled, the Schedule My Interview button received pointer input and opened the real slot picker at 390px phone width, with no horizontal overflow and no observed JavaScript errors.
- No real interview booking, candidate email or calendar event was created during live verification. The complete booking/success path was tested separately using an isolated localhost fixture.
- Today's remaining available slots are restricted to 7–8 PM and 9–9:30 PM in Amman time; no 8–9 PM slots are offered. At verification, eight slots remained available, with existing bookings preserved.

Screenshots: `outputs/production-release-2026-10-05/live-homepage.jpg` and `live-interview-mobile.jpg`. This report, SQL records and screenshot proofs are retained in both local project copies. External email and calendar delivery were not re-tested through a real production booking.
