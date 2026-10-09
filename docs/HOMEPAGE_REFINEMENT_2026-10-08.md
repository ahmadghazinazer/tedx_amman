# Local homepage refinement — 8 October 2026

The 2027 opening section uses compact responsive typography, a subdued outlined year, red stage lighting, curved lines and slow sweeping light ribbons. Decoration uses CSS transforms and opacity, respects reduced motion, and pauses when the hero is offscreen or the tab is hidden.

The former date/attendance card, confirmation footer and visible pause control were removed as requested. A four-part countdown replaces the card. It reads the configured conference date, including its timezone, counts to the start of the planned calendar day (not a claimed programme opening time), updates while visible and clamps at zero. Invalid dates hide the countdown.

Verification: countdown timezone, rollover, deadline and invalid-date tests; existing conference content tests; frontend TypeScript and focused lint checks; production build. Browser verification covers 1440 × 900 desktop, 390 × 844 and 320 × 800 phones, no horizontal overflow, visible countdown, and pillar navigation. Build retains the existing large-chunk warning for unrelated admin/Excel modules.

Files are synchronized to both local working folders. No deployment or Git push was performed. Local Netlify Dev remains at http://localhost:8888/.

The hero now uses the dynamic browser viewport as its minimum height, with viewport-unit fallbacks and centered content. The next section remains below the initial viewport; short windows and larger text can still scroll without clipping. Checked five desktop/phone viewport sizes and Safari visually.

The background year now has a more defined warm copper/red outline and a softly fading fill, with a solid tint fallback. This keeps the year clearer while the TEDxAmman wordmark stays in the foreground. The existing animation, countdown and responsive sizing remain intact. Desktop and mobile visual checks and the production build passed; the existing unrelated bundle-size warning remains.

Theme introduction refinement: the hero link now reads “Get to know the theme” and uses a fine copper edge with a red arrow. It scrolls to the existing pillars anchor, preserving shared theme-page links. The homepage introduction uses a two-column editorial layout, the 2025-to-2027 theme story and quieter pillar cards. Mobile stacks the story and cards. Desktop button navigation, 390px and 320px layouts without horizontal overflow, focused lint and the production build passed. No production data, email, deployment or Git push was involved.

Follow-up: removed the arrow from “Get to know the theme”, removed its unused icon import/styles and balanced the button padding. The link still targets #pillars. Browser inspection confirms no SVG icon remains; focused lint passed. Changes are local only.

Follow-up: removed “Counting down to the planned day. Opening time to be announced.” and its unused styles. Verified the text is absent and all four countdown units remain. Updated both local folders; no deployment.

## Fullscreen homepage sections

All direct homepage sections and the footer now have a dynamic viewport minimum height. Document-level mandatory scroll snapping aligns sections at their starts, and body horizontal clipping avoids an intermediate scroll container that would prevent snapping. The layout remains the normal document scroller, preserving navigation, hash links and browser history. Styling is scoped to the homepage and disappears on other routes. Longer sections can grow when phone layouts or browser zoom require more room; text is not artificially scaled down or cropped.

Existing designs are retained with content centered vertically, responsive vertical padding, video frames sized to the available window height, and responsive moment images and speaker portraits. The viewport sizing has vh/svh fallbacks. Speaker dialogs disable section snapping while open.

Verification: all 14 visible sections are exactly one viewport tall at 1440 × 900 and 1920 × 1200. At 960 × 600, 390 × 844 and 320 × 800, every section is at least one viewport tall, and longer sections remain scrollable; no horizontal overflow. Native scrolling settles on a single section (tested theme → legacy, plus another section transition). The theme button lands at the exact section start. Mobile scrolling inside the longer theme section stays within that section. Navigating to /theme removes the homepage snapping styles. Safari visual verification shows the full theme section without neighboring sections. Production build passed; existing unrelated bundle-size warnings remain.

All source changes and verification artifacts are synchronized in both local folders. No Netlify deployment, Git push, production data write or email send was performed.
