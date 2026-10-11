# About & Connect — local design revision

- Replaced the live music image with an authentic 2025 photograph of Ahmad Aburob speaking. Responsive crop preserves his face.
- Replaced gold accents with TED red and neutral tones, and redesigned the contact form as a compact dark panel.
- Embedded the existing Nashmi conversation component, retaining its response handling, safe link rendering, conversation history, voice and management handoff. Chat scroll stays inside its panel. The standalone AI route remains available.
- Removed the duplicate floating chat launcher on the About page only.
- Consolidated the FAQ into 11 concise answers. Five essentials appear initially; all answers remain searchable and available through categories or expansion. Mobile headings and filters take less space.
- Old /contact#ai-section links now open the embedded conversation.

## Validation

Both repository builds passed, including frontend and Netlify Function TypeScript checks. Focused ESLint found no errors; three existing warnings remain in AIAgent (saved-history any type and catch variable).

Six viewport sizes (320×568 through 1920×1080) showed no document horizontal overflow. Speaker image loaded at all sizes. FAQ height fell to about 700px on a phone and 616px at 1280×720. See compact-sizes.json.

Browser checks passed: five/all-eleven FAQ toggle, accordion expansion, answer-content search for Vancouver, synthetic contact submission and newsletter signup, embedded chat response and knowledge-base fallback during simulated AI failure. No real messages or database writes were made. Live AI provider and email delivery were not exercised.

Netlify Dev at localhost:8888 was checked in Chrome for the new photo, five FAQ entries, embedded Nashmi, canonical About title and absence of duplicate launcher. Source and screenshots are synchronized to the canonical project directory. No Netlify deployment or Git push was performed.
