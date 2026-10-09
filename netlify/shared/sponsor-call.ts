import crypto from 'node:crypto';
import { publicText, publicEmail, PublicRequestError, escapeHtml } from './public-request';
import { renderBrandedEmail } from './email-presentation';

export const SPONSOR_CALL_CC = ['a.alnazer@tedxamman.org', 't.sarayji@tedxamman.org', 'sponsorship@tedxamman.org'];
export const SPONSOR_CALL_SUBJECT = 'Your partnership call request — TEDxAmman 2027';
export interface SponsorCallInput { requestKey: string; name: string; phone: string; email: string; company: string; position: string; message: string }
const singleLine = (value: unknown, label: string, max: number) => {
  const text = publicText(value, label, max);
  if (/[\r\n\t]/.test(text)) throw new PublicRequestError(`${label} must be on one line.`);
  return text;
};
export function validateSponsorCall(body: Record<string, unknown>): SponsorCallInput {
  const requestKey = publicText(body.requestKey, 'Request reference', 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) throw new PublicRequestError('A valid request reference is required.');
  const phone = singleLine(body.phone, 'Phone number', 40);
  if (!/^\+?[0-9 ()\-.]+$/.test(phone) || phone.replace(/\D/g, '').length < 7 || phone.replace(/\D/g, '').length > 15) throw new PublicRequestError('Please enter a valid phone number, including your country code.');
  return { requestKey: requestKey.toLowerCase(), name: singleLine(body.name, 'Name', 120), phone, email: publicEmail(body.email), company: singleLine(body.company, 'Company', 160), position: singleLine(body.position, 'Position', 120), message: publicText(body.message, 'Message', 1500) };
}
export function sponsorCallFingerprint(input: SponsorCallInput) {
  return crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');
}
export function renderSponsorCallConfirmation(input: SponsorCallInput): string {
  const rows = [['Name', input.name], ['Company', input.company], ['Position', input.position], ['Phone', input.phone], ['Email', input.email]];
  return renderBrandedEmail({ title: 'A conversation worth starting.', preheader: 'Your partnership call request is with the TEDxAmman team.', bodyHtml: `
    <p style="color:#e62b1e;font-size:11px;letter-spacing:2px;font-weight:700;margin:0 0 20px;">PARTNERSHIPS / TEDxAMMAN 2027</p>
    <p>Hello ${escapeHtml(input.name)},</p>
    <p>Thank you for your interest in partnering with TEDxAmman, the largest TEDx conference in MENA. We have received your request for a call, and our partnerships team will contact you using the details below to arrange a conversation.</p>
    <p>A call has not been scheduled yet. Our team is copied on this email, so you can reply here to add anything.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:2px solid #e62b1e;margin:24px 0;table-layout:fixed;">${rows.map(([label,value]) => `<tr><td style="width:27%;padding:10px 8px 10px 0;border-bottom:1px solid #eeeeee;color:#666;font-size:13px;vertical-align:top;">${label}</td><td style="padding:10px 0;border-bottom:1px solid #eeeeee;color:#111;font-size:14px;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(value)}</td></tr>`).join('')}</table>
    <p style="font-size:11px;letter-spacing:1.5px;font-weight:700;color:#b92016;">WHAT YOU WOULD LIKE TO EXPLORE</p>
    <p style="white-space:pre-wrap;overflow-wrap:anywhere;">${escapeHtml(input.message).replace(/\r?\n/g, '<br>')}</p>
    <p>We look forward to exploring how your organization can be part of <strong>Beyond Why</strong>.</p>
    <p>With appreciation,<br><strong>TEDxAmman Partnerships Team</strong></p>`, cta: { label: 'Explore partnership opportunities', url: 'https://tedxamman.org/sponsors' } });
}
