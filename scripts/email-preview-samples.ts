import {renderSponsorCallConfirmation} from '../netlify/shared/sponsor-call';
import {renderTeamAnnouncement,renderTeamRequirementReminder} from '../netlify/shared/team-communication-emails';
import { prepareEmailPresentation,renderAnnouncementEmail } from '../netlify/shared/email-presentation';
import { renderInvitationEmail, renderInvitationTicketEmail } from '../netlify/shared/invitation-email-templates';
import { renderOrganizerCorrectionEmail, renderOrganizerRegistrationReminderEmail } from '../netlify/shared/organizer-email-templates';
import { buildInterviewAcceptanceEmail, buildInterviewRefusalEmail } from '../netlify/shared/interview-decision-emails';

import { renderOrganizerRegistrationReceipt, renderOrganizerRegistrationAdminNotice } from '../netlify/shared/organizer-registration-email';
import { buildSponsorEmail } from '../netlify/shared/sponsor-outreach-email';
import { renderPurchasedTicketEmail, renderAdminTicketEmail } from '../netlify/shared/ticket-email-templates';
import { renderNewsletterWelcome, renderContactReply } from '../netlify/shared/community-email-templates';
import { renderSpeakerNominationConfirmation } from '../netlify/shared/speaker-nomination-email';
export const sampleOrganizer = {
  firstName:'Sample', lastName:'Organizer', email:'sample@example.test', phone:'+962 7 9000 0000',
  positionLabel:'Operations Member', reference:'ORG-DEMO-ONLY', tedProfileName:'Sample Organizer',
  tedProfileUrl:'https://www.ted.com/profiles/123456789',
};
export const sampleTickets = [{dbTicket:{id:'11111111-1111-4111-8111-111111111111',full_name:'Sample Guest',ticket_type:'Class C Maxima'},cid:'ticketQr'}];
export const emailPreviewSamples:Record<string,string> = {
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
  'organizer-registration':renderOrganizerRegistrationReceipt(sampleOrganizer),
  'organizer-registration-admin':renderOrganizerRegistrationAdminNotice(sampleOrganizer),
  'organizer-registration-reminder':renderOrganizerRegistrationReminderEmail({name:'Sample Organizer',daysElapsed:3,formattedCode:'DEMO-ONLY-0000'}),
  'interview-refusal':buildInterviewRefusalEmail('Sample Candidate'),
  'speaker-nomination':renderSpeakerNominationConfirmation({nominatorName:'Sample Nominator',nomineeName:'Sample Speaker',reference:'NOM-DEMO-ONLY',categories:['Technology'],isSelfNomination:false}),
  'newsletter-welcome':renderNewsletterWelcome(),
  'contact-reply':renderContactReply('Sample Guest','Our announced theme is **Beyond Why**. You can find the complete planned event details below.','How can I get involved in TEDxAmman 2027?'),
  'sponsor-outreach':buildSponsorEmail('Example Studio','Technology','Sample Partner',{emailTone:'warm',customOpening:'',partnershipFocus:'',nextStep:'',ctaLabel:'Explore partnership opportunities',ctaUrl:'https://tedxamman.org/sponsors'}),
  'ticket-rsvp-confirmation':renderInvitationTicketEmail({firstName:'Sample',fullName:'Sample Guest',ticketType:'Class C Maxima',ticketNumber:'TKT-DEMO-ONLY',hasHero:false}),
  'ticket-purchase':renderPurchasedTicketEmail('Sample Guest',sampleTickets,'ORDER-DEMO-ONLY',true,{totalCost:50,baseCost:50,discountAmount:0,serviceCharge:0}),
  'ticket-complimentary':renderAdminTicketEmail('Sample Guest',sampleTickets,'ORDER-DEMO-ONLY',true,{totalCost:0}),
  'ticket-admin-paid':renderAdminTicketEmail('Sample Guest',sampleTickets,'ORDER-DEMO-ONLY',true,{totalCost:50}),
};
