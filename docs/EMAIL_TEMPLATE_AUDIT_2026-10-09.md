# Email template audit — 9 October 2026

## Scope and release boundary

Reviewed application-owned email templates and sending paths in `netlify`, `src`, and `scripts`. This is a local code change only: no Netlify deployment, production database changes, SMTP delivery, or customer email resend was performed. Existing received messages are unchanged.

## Findings and changes

- The organizer registration receipt still displayed **Theme To Be Announced**. It now displays **Welcome to Beyond Why.**, summarizes submitted details, explains review and document next steps, and accurately distinguishes registration receipt from department assignment approval. Its PDF theme header was corrected too.
- Sponsor outreach read obsolete theme/date-surprise database settings, producing inconsistent event information. Email copy and its audit snapshot now use the same canonical `EVENT_2027` content as the website.
- Ticket purchase, complimentary issuance, resends, forwarded confirmations, and ticket PDFs contained obsolete theme and arrival copy. They now use Beyond Why, the planned 10 July 2027 date, and the three planned venues. Unsupported fixed door times and promises of particular 2027 artists were removed. Historical photo galleries are explicitly identified as TEDxAmman 2025.
- Newsletter welcome and contact replies were rebuilt with restrained TED red, black and white typography, accessible spacing, table layouts, and inline styles. Newsletter copy no longer promises a VIP status or ticket priority that the subscription workflow does not provide. Automated contact replies identify their AI origin and offer team review.
- Every application-owned send receives one refreshed, complete event brief through the shared SMTP compile hook. This includes saved/queued messages that already contain an older marked brief. An exact standalone obsolete theme heading is corrected without rewriting submitted messages or historical text.
- The complete brief covers Beyond Why, the planned date, Amman, expected attendance, all three pillars and their descriptions, the three planned spaces and their uses, programme direction, The Afters, recording and impact. Planned details remain clearly distinguished from confirmed arrangements.
- Both HTML and plain text are updated at the final SMTP formatting step. Previously supplied stale plain text cannot contradict the refreshed HTML.
- Legacy fixed email columns are responsive; the shared brief and footer stay inside the original email column. QR CID references, signed links, recipients, attachments, financial totals, and delivery workflows are preserved. Submitted contact and ticket details are escaped.

## Sending-path coverage

| Email family | Reviewed entry points / shared paths |
| --- | --- |
| Sponsorship | `sponsor-call`, `sponsor-outreach`, sponsorship confirmation and internal notices, encrypted queue delivery |
| Organizer registration | `organizer-registration`, submitted-summary receipt, internal management notice, PDF theme |
| Team communications | Team requirements, announcements, organizer broadcasts and queued team messages |
| Invitations and onboarding | `invitation-management`, organizer and interview invitations, acceptance/correction, `invitation-ticket-delivery-background` |
| Interviews | `interview-booking`, `interview-slots`, reminders, refusal and interview decisions |
| Ticketing | `purchase-ticket`, `admin-issue-ticket`, `admin-ticket-actions`, invitation ticket delivery, PDF generation |
| Public inquiries | `newsletter-subscribe`, `contact-message`, `speaker-nomination`, `agent-escalation` |
| Administrative and security | `admin-auth`, `admin-password-reset`, `admin-users`, `admin-broadcast`, `smtp-management`, `page-management`, `admin-api`, system alerts |
| One-off operations | `scripts/interview-reminder-2026-10-05.ts` uses shared secure sending; its date-limited historical campaign was inspected, not executed |

All application-owned Nodemailer transports originate in `smtp-runtime`. Raw sponsorship sends also use this runtime. No endpoint creates a bypass transport. External Supabase Auth-generated mail is outside these application templates and was not changed.

## Validation

- 23 synthetic previews generated from actual pure template renderers, with matching plain-text versions. Includes organizer receipt/admin notice, sponsorship call/outreach, tickets, interviews/invitations, broadcasts, Arabic announcement, nomination, newsletter and contact reply.
- 65 targeted tests passed across email formatting, SMTP runtime, sponsorship call persistence, interview decisions, security and checkout reliability.
- The eight new email regression tests verify complete canonical facts in all 23 previews, a single event brief/footer, saved-template refresh, organizer/CC/attachment wiring, sponsor canonical settings, responsive legacy layout, CID/signed URL preservation, input escaping and all application SMTP paths.
- A network-free Nodemailer compile test captures formatted output locally and verifies preservation of recipients/CC/attachments; no real transport socket is opened.
- TypeScript functions check and full production build passed. Existing Vite large-chunk warnings remain unrelated to email changes.
- Organizer preview inspected in desktop and mobile browser widths; normal 390px mobile viewport has no horizontal overflow. Local browser preview is visual verification, not Gmail/Outlook inbox-delivery certification.

Preview command: `npm run preview:emails`. Generated files are ignored under `tmp/email-previews`; they contain synthetic examples, not production recipient data.

No live inbox test was performed and no existing failed/queued production jobs were retried. Live delivery requires a separately authorized deployment of these local changes.
