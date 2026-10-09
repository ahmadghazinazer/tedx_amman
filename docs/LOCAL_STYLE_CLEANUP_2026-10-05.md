# Local visual cleanup — 5 October 2026

All changes remain local. No GitHub push, hosted build or Netlify deployment was performed. Netlify Dev is running in offline mode at http://localhost:8888.

Removed the decorative “New Conference Announced”, “Coming 2027” and similar promotional badges. Removed floating red-dot particle effects and simplified ornamental pills across public pages, archives and invitation screens. Useful labels remain as plain text. The home date announcement now uses simple horizontal rules instead of a glowing glass card. The navigation's AI link uses ordinary text; animated sparkle icons and cosmetic online dots were removed. Chat, booking, form and admin functionality remains available.

Preserved functional status/selection information, TEDx colors, buttons, data and external integrations. No database modifications or notifications were made during this cleanup.

Validation: production type-check/build passed; lint has zero errors and 422 existing warnings; 112 route/viewport checks and 14 browser workflow checks passed using local fixtures with off-origin requests blocked. A separate fixture checked organizer invitation verification, reveal continuation and access to the registration form. Homepage inspection at 1440px and 390px found no old announcement badge text, decorative red dots, overflow or browser runtime errors. Screenshots are saved in the original project's outputs/style-cleanup-2026-10-05 folder.

Both local copies have matching source files. These checks cover the local application and fixtures; they do not certify live email/payment/Calendar delivery. Changes have not been published.
