import { EVENT_2027 } from '../../src/content/event2027';
import { escapeHtml } from './public-request';

/** Shared compact announcement. Detailed venue/programme information stays on the website. */
export function eventDetailsEmail(_full = true): string {
  const e = EVENT_2027;
  return `<table role="presentation" data-tedx-event-details="true" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#101010;color:#bcbcbc;font-family:Arial,Helvetica,sans-serif;border-top:1px solid #303030;">
  <tr><td style="padding:32px 28px 24px;">
    <p style="margin:0 0 12px;color:#ff4b40;font-size:11px;line-height:16px;font-weight:700;letter-spacing:2px;">${escapeHtml(e.name)} / THE NEXT CHAPTER</p>
    <h2 style="margin:0 0 16px;color:#ffffff;font-size:32px;line-height:38px;letter-spacing:-1px;">${escapeHtml(e.theme)}<span style="color:#e62b1e;">.</span></h2>
    <p style="margin:0 0 10px;color:#eeeeee;font-size:15px;line-height:24px;">${escapeHtml(e.introduction)}</p>
    <p style="margin:0;color:#bcbcbc;font-size:14px;line-height:23px;">${escapeHtml(e.description)}</p>
  </td></tr>
  <tr><td style="padding:0 28px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #303030;border-bottom:1px solid #303030;font-size:14px;line-height:22px;">
    <tr><td style="padding:16px 0 4px;color:#ffffff;"><strong>Planned date</strong> &nbsp; ${escapeHtml(e.plannedDate)}</td></tr>
    <tr><td style="padding:0 0 4px;"><strong style="color:#ffffff;">Location</strong> &nbsp; ${escapeHtml(e.location)}</td></tr>
    <tr><td style="padding:0 0 16px;"><strong style="color:#ffffff;">Expected attendance</strong> &nbsp; ${escapeHtml(e.expectedAttendance)}</td></tr>
  </table></td></tr>
  <tr><td style="padding:26px 28px 0;"><h3 style="margin:0;color:#ffffff;font-size:18px;line-height:24px;">Three pillars. One shared curiosity.</h3></td></tr>
  ${e.pillars.map((p, i) => `<tr><td style="padding:18px 28px 0;"><p style="margin:0 0 5px;color:#ffffff;font-size:14px;line-height:22px;font-weight:700;"><span style="color:#ff4b40;">0${i + 1} /</span> ${escapeHtml(p.title)}</p><p style="margin:0;color:#bcbcbc;font-size:14px;line-height:23px;">${escapeHtml(p.description)}</p></td></tr>`).join('')}
  <tr><td style="padding:24px 28px 28px;"><a href="https://tedxamman.org/theme" style="color:#ff4b40;font-size:14px;line-height:22px;font-weight:700;text-decoration:underline;">Explore Beyond Why and the three pillars &rarr;</a></td></tr>
  </table>`;
}
