import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { load } from 'cheerio';
import type { Plugin } from 'vite';

const pages: Record<string, [string, string]> = {
  tickets: ['Tickets & seating', 'Explore seating at the Roman Theatre and check ticket availability for TEDxAmman 2027.'],
  sponsors: ['2027 partnerships', 'Meet the TEDxAmman partners and explore ways to support the conference in Amman.'],
  schedule: ['Conference programme', 'Find the latest programme and session announcements for TEDxAmman 2027.'],
  media: ['Photos & video', 'Explore TEDxAmman in photographs and film, on stage and behind the scenes in Amman.'],
  speakers: ['Speakers & ideas', 'Explore the speaker programme and follow official speaker announcements.'],
  location: ['Venue & directions', 'Plan your visit to the TEDxAmman venues in downtown Amman.'],
  theme: ['Beyond Why', 'Explore the theme and three pillars of TEDxAmman 2027.'],
  about: ['About & connect', 'Learn about TEDxAmman, find answers and contact the organizing team.'],
  ourteam: ['Organizing team', 'Meet the organizers and department leads behind TEDxAmman.'],
  legacy: ['TEDxAmman 2025', 'Revisit the 2025 gathering at the Roman Theatre through its talks, photographs and stories.'],
  nominate: ['Nominate a speaker', 'Learn how to suggest a speaker and an idea for TEDxAmman.'],
  publishtalk: ['Submit a talk', 'Share a talk for review by the TEDxAmman team.'],
  gathering: ['Regional workshop', 'Find details and registration information for the TEDx regional workshop in Jordan.'],
  'join-team': ['Join our team', 'Check the current status of organizing team applications.'],
  'ai-agent': ['Ask Nashmi', 'Ask the TEDxAmman assistant about the event.'],
  legal: ['Policies & terms', 'Read the TEDxAmman event and website policies.'],
  deadsea: ['TEDx Dead Sea', 'Explore the TEDx Dead Sea event page.'],
  happynewyear: ['New Year greeting', 'A New Year message from the TEDxAmman team.'],
  'coming-soon': ['Conference updates', 'Follow TEDxAmman conference announcements.'],
  admin: ['Admin sign-in', 'Sign in to your TEDxAmman workspace.'],
  invite: ['Ticket invitation', 'Open your private TEDxAmman ticket invitation.'],
  'role-studio': ['Private invitation', 'Open your personal TEDxAmman invitation.'],
  'org-invite': ['Organizer invitation', 'Complete your TEDxAmman organizer invitation.'],
  interview: ['Interview invitation', 'Open your interview invitation to choose a time.'],
  '404': ['Page unavailable', 'Find your way back to TEDxAmman.'],
};
const aliases: Record<string, string> = { 'our-team': 'ourteam', team: 'ourteam', faq: 'about', contact: 'about', 'past-talks': 'legacy', chat: 'ai-agent', ai: 'ai-agent' };
const privatePages = new Set(['admin', 'invite', 'org-invite', 'interview', 'role-studio', '404']);

export function pagePreviews(): Plugin {
  return { name: 'tedx-page-previews', apply: 'build',
    async writeBundle(output) {
      const dir = resolve(output.dir || 'dist');
      const template = await readFile(resolve(dir, 'index.html'), 'utf8');
      await Promise.all([...Object.keys(pages), ...Object.keys(aliases)].map(async path => {
        const canonical = aliases[path] || path;
        const [heading, description] = pages[canonical];
        const title = heading + ' | TEDxAmman';
        const url = 'https://tedxamman.org/' + canonical;
        const $ = load(template);
        $('title').text(title);
        $('meta[name="title"],meta[property="og:title"],meta[name="twitter:title"]').attr('content', title);
        $('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]').attr('content', description);
        $('meta[property="og:url"],meta[name="twitter:url"]').attr('content', url);
        $('link[rel="canonical"],link[hreflang="en"]').attr('href', url);
        if (privatePages.has(canonical)) $('meta[name="robots"]').attr('content','noindex, nofollow');
        if (canonical === '404') $('link[rel="canonical"],link[hreflang],meta[property="og:url"],meta[name="twitter:url"]').remove();
        await writeFile(resolve(dir, path + '.html'), $.html());
      }));
    },
  };
}
