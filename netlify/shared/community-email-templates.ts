import { escapeHtml } from './public-request';
import { renderBrandedEmail } from './email-presentation';

export function renderNewsletterWelcome(): string {
  return renderBrandedEmail({
    title: 'Stay curious. Go beyond.',
    preheader: 'Welcome to the TEDxAmman newsletter — discover Beyond Why and the plans for 2027.',
    bodyHtml: `<p>Welcome to the <strong>TEDxAmman community</strong>. Thank you for subscribing to our official newsletter.</p><p>Our next chapter is <strong>TEDxAmman 2027 — Beyond Why</strong>. The full event brief below introduces our three pillars, planned date and the experiences we are developing across downtown Amman.</p><h2 style="font-size:20px;line-height:28px;color:#111111;">What we will share</h2><p><strong>Speakers and ideas:</strong> New perspectives, lineup announcements and stories from our stages.</p><p><strong>Tickets and practical details:</strong> Release announcements, published ticket information and arrival updates.</p><p><strong>Inside TEDxAmman:</strong> Community stories, partnership experiences and the people bringing our plans to life.</p><p>You are receiving this message because you subscribed. To change your preferences or leave the newsletter, reply to our team.</p><p>With appreciation,<br><strong>The TEDxAmman Team</strong></p>`,
    cta: { label: 'Discover Beyond Why', url: 'https://tedxamman.org/theme' },
  });
}

/** Escape before applying limited formatting; a generated reply is never HTML. */
export function formatMarkdownForEmail(text: string): string {
  return escapeHtml(text).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>');
}

export function renderContactReply(name: string, response: string, originalMessage: string): string {
  return renderBrandedEmail({
    title: 'A reply from TEDxAmman',
    preheader: 'Your inquiry, our automatic reply and the complete TEDxAmman 2027 event brief.',
    bodyHtml: `<p>Dear ${escapeHtml(name)},</p><p>Thank you for getting in touch. We have received your message.</p><h2 style="font-size:20px;line-height:28px;color:#111111;">Your automatic reply</h2><p>${formatMarkdownForEmail(response)}</p><p style="font-size:13px;color:#666666;">This reply was prepared by our AI assistant using published event information. Reply to this email if you would like our organizing team to review your question personally.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;border-left:3px solid #e62b1e;background:#f5f5f5;"><tr><td style="padding:20px;font-size:14px;line-height:23px;"><strong>Your original inquiry</strong><p style="margin-bottom:0;">${escapeHtml(originalMessage).replace(/\n/g, '<br>')}</p></td></tr></table><p>For another question, meet Nashmi on our website. The full event brief below outlines Beyond Why and the plans for 2027.</p><p>With appreciation,<br><strong>TEDxAmman Organizing Team</strong></p>`,
    cta: { label: 'Ask Nashmi', url: 'https://tedxamman.org/ai-agent' },
  });
}
