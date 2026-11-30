export type TeamLink = { icon: string; href: string };
export type TeamLevel = 'founder' | 'lead' | 'sublead' | 'member';
export type TeamMember = {
  id: string; name: string; role: string; tier?: number; image?: string; image_url?: string;
  bio?: string | string[]; badges?: string[]; links?: TeamLink[];
  level?: TeamLevel; department?: string; reports_to_id?: string | null;
};

const nameAliases: Record<string, string> = {
  yaraalsiddig: 'yarasiddig', ghazlalhelou: 'ghazalalhelu', qasemalramahi: 'qasemramahi',
  aliceahmadyousefallawi: 'aliceallawi', raneemomarabdulraheemyousef: 'raneemyousef',
  razanfawwazhussainalafeef: 'razanalafeef', samaamjadshadid: 'samashadid',
  tasneemnaseerotoum: 'tasneemotoum', ahmadalkayed: 'ahmadalkayid'
};
export const teamNameKey = (name: string) => {
  const key = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return nameAliases[key] || key;
};
export const teamDisplayName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** Contact visibility is tied to these two people, never to a hierarchy tier. */
export function publicTeamLinks(member: { name: string; links?: unknown }): TeamLink[] {
  const fullContacts = ['ahmadalnazer', 'tareqsarayji'].includes(teamNameKey(member.name));
  if (!Array.isArray(member.links)) return [];
  return member.links.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== 'object') return [];
    const { icon, href } = entry as Record<string, unknown>;
    if (typeof icon !== 'string' || typeof href !== 'string') return [];
    if (icon !== 'ted' && (!fullContacts || !['linkedin', 'mail', 'globe', 'github'].includes(icon))) return [];
    const value = icon === 'mail' && !href.startsWith('mailto:') ? `mailto:${href}` : href;
    try {
      const url = new URL(value);
      if (url.username || url.password || /[\r\n]/.test(value)) return [];
      if (icon === 'ted') {
        if (url.protocol !== 'https:' || !['ted.com', 'www.ted.com'].includes(url.hostname) || url.port || !/^\/profiles\/\d+(?:\/about)?\/?$/.test(url.pathname)) return [];
        return [{ icon, href: url.origin + url.pathname }];
      }
      if (icon === 'mail' ? url.protocol !== 'mailto:' : url.protocol !== 'https:') return [];
      return [{ icon, href: value }];
    } catch { return []; }
  });
}

/** Enrich a successful public registry response without restoring absent people. */
export function readPublicTeam(value: unknown, defaults: TeamMember[]): TeamMember[] {
  if (!Array.isArray(value)) throw new Error('Invalid public team response');
  const members = new Map<string, TeamMember>();
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const member = entry as Record<string, unknown>;
    if (typeof member.name !== 'string' || !member.name.trim()) continue;
    if (typeof member.status === 'string' && member.status !== 'active') continue;
    const name = teamDisplayName(member.name);
    const id = typeof member.id === 'string' && member.id ? member.id : teamNameKey(name);
    const profile = defaults.find(p => p.id === id) || defaults.find(p => teamNameKey(p.name) === teamNameKey(name));
    const tier = typeof member.tier === 'number' && Number.isInteger(member.tier) ? member.tier : profile?.tier ?? 4;
    const role = typeof member.role === 'string' && member.role.trim() ? member.role : profile?.role || 'Organizing Team Member';
    // The registry's tier-3 range covers members and sub-leads. Use its public
    // title/role to distinguish them, rather than promoting every member.
    const isSublead = /\bsub[ -]?lead\b/i.test(String(member.tier_title || role));
    const level: TeamLevel = tier === 0 ? 'founder' : tier === 1 || tier === 2 ? 'lead' : tier === 3 && isSublead ? 'sublead' : 'member';
    const links = Array.isArray(member.links) ? member.links.flatMap((entry: unknown) => {
      if (!entry || typeof entry !== 'object') return [];
      const link = entry as Record<string, unknown>;
      return typeof link.icon === 'string' && typeof link.href === 'string' ? [{ icon: link.icon, href: link.href }] : [];
    }) : profile?.links;
    const bio = typeof member.bio === 'string' && member.bio.trim() ? member.bio : Array.isArray(member.bio) ? member.bio.filter((p): p is string => typeof p === 'string') : profile?.bio;
    const record: TeamMember = {
      ...profile, id, name, tier, level, links: publicTeamLinks({ name, links }), bio,
      role,
      image_url: typeof member.image_url === 'string' ? member.image_url : undefined,
      department: typeof member.department === 'string' && member.department ? member.department : links?.find(l => l.icon === 'department')?.href || profile?.department,
      reports_to_id: typeof member.reports_to_id === 'string' ? member.reports_to_id : null
    };
    // Registry UUIDs own identity; normalize names only to catch legacy duplicate rows.
    if ([...members.values()].some(p => p.id === id || teamNameKey(p.name) === teamNameKey(name))) continue;
    members.set(id, record);
  }
  return [...members.values()];
}
