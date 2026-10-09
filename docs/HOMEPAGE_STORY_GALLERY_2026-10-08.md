# Homepage story gallery — 8 October 2026

Added three existing TEDxAmman 2025 event photographs to the homepage's “Our 2025 Story” section: the illuminated theatre, the audience and a violin performance. Preserved the two-column introduction, black background, original heading, archive link and homepage screen sizing.

The gallery uses a larger lead photograph, subtle borders, numbered captions and restrained hover movement. On mobile the lead image spans both columns. Images reuse the project's optimized asset pipeline, load lazily, have fixed intrinsic dimensions and descriptive alternative text. Reduced-motion preferences disable hover transitions. Images remain visible without relying on an entrance-animation observer.

Validation: production build and focused ESLint passed. Safari desktop visual inspection confirmed all three photographs and captions. At a 390 × 844 CSS viewport, all images loaded without horizontal overflow; longer content remains scrollable instead of being clipped. Desktop sizing at 960 × 600 and 1440 × 900 was also checked. Build retains the existing bundle-size advisory.

Screenshot: `admin-audit/2026-10-08-story/desktop-safari.png`.

Local changes only. No Git push, Netlify deployment, production database changes or emails.
