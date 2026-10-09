import {renderSponsorCallConfirmation} from '../netlify/shared/sponsor-call';
import {renderTeamAnnouncement,renderTeamRequirementReminder} from '../netlify/shared/team-communication-emails';
import { mkdirSync,writeFileSync } from 'node:fs';
import { prepareEmailPresentation,renderAnnouncementEmail } from '../netlify/shared/email-presentation';
import { renderInvitationEmail } from '../netlify/shared/invitation-email-templates';
import { renderOrganizerCorrectionEmail } from '../netlify/shared/organizer-email-templates';
import { buildInterviewAcceptanceEmail } from '../netlify/shared/interview-decision-emails';

const folder = 'tmp/email-previews';
mkdirSync(folder,{recursive:true});
const previews:Record<string,string> = {
  'sponsor-call-confirmation':renderSponsorCallConfirmation({requestKey:'11111111-1111-4111-8111-111111111111',name:'Alex Morgan',email:'alex@example.test',phone:'+962 7 9000 0000',company:'Example Studio',position:'Partnerships Director',message:'We would like to explore supporting the Partners Village and experiences around responsible technology.'}),
  'team-requirements':renderTeamRequirementReminder('Synthetic Team Member',['ted_profile','signedNdaEnglish']),
  'team-2027-announcement':renderTeamAnnouncement('TEDxAmman 2027 — Beyond Why','Thank you for helping turn curiosity into action. Please review the planned event information below.','Synthetic Team Member'),
  broadcast:renderAnnouncementEmail('An update from TEDxAmman','Hello from the organizing team,\n\nThank you for being part of our community. We will share the next conference announcements through our official website: https://tedxamman.org/\n\nSee you in Amman,\nThe TEDxAmman team'),
  'organizer-broadcast':renderAnnouncementEmail('TEDxAmman 2027 Organizers Update','Dear team,\n\nThank you for the care and energy you continue to bring to TEDxAmman. Please review this week\'s priorities and reply to your team lead with any questions.\n\nWith appreciation,\nTEDxAmman Management Team',{organizerAudience:true}),
  'announcement-arabic':renderAnnouncementEmail('أخبار TEDxAmman','أهلاً بكم،\n\nيسعدنا أن نشارككم آخر أخبار TEDxAmman. تابعوا التفاصيل عبر موقعنا الرسمي:\nhttps://tedxamman.org/\n\nنراكم قريباً في عمّان،\nفريق TEDxAmman'),
  interview:renderInvitationEmail({invitationType:'interview',inviteeName:'Sample Candidate',inviteeEmail:'sample@example.org',formattedCode:'DEMO-ONLY-0000',expiresAtLabel:'Example preview only',invitationUrl:'https://tedxamman.org/interview',hasHero:false}),
  organizer:renderInvitationEmail({invitationType:'organizer',inviteeName:'Sample Organizer',inviteeEmail:'sample@example.org',formattedCode:'DEMO-ONLY-0000',expiresAtLabel:'Example preview only',invitationUrl:'https://tedxamman.org/org-invite',hasHero:false}),
  'organizer-correction':renderOrganizerCorrectionEmail({name:'Sample Organizer',reason:'Please replace the English NDA with a complete, signed copy. All pages must be included and clearly readable.',formattedCode:'DEMO-ONLY-0000',ndaEnglishStatus:'rejected',ndaArabicStatus:'verified',expiresAtLabel:'Example preview only'}),
  'organizer-acceptance':buildInterviewAcceptanceEmail('Sample Organizer'),
  ticket:renderInvitationEmail({invitationType:'free_ticket',inviteeName:'Sample Guest',inviteeEmail:'sample@example.org',formattedCode:'DEMO-ONLY-0000',ticketType:'Class C Maxima',expiresAtLabel:'Example preview only',invitationUrl:'https://tedxamman.org/invite',hasHero:false}),
};
for (const [name,html] of Object.entries(previews)) {
  const prepared=prepareEmailPresentation(html,'TEDxAmman preview');
  writeFileSync(`${folder}/${name}.html`,prepared.html);
  writeFileSync(`${folder}/${name}.txt`,prepared.text);
}
writeFileSync(`${folder}/index.html`,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TEDxAmman email previews</title><body style="background:#f2f2f2;color:#111;font:16px Arial;padding:24px"><h1>TEDxAmman email previews</h1><p>Local samples only. No messages have been sent.</p>${Object.keys(previews).map(name=>`<p><a href="${name}.html">${name}</a> · <a href="${name}.txt">plain text</a></p>`).join('')}</body></html>`);
console.log(`Prepared ${Object.keys(previews).length} local previews in ${folder}`);
