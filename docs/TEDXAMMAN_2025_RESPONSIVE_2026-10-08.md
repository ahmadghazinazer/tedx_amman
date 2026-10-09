# TEDxAmman 2025 responsive review — 8 October 2026

Local changes only. No Git push, Netlify deployment, real email sends or database mutations were performed in this review.

## Changes

- Anchored the shared fixed toolbar explicitly to the top and both sides of the viewport, with device safe-area spacing.
- Made the mobile navigation scroll within the available screen height; Escape closes it.
- Removed the archive hero’s 1,000-pixel height ceiling. It fills the available viewport and allows natural scrolling when content needs more room.
- Kept the archive hero footer in layout flow, separated it from navigation links and reserved space for the chat control.
- Added safe-area spacing, flexible columns, long-text wrapping and compact spacing for short windows.
- Kept photo-dialog images and controls accessible in landscape, with scrolling for limited-height screens.
- Added Will Davis as Global TEDx Director in Who was in the room.

## Validation

Production builds passed in both local project copies. Focused ESLint passed for Navbar.tsx and Legacy2025.tsx.

Archive DOM layout checks covered 320×568, 375×667, 390×844, 700×800, 768×1024, 844×390, 1024×768, 1280×720, 1440×900, 1920×1080 and 2560×1440. No archive text or controls exceeded screen width in the checked layouts. Very small and short windows intentionally scroll rather than shrinking text excessively.

Native Safari rendered the built preview correctly at normal and increased browser zoom. Chrome independently verified 390×844, 844×390 and 1280×720, with the toolbar at y=0 and no archive text overflow. Mobile navigation and landscape photo-dialog controls were exercised.

This coverage validates the checked layouts, not every browser version or device.

## Local preview

http://localhost:8888/legacy runs through Netlify Dev using the production build via Vite preview, rather than the Vite development script preamble that the existing security policy blocks in Safari. Production security headers were preserved. Rebuild after subsequent source edits to refresh this built preview.

An isolated synthetic-data preview is also available at http://127.0.0.1:8892/legacy.

Screenshots: docs/admin-audit/2026-10-08-archive-responsive/.
