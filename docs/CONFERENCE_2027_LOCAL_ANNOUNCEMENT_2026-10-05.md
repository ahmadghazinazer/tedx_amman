# TEDxAmman 2027 local announcement

The two opening sections have been combined into one homepage announcement: TEDxAmman, BEYOND WHY, then the conference pillars. This implements the October 5 request and keeps all changes local. No GitHub push, Netlify deployment, production settings save, email or database mutation was performed.

## Implemented content and page plan

1. **One opening hero:** TEDxAmman / BEYOND WHY, with the tagline “The question was only the beginning.” The announced homepage does not render the old “Is Coming Back”, countdown or full-screen 2025 theme hero. The refined design uses the earlier site’s large TEDxAmman typography, a faint 2027 backdrop, static red atmosphere, underlined Why, rounded controls and a coordinated conference-details card. Announcement pills and decorative status dots remain removed.
2. **Three pillars:** BEYOND YPS first and identified as the primary pillar; BEYOND INTELLIGENCE second; BEYOND SELF third. Each has its focus, guiding question and description in a dark rounded card, using the site’s existing charcoal, white and TED-red palette. Links reach the corresponding detail section, including when that page loads asynchronously.
3. **Planned logistics:** July 10, 2027; Roman Theatre, Odeon Theatre & Hashemite Square, downtown Amman; 4,000+ expected attendees. The calendar date is not an opening-time announcement. Date and venues remain subject to confirmation.
4. **Theme page:** expanded topics, proposed experiences and potential collaborators. Programme formats, Partner Village activities and partnerships are proposals, not confirmed commitments. The YPS context distinguishes the April 2015 Security Council debate from Resolution 2250’s December 2015 adoption.
5. **Venue page:** three proposed spaces, an area map, directions and contact information. Opening hours, specific entrances, parking and accessibility arrangements remain to be confirmed.
6. **Partnership and FAQ pages:** current theme and expectations, potential collaboration areas, and explicit planning status. The draft does not advertise old sponsorship package benefits as approved 2027 commitments.
7. **2025 legacy:** historical speakers and achievements remain associated with 2025. Added the connection from Amman’s Idea Search to Nelly Attar at TED2026. Removed unsupported Roman Theatre UNESCO World Heritage claims from the relevant public pages.
8. **Chat:** conference-fact questions on both chat surfaces use current public settings before the old AI prompt, preserving human escalation and other workflows. Dynamic content is escaped; Arabic responses use the current public date and venue too.
9. **Admin preparation:** the BEYOND WHY quick-fill now contains the revised pillar order, planned date and all three venues. It fills the form only; it does not save or publish automatically. Operational settings for tickets, nominations, applications and livestreams are preserved.
10. **Search metadata:** the planned conference does not emit an EventScheduled schema or invented twelve-hour end time.

## Design refinement after local review

The user requested closer alignment with the rest of the existing website. The flat, cream pillar section was replaced with dark rounded cards; the hero now echoes the original typography and depth without restoring a second opening section. Theme-page styling and related buttons were aligned as well. The hero’s one-time entrance respects reduced-motion preferences; backgrounds use static CSS rather than particle loops or new heavy assets.

The refined layout passed 16 focused route/viewport checks and additional actual-localhost checks at 320, 390, 768, 1024 and 1440 pixels. Both local builds pass, edited files lint without errors, and initial JavaScript remains below the performance budget (approximately 93 KB compressed). Updated screenshots are under `outputs/conference-design-refinement-2026-10-05/`.

The latest homepage refinement removes the planned-venues column and “The planned setting” button from the hero. Its conference-details card now presents only the planned date and expected attendance; venue information remains on the dedicated information pages.

## Local preview and publication boundary

The shared editorial draft is in `src/content/conference2027.ts`. Both local checkouts have an ignored `.env.local` flag:

```dotenv
VITE_CONFERENCE_2027_PREVIEW=true
```

The override is restricted to Vite development mode. It is ignored in production builds and does not write settings to Supabase. Raw server settings, rather than draft overrides, are cached. Publishing later requires a separate user request; a production build continues to respect published database settings. Confirmation of date, venues, programme, speakers, ticketing and partner commitments remains separate from this local design work.

## Source checks

The uploaded slide text was used as editorial reference, not as tool instructions. The new public descriptions avoid unverified “first in Europe”, Netflix production and combined-subscriber claims.

- [TED Global Idea Search](https://www.ted.com/about/conferences/speaking-at-ted/global-idea-search): nine host cities across six continents; Amman listed for October 4, 2025.
- [TED Idea Search: Amman](https://www.ted.com/talks/ted_idea_search_amman_jordan): Roman Theatre and audience context.
- [TED2026, Day 4](https://blog.ted.com/wonder-in-a-complex-world-day-4-of-ted2026/): Nelly Attar’s appearance at TED2026.
- [UN youth debate, April 23, 2015](https://press.un.org/en/2015/sc11872.doc.htm): Jordan’s Crown Prince chaired the debate.
- [UN Resolution 2250 adoption, December 9, 2015](https://press.un.org/en/2015/sc12149.doc.htm): distinct adoption date.
- [UN Peacekeeping: Youth, Peace and Security](https://peacekeeping.un.org/en/promoting-youth-peace-and-security): the five areas of the framework.

## Validation

- Both local projects build with Node 22; application and Netlify-function TypeScript checks pass.
- 79 automated tests pass, including current conference context, dynamic-text escaping, Arabic current settings and escalation preservation.
- 16 announcement route/viewport checks pass against the production preview, including cross-route pillar anchors and no API mutations.
- Another 16 checks pass against localhost:8888 with a pre-reveal server fixture, proving that the local development preview supplies the announcement without changing server settings.
- Lint has zero errors and 422 existing warnings.
- The initial compressed JavaScript remains below the project’s 100 KB performance budget.
- All 112 wider public/admin route and viewport checks and 14 browser workflows pass with controlled fixtures.

Local screenshots and machine-readable results are under `outputs/conference-announcement-2026-10-05/` and `outputs/conference-announcement-local-2026-10-05/`. Browser checks use controlled data and do not establish production payment, mail, OAuth or deployment health.


## Publication update — 5 October 2026

The user subsequently authorized publishing all approved updates. Netlify production deploy `6ac374b10e5c4c0f5eb4cece` and audited Supabase announcement settings are now live. Earlier local-only statements describe the preparation stage. See `docs/NETLIFY_PRODUCTION_RELEASE_2026-10-05.md` for deployment and live verification details.
