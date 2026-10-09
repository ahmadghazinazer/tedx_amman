# Homepage speakers — 8 October 2026

Replaced the homepage 2025 speaker carousel, Global Idea Search speaker carousel and 2025 hosts section with one full-screen TEDxAmman 2027 Speakers section. Removed the unused historical portrait imports, biographies, carousel state and speaker popup from Home. Historical speaker pages and archive records remain intact.

The section reads the existing public speaker endpoint for the current conference year, showing only active and revealed speakers in display order, with no historical fallback. Empty lineups show a styled announcement panel. Loading and request failure states are distinct, with retry on failure. The CTA links to the speaker page when names are published, to nominations when open, otherwise to conference updates.

Validation: production build and focused ESLint checks passed. Localhost showed the empty 2027 announcement correctly with no prior speaker or host names in homepage headings. Desktop 1440 × 900 and phone 390 × 844 had a full-height section and no horizontal overflow. Public endpoint was inspected for year/status/reveal filtering. Published-lineup rendering was not exercised with production mutations.

Source and screenshot evidence synchronized in both local folders. No Netlify deploy, Git push, production mutation or email send.

## Connected Speakers page follow-up

The current /speakers page now displays only the current edition, with the 2025 speaker and host archive preserved on /legacy. Replaced decorative silhouette placeholders with a clear announcement panel. Added cancellable loading, error/retry states, edition/status filtering, lazy portraits, keyboard-operable revealed speaker cards, and reduced-motion support for ambient animation.

Verification: production build and focused lint passed after the final change. Desktop 1440 × 900 and mobile 390 × 844 had full-height sections and no horizontal overflow. The 2025 Archive link was clicked and the previous speakers and hosts were verified on /legacy. The current localhost endpoint returned an empty lineup and the announcement state rendered correctly. No production records were added to test published speakers.
