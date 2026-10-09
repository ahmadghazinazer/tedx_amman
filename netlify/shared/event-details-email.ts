import { EVENT_2027 } from "../../src/content/event2027";
import { escapeHtml } from "./public-request";
export function eventDetailsEmail(full = false): string {
  const e = EVENT_2027;
  return `<table role="presentation" data-tedx-event-details="true" width="100%" cellpadding="0" cellspacing="0" style="background:#111;color:#bcbcbc;font-family:Arial,sans-serif;font-size:12px;line-height:20px"><tr><td style="padding:22px 24px">
<h2 style="color:#fff;font-size:18px;margin:0 0 12px">${escapeHtml(e.name)} — ${escapeHtml(e.theme)}</h2>
<p>${escapeHtml(e.introduction)}</p><p>${escapeHtml(e.description)}</p>
${e.pillars.map((p) => `<p><b style="color:#eee">${escapeHtml(p.title)}</b><br>${escapeHtml(p.description)}</p>`).join("")}
<p><b>Planned date:</b> ${e.plannedDate}<br><b>Location:</b> ${e.location}<br><b>Expected attendance:</b> ${e.expectedAttendance}</p>
${full ? `<h3 style="color:#eee">Planned venues</h3>${e.venues.map((v) => `<p><b>${escapeHtml(v.name)}:</b> ${escapeHtml(v.description)}</p>`).join("")}<p><b>Programme</b><br>${escapeHtml(e.programme)}</p><p><b>The Afters</b><br>${escapeHtml(e.afters)}</p><p><b>Content and lasting impact</b><br>${escapeHtml(e.impact)}</p>` : "<p>Planned venues: Roman Theatre, Hashemite Square and Odeon Theatre. Date, venues, speakers, performances and proposed programme remain subject to confirmation.</p>"}
<a href="https://tedxamman.org/theme" style="color:#ff4b40">Explore Beyond Why and the three pillars →</a></td></tr></table>`;
}
