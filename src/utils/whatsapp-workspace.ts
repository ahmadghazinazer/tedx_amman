export const WHATSAPP_SIGNATURE = 'TEDxAmman Management Team';
export const WHATSAPP_REQUIREMENTS: Record<string,string> = {
 registration:'organizer registration form',ted_profile:'public TED.com profile link',formalPhoto:'formal photo',cvResume:'up-to-date CV (PDF or Word, up to 10 MB)',signedNdaEnglish:'signed English NDA',signedNdaArabic:'signed Arabic NDA',
};
export interface WhatsAppContact {
 id:string;name:string;phone:string|null;category:'team'|'external';active:boolean;optedOut:boolean;remindersEnabled:boolean;holdReason:string;updatedAt:string;registrationId:string|null;missing:string[];reviewPending:boolean;lastOutboundAt:string|null;lastReminderAt:string|null;lastInboundAt:string|null;
}
export interface WhatsAppMessage {id:string;contact_id:string;direction:'inbound'|'outbound';kind:string;body:string;status:string;created_at:string;finished_at:string|null;error:string|null;provider_id:string|null;}
export interface WhatsAppDevice {id:string;name:string;phone:string;enabled:boolean;lastSeenAt:string|null;connected:boolean;}
export interface WhatsAppReport {contacts:WhatsAppContact[];messages:WhatsAppMessage[];devices:WhatsAppDevice[];}
export function normalizeWhatsAppPhone(input:unknown):string|null {
 let number=String(input||'').trim().replace(/[\s()+.-]/g,'');
 if(number.startsWith('00'))number=number.slice(2);
 if(/^07[789]\d{7}$/.test(number))number='962'+number.slice(1);
 if(/^7[789]\d{7}$/.test(number))number='962'+number;
 return /^[1-9]\d{9,14}$/.test(number)?number:null;
}
export function whatsappReminder(contact:Pick<WhatsAppContact,'name'|'missing'>):string {
 const first=contact.name.trim().split(/\s+/)[0]||'there';
 if(contact.missing.includes('registration'))return `Hi ${first},\n\nA quick follow-up from the ${WHATSAPP_SIGNATURE}: your organizer registration is still awaiting submission.\n\nPlease complete https://tedxamman.org/org-invite using your existing organizer invitation code. You’ll need your CV, formal photo, signed English and Arabic NDAs, and public TED.com profile link.\n\nFor help with your code or missing items, reply here on WhatsApp or email communication@tedxamman.org. Thank you!\n\n${WHATSAPP_SIGNATURE}`;
 if(!contact.missing.length)return '';
 return `Hi ${first},\n\nWe’re completing your TEDxAmman onboarding record and still need:\n\n${contact.missing.map(k=>'• '+(WHATSAPP_REQUIREMENTS[k]||k)).join('\n')}\n\nPlease send ${contact.missing.length===1?'it':'these'} here on WhatsApp or email communication@tedxamman.org. Your other submitted documents are already on file. If you’ve already sent an update, please let us know so we can match it to your record. Thank you!\n\n${WHATSAPP_SIGNATURE}`;
}
export function whatsappSendBlock(contact:WhatsAppContact):string|null {
 if(!contact.active)return 'Inactive contact';if(contact.optedOut)return 'Contact opted out';if(contact.holdReason)return contact.holdReason;if(!contact.phone)return 'Add a verified phone number';return null;
}
