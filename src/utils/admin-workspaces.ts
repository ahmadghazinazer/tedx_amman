import { ADMIN_PAGE_LABELS, canAccessAdminRoute } from './admin-permissions';

export const ADMIN_WORKSPACE_GROUPS = [
  { id: 'daily', label: 'Daily work', paths: ['operations', 'tasks'] },
  { id: 'archive2025', label: 'TEDxAmman 2025', paths: ['partner-presentation'] },
  { id: 'team', label: 'Team & recruitment', paths: ['team-onboarding', 'interview-slots', 'organizer-registrations', 'invitations', 'team-registry'] },
  { id: 'partners', label: 'Partnerships', paths: ['sponsorship', 'sponsor-pipeline', 'sponsor-call-requests', 'sponsor-outreach'] },
  { id: 'curation', label: 'Curation & speakers', paths: ['curation', 'speakers'] },
  { id: 'communications', label: 'Communications', paths: ['whatsapp', 'team-communications', 'broadcast', 'newsletter', 'contact-messages', 'email-logs'] },
  { id: 'ticketing', label: 'Attendees & ticketing', paths: ['registrations', 'unpaid', 'issue-ticket', 'promo-codes', 'inventory', 'scanner', 'invoices'] },
  { id: 'website', label: 'Website & programme', paths: ['site-settings', 'page-controls', 'schedule-builder'] },
  { id: 'administration', label: 'Administration', paths: ['admin-users', 'smtp-settings', 'audit-logs', 'webhooks'] },
] as const;

const descriptions: Record<string, string> = {
  curation: 'Speaker pipeline, curation tasks, meetings and follow-ups.',
  operations: 'Service status, readiness and automation.', tasks: 'Owners, deadlines and next steps.',
  sponsorship: 'Partners, outreach, meetings and follow-ups.', whatsapp: 'Conversations and reviewed messages.',
  'partner-presentation': '2025 attendance, audience profile, digital reach and the partner meeting presentation.',
  'team-onboarding': 'Accepted members and onboarding progress.', 'organizer-registrations': 'CVs, NDAs and document reviews.',
  'team-communications': 'Team updates and missing-item reminders.', 'team-registry': 'Public team profiles and structure.',
  'interview-slots': 'Interview availability and bookings.', invitations: 'Private access and invitation status.',
  registrations: 'Attendees, orders and ticket details.', unpaid: 'Payments that still need attention.',
  'issue-ticket': 'Create a ticket with the right eligibility.', 'promo-codes': 'Discounts and redemption activity.',
  inventory: 'Ticket categories and remaining capacity.', scanner: 'Validate tickets and check attendees in.',
  invoices: 'Invoice records and payment documents.', broadcast: 'Compose, preview and review audience emails.',
  newsletter: 'Subscriber records and consent.', 'contact-messages': 'Questions from the public website.',
  'email-logs': 'Delivery history, failed jobs and reviews.', 'site-settings': 'Conference facts and website settings.',
  'page-controls': 'Manage which public pages are available.', 'schedule-builder': 'Programme sessions and timings.',
  speakers: 'Speaker profiles and programme details.', 'admin-users': 'Individual accounts and page access.',
  'smtp-settings': 'Email providers and sending profiles.', 'audit-logs': 'Recorded administrative actions.',
  webhooks: 'Integration events and delivery configuration.',
};

export function adminWorkspaces(role: string | undefined, pages?: readonly string[] | null) {
  const unified = canAccessAdminRoute(role, '/admin/sponsorship', pages);
  const curation = canAccessAdminRoute(role, '/admin/curation', pages);
  return Object.entries(ADMIN_PAGE_LABELS).filter(([path]) => path !== '/admin' && canAccessAdminRoute(role, path, pages)
    && !(unified && ['/admin/sponsor-outreach', '/admin/sponsor-pipeline', '/admin/sponsor-call-requests'].includes(path))
    && !(curation && path === '/admin/speakers'))
    .map(([path, label]) => {
      const slug = path.slice('/admin/'.length);
      const group = ADMIN_WORKSPACE_GROUPS.find(group => (group.paths as readonly string[]).includes(slug));
      return { path, label, description: descriptions[slug] || 'Open this workspace.', group: group?.id || 'daily', groupLabel: group?.label || 'Daily work' };
    });
}

export const MAX_ADMIN_SHORTCUTS = 6;
export function defaultAdminShortcuts(available: readonly { path: string }[]) {
  const preferred = ['/admin/curation', '/admin/sponsorship', '/admin/team-onboarding', '/admin/tasks', '/admin/organizer-registrations', '/admin/page-controls', '/admin/registrations', '/admin/team-communications'];
  const paths = new Set(available.map(item => item.path));
  return [...preferred.filter(path => paths.has(path)), ...available.map(item => item.path)]
    .filter((path, index, all) => all.indexOf(path) === index).slice(0, 4);
}

export function readAdminShortcuts(raw: string | null, available: readonly { path: string }[]) {
  if (raw === null) return defaultAdminShortcuts(available);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaultAdminShortcuts(available);
    const allowed = new Set(available.map(item => item.path));
    return [...new Set(parsed.filter((path): path is string => typeof path === 'string' && allowed.has(path)))].slice(0, MAX_ADMIN_SHORTCUTS);
  } catch { return defaultAdminShortcuts(available); }
}
