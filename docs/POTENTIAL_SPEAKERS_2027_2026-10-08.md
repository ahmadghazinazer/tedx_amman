# TEDxAmman 2027 potential speakers — local enhancement

All 13 user-proposed speakers are presented as potential speakers, separate from admin-managed public announcements. This edit does not confirm anyone, create invitations, change production data or deploy to Netlify.

The page includes consistent edited red-X portraits, pillar filters, keyboard-accessible native profile dialogs, full biographies and Beyond Why connections. A dedicated link opens the 2025 archive at its talks section. The homepage previews three potential voices with the same styling and a link to the complete list.

Navigation now offers Theme, Speakers, Schedule and Our Team directly; the AI label is Ask Nashmi. Smaller screens use a scrollable menu to keep these links accessible. Taya and Kenzy are omitted from the public team presentation; other members retain their roles without sub-lead titles. About uses an existing real photograph of a speaker on the TEDxAmman stage. The Theme page uses the site's black, red and white palette, with dedicated links into the three pillars and the existing YPS context.

## Biography and portrait sources

The supplied biographies were checked against professional/organizational sources. The portrait backgrounds were edited using the built-in image-generation tool, preserving identity, pose and clothing; generated originals remain intact. Optimized WebP copies are served locally. Public availability of source photographs does not establish a redistribution license; this work remains a local preview.

| Speaker | Biography reference / portrait source |
|---|---|
| Amjad Masad | [Replit author profile](https://replit.com/blog/author/amjad-masad), [personal biography](https://amasad.me/about) |
| Daniela Amodei | [Anthropic leadership](https://www.anthropic.com/company/leadership) |
| Mo Gawdat | [Official site](https://mogawdat.com/), [Matillion summit portrait](https://www.matillion.com/data-unlocked-2023) |
| Macklemore | [GRAMMY artist record](https://www.grammy.com/artists/macklemore-ryan-lewis/17985/), [ibis RockCorps portrait](https://ibisrockcorps.fr/concert) |
| Alaa Murabit | [Official biography](https://www.alaamurabit.com/about); original portrait credit Abbey Drucker |
| Dr. Rana Dajani | [We Love Reading](https://welovereading.org/about/story/), [Yale portrait](https://morse.yale.edu/profile/rana-dajani) |
| Dr. Omar Hatamleh | [Andromeda Ventures advisory biography and portrait](https://www.andrventures.com/omarhatmleh) |
| Joe Hattab | [BRIDGE Summit biography](https://www.bridgesummit.com/en/speakers/joe-hattab?rid=recx2XL1B2XtigM21), [portrait reference](https://www.suara.com/news/2025/07/18/060000/siapa-joe-hattab-youtuber-yordania-rela-ke-riau-demi-aura-farming-pacu-jalur) |
| Omar Farooq | [1 Billion Followers Summit](https://www.1billionsummit.com/) biography and portrait |
| Hussam Hammo | [WEF profile](https://www.weforum.org/people/hussam-hammo-cc8bd861eb/), [Forbes Middle East portrait](https://www.forbesmiddleeast.com/industry/business/jordanian-entrepreneur-built-tamatem-into-a-regional-key-player-in-the-gaming-industry) |
| Maan Shamayleh | [Peacemakers Network steering members](https://www.peacemakersnetwork.org/cop-inclusivity-steering-members/) lists Ma’in Alshamayleh; user-requested display spelling retained |
| Rawaa Al-Jallad | [Jordan Create speakers](https://www.jordancreate.com/speakers) biography and portrait |
| Ronaldo Mouchawar | [Amazon acquisition history](https://press.aboutamazon.com/2019/5/souq-becomes-amazon-ae-in-the-uae), [Forbes 2026 profile and portrait](https://www.forbesmiddleeast.com/lists/the-middle-easts-top-tech-leaders-2026/ronaldo-mouchawar/) |

AI knowledge now identifies these names as proposals and prohibits invented confirmations or contact status. Existing booking, email and admin workflows are untouched.

## Validation

- Working and canonical production builds passed (application TypeScript, Netlify function TypeScript and Vite build). The existing bundle-size advisory remains.
- Focused lint passed for the new speaker components/data and changed navigation, Footer, About, Speakers, Theme and homepage speaker component.
- Browser checks at 1536 × 960 and 390 × 844 verified responsive layout without horizontal overflow; the 1280 × 720 in-app preview was checked separately.
- Pillar filters returned 4 YPS, 7 Intelligence and 6 Self profiles, with overlapping pillar membership as intended. All 13 appear under All perspectives.
- Representative desktop and mobile dialogs displayed biographies, Beyond Why connections and proposal status; keyboard Escape closed the dialog and restored focus.
- The 2025 link opened the archive talks section. Public Our Team omitted Taya and Kenzy and used Team member labels. About displayed the real stage photograph.
- Final Netlify Dev localhost verification confirmed the 13-speaker page and homepage preview. No Netlify deployment, Git push, real email send or database mutation was performed.

Local screenshots: [Homepage preview](admin-audit/2026-10-08-potential-speakers/home-speakers-preview.png) and [Speaker profile](admin-audit/2026-10-08-potential-speakers/speaker-profile-preview.png).
