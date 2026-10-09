# Venue background — 8 October 2026

Selected original photograph from the user-provided Flickr album, after inspecting venue highlights and comparing two downloaded wide-angle originals.

Source: https://www.flickr.com/photos/203927453@N06/54983071596/
Album: https://www.flickr.com/photos/203927453@N06/albums/72177720331935938
Native resolution: 5472 × 3648, Canon EOS R6, taken 4 October 2025.
Original preserved: output/venue-originals/tedxamman-2025-roman-theatre-54983071596.jpg

Desktop WebP variants: 1920, 3840 and original 5472 pixels wide; 90 quality. Mobile crop: 1280 × 1707. No AI restoration, invented screen content or upscaling in the final published-page assets. Previous enhanced versions remain unused.

The picture source accounts for both viewport width and the image width needed to cover a tall viewport; mobile keeps the speaker and stage visible. Original page content and layout retained, with a gradient for readability.

Local only. No Netlify deploy, Git push, database changes or email sends.

## Verification

Application and function TypeScript checks, production builds in both local workspaces, and Location page lint passed. Browser checks at 3440×1962, 1280×720 and 390×844 showed no horizontal overflow and the appropriate desktop/mobile image loaded. Final desktop proof: `docs/admin-audit/2026-10-08-venue-design/venue-flickr-desktop.png`.

## Full Venue page refinement

- Replaced repetitive white information blocks with a compact editorial layout matching the site’s black, TEDx red and white palette.
- Added section navigation, three venue cards, a clearer heritage section, map/directions, expandable visitor guidance and team/Nashmi links.
- Removed “Proposed for 2027” from all three cards at the user’s request. Retained the shared venue-plan context elsewhere.
- Verified historic date/capacity against Visit Jordan and Jordan eTickets. Corrected the map marker using Department of Antiquities coordinates (31.95165805, 35.93939340).
- Sources: https://international.visitjordan.com/wheretogo/amman/ ; https://www.ticket.gov.jo/en/location/roman-theatre ; https://www.doa.gov.jo/EN/ListDetails/Archeological_Sites/1157/2
- Final application/functions TypeScript builds in both workspaces and Location lint passed. Existing large-chunk warnings remain.
- Browser checks at 390×844, 820×1180 and 1280×720 showed no horizontal overflow. Verified anchor navigation, native accordion click/keyboard expansion, image loading and the embedded map. Screen-size checks do not establish all-browser compatibility.
- Final proof: docs/admin-audit/2026-10-08-venue-design/venue-spaces-final.png
- Local preview uses Netlify Dev in offline mode at localhost:8888, with synthetic settings from the isolated fixture. The fixture map allowlist is restricted to OpenStreetMap, and its directions link now uses the real public landmark link. No real emails or database mutations. No deployment or Git push.
