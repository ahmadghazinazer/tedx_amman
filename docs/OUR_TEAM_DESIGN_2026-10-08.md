# Our Team — local design refinement

Replaced the white organizational chart with a coordinated black, TEDx red and white presentation. The page now includes an editorial hero, original red-X organizer portraits, concise founder introductions with native expandable biographies, accessible social links, simple department groups, a compact TED journey and a link to explore joining the team.

The public team endpoint remains read-only. Existing published names, roles, department relationships, photographs and social links drive the presentation. Public filtering still omits Taya and Kenzy and removes sub-lead titles. Unknown people use their own photograph or initials instead of another person's portrait. Image failures fall back without repeated requests. Long biographies remain available, and motion respects reduced-motion preferences.

## Validation

- Working and canonical builds passed application TypeScript, Netlify function TypeScript and Vite build. The existing bundle-size advisory remains.
- Focused ESLint and whitespace checks passed.
- Responsive layout checks covered 320 × 740, 390 × 844, 768 × 1024, 1280 × 720 and 1536 × 960, with no horizontal overflow.
- The short desktop hero fits a 720-pixel viewport. Mouse and keyboard biography toggles worked, and section navigation reached the intended content.
- The localhost preview loaded all 12 currently published public profiles; their department assignments were preserved. No image failures or excluded names appeared in the final phone check.
- The page uses one main landmark and preserves the site's existing toolbar and footer.
- No Netlify deployment, Git push, production mutation or email send was performed.

Preview: [Our Team](http://localhost:8888/ourteam).
Screenshot: [Desktop hero](admin-audit/2026-10-08-team-design/team-hero-desktop.png).
