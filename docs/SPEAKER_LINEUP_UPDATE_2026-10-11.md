# Potential speaker lineup update — 11 October 2026

Changes in the original `tedx_amman` project:

- Replace Maan's public profile with Dr. Yasar Jarrar, using the supplied biography and Beyond YPS / Beyond Self pillars.
- Add UNFPA Representative as a proposed institutional voice under Beyond YPS. The Jordan Country Office / Arab States Regional Office choice remains deliberately open, as supplied.
- Remove the overlaid labels from every potential-speaker portrait on the homepage and Speakers page. The page heading and profile participation notices remain.
- Preserve Maan as a hidden admin record and retain the archived portrait mapping. Preserve all other managed profiles.
- Use the existing Supabase version-checked save routine and its transactional audit entries; no schema or authentication changes.

## Artwork

Final project assets:

- `src/assets/speakers/2027/yasar.webp` — 800 × 1000 WebP.
- `src/assets/speakers/2027/unfpa.webp` — 800 × 1000 WebP.
- `src/assets/speakers/2027/unfpa.svg` — editable source for the typographic institutional placeholder.

Yasar's artwork was edited using the built-in imagegen tool, with the supplied YassarJarrar.jpeg as the identity reference and the existing maan.webp as the design reference. The selected output was copied into the original project and resized/encoded using Sharp. The UNFPA placeholder was drawn as SVG and rasterized with Sharp.

Final imagegen prompt:

> Edit target: first image is Dr. Yasar Jarrar's supplied actual portrait. Second image is strictly the composition and background reference; do not use that person's face. Create a finished 4:5 vertical TEDxAmman potential speaker portrait matching the second image's design exactly: pure deep black background and the same huge vivid TED red X filling the frame behind the person, subtle red glow near the bottom. Remove the grey studio background from the first portrait and replace it with the reference red X design. Preserve Yasar's actual face, hair, age, natural expression and identity exactly. Preserve his dark navy suit, pink shirt and crossed arms. Frame him larger from chest upwards like the reference; face positioned around upper center, no excessive headroom. Crisp clean photographic cutout edges, natural realistic skin texture, no beauty alteration, no fake features. No text, badges, logos, watermarks or extra objects. Professional consistent speaker lineup artwork.

The new public artwork is stored in the existing `speaker_photos` bucket so already-open website sessions can resolve the new images while refreshing their managed lineup. Bundled project assets also support the admin portrait registry and local preview.

## Validation

- Six speaker security/database tests passed: role checks, visibility persistence, retry/version checks, anonymous restrictions, and audit rollback.
- Production build, function TypeScript checks, Cloudflare type checks, secret scan, and Free-plan bundle checks passed.
- Sixteen Cloudflare runtime compatibility checks passed with external network blocked and no real emails sent.
- Chrome and WebKit, desktop plus Android/iPhone emulation: correct 14-profile lineup, no Maan card, new images decoded, both profile dialogs opened and closed, correct YPS/Self filters, no horizontal overflow, no portrait overlay labels, and no JavaScript errors.
- Browser emulation does not claim physical-device testing.

## Publication completed

The production Cloudflare Worker and static assets were deployed successfully. All 23 original production secret bindings and the existing scheduler mode were retained on Cloudflare Free.

The live managed lineup was updated through the existing audited RPC using Ahmad Al-Nazer's active Super Admin identity. Verified 14 visible profiles, Maan hidden, the exact supplied new copy and pillars, and every other managed profile unchanged.

The same four Chrome/WebKit desktop/phone scenarios passed against https://tedxamman.org after publication, including image decoding, both pop-ups, filters, carousel, zero portrait-overlay labels, and no horizontal overflow or JavaScript errors. The live public API also returned 14 profiles with Yasar and UNFPA and no Maan.

Private deployment/database receipts and browser evidence are under `.cloudflare/`. Production credentials were not included in the website bundle or this document.
