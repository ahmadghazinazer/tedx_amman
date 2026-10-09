# TEDxAmman 2025 archive content and photographs

Local changes only. No Netlify deployment, Git push, production database mutation or email dispatch.

## Content review

Reviewed the 51-page TEDxAmman & TED Global Idea Search Proposal 2025 PDF, including royal patronage (page 2), MC profiles (pages 9–10), venues (pages 31–39), cultural programme (pages 41–44) and The Afters (page 45). Treat it as a proposal, not proof that every planned activity occurred. The archive retains the 14 published talks rather than earlier proposed speaker names.

Royal patronage and the cultural programme were checked against PSUT’s post-event report:
https://psut.edu.jo/en/news/hrh-princess-sumaya-bint-el-hassan-patronises-2025-edition-of-tedxamman-at-the-roman-theatre

The actual gala dinner at Signia by Hilton Amman is confirmed by the user. The official ticket listing also named Signia for The Afters:
https://etathkara.com/en/TEDxAmman25

Host biographies were expanded using the proposal and published coverage. Rateel is identified as Saudi and the youngest MC to host a TEDx stage. Her exact age is omitted because sources differ (13 versus 14). The minister paragraph was removed at the user’s request.

## Presentation

- Corrected contact defaults, retired-address normalization, public fallback addresses and local fixture contact to contact@tedxamman.org.
- Moved seven archive links into the initial hero, visible at 1280×720 and 390×844.
- Added a prominent royal-patronage panel and fuller MC profiles.
- Replaced the temporary skyline photograph in The Afters with the user-selected actual dinner photographs: gallery/30.jpg, gallery/pic_1.jpg and gallery/29.jpg.
- Added the selected slideshow/slide7.jpg photograph for Autostrad and violin_show.jpg for the violin performance. Original repository assets are imported through the existing image optimizer instead of hardcoding generated build filenames.
- Dinner photographs use a responsive mosaic and open in the existing full-size viewer. Music photographs also open in that viewer. The complete archive gallery now contains 20 photographs.
- Preserved lazy loading, intrinsic image dimensions, keyboard focus, native dialog controls and reduced-motion support.
- Updated local AI historical knowledge with the dinner, host and cultural context.

## Validation

Production build passed. Focused archive lint passed without warnings; the broader contact-change lint passed with existing warnings and no errors.

Browser verification used both the isolated local fixture and Netlify dev. Verified the requested photographs loaded, the skyline and minister paragraph were absent, contact links use the correct email, all 14 YouTube links remain present, speaker biographies expand, and the dinner/music photograph viewer opens the correct image. Next-photo and close controls worked. Phone layout at 390×844 had no horizontal overflow.

Screenshots: docs/admin-audit/2026-10-08-archive-content/.

Both local project copies contain the changes. Live external integrations were not exercised by these UI edits.

## Navigation and distinguished guests

Replaced the 2025 Archive dropdown with a direct TEDxAmman 2025 link. Media appears once in desktop and mobile navigation. The desktop navigation now starts at 1280px so the longer archive title does not crowd tablet widths.

Added a gold-accented Who was in the room section immediately after royal patronage. It includes all seven guest/community groups, four international teams and a single 4,000+ / 6 / 8 statistics strip. Speaker totals derive from the published speaker lists. Kelly Stoetzel and Kelli Hsu spellings were checked against TEDxAmman’s published LinkedIn coverage: https://www.linkedin.com/company/tedxamman . Wing photography credit follows the event organizer’s supplied information. Historical AI knowledge includes the same guest context.

Production build and focused lint passed. Browser checks at 1280×720 and 390×844, plus a tablet navigation check at 1024×768, verified the direct archive link, one Media entry, all seven hero links visible above the hero footer, menu closing after archive navigation, all eleven attendee/team entries, correct statistics and no horizontal overflow.
