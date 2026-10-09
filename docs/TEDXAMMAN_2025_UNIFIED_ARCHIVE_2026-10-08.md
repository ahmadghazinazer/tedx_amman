# TEDxAmman 2025 — unified archive

Completed locally on 8 October 2026. No deployment, Git push, real email, or database mutation.

## Result

`/legacy` is now titled **TEDxAmman 2025**. `/past-talks` redirects in the client to `/legacy#talks`, preserving an incoming fragment. Navigation, footer, contact links, AI knowledge and sitemap now point to the unified archive.

The page includes the 2025 theme and date; event story and royal patronage; 4,000+ attendance, six main-stage voices and eight Global Idea Search voices; conference highlights video; all 14 full biographies, talk descriptions, topics, tags and external profiles; stage/language/search filters; the Global Idea Search and Nelly Attar’s TED2026 story; both hosts; the three historic spaces; all 16 photographs from the existing archive; and a link to the 2027 theme.

The design uses the existing TED red, dark backgrounds, pale speaker cards, restrained copper year treatment, responsive typography and real conference photography. Images load lazily outside the hero. The highlights video does not preload. Talk cards link directly to YouTube without loading 14 embedded players. Native expandable profiles and a native modal photo viewer support keyboard access, visible focus, previous/next keys, Escape and restored focus. Reduced-motion preferences are respected. Phone inputs use 16px text to avoid automatic input zoom.

## Validation

- Production build passed. Existing large-chunk warning remains.
- Focused lint passed for all changed TypeScript files.
- Local browser checks at default desktop size and 390 × 844: no horizontal page overflow; search, stage filters, language filters, empty-result recovery, profile expansion, gallery expansion and photo viewer working.
- Stage counts: all 14, main stage 6, Global Idea Search 8; Arabic filter 4.
- Name search for Nelly returns one talk.
- Keyboard Enter toggles a speaker profile. Photo navigation works with buttons and left/right keys; Escape closes and restores focus to the originating photograph.
- Native video controls present, source configured with preload=none and playsInline.
- Netlify local preview `/past-talks` visibly redirected to `/legacy#talks`, showing all 14 talks and the updated title.
- All 14 video IDs resolved through YouTube’s official oEmbed endpoint with matching titles and the TEDx Talks channel. Evidence: `admin-audit/2026-10-08-archive/youtube-links.json`. This verifies public metadata, not full playback in every browser or country.
- Loaded images checked without broken-image results. Speaker cards, host portraits, hero and gallery reviewed visually.
- Source changes synchronized to both local project copies. No hosted changes.

## Historical sources

Existing speaker/talk information is reused from `src/utils/speakersData.ts`; existing conference image assets are preserved.

The official [TED Amman episode](https://www.ted.com/talks/ted_idea_search_amman_jordan) supports the Roman Theatre and 4,000-person event story. Official [TED2026 coverage](https://blog.ted.com/wonder-in-a-complex-world-day-4-of-ted2026/) supports Nelly Attar’s later Vancouver appearance. Patronage and venue roles follow the organizer’s supplied event material and existing archive.

## Preview

http://localhost:8888/legacy

Screenshots: `admin-audit/2026-10-08-archive/hero.png`, `speakers.png`, `gallery.png`.
