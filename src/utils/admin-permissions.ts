const superAdmin = ['Super Admin'];
const ticketing = [...superAdmin, 'Ticketing Manager'];
const ticketReaders = [...ticketing, 'Read-only Viewer'];
const communications = [...superAdmin, 'Communications Lead'];
const content = [...superAdmin, 'Content Manager'];
const overview = [...ticketReaders, 'Content Manager', 'Communications Lead'];

// Keep navigation, quick actions, search and server authorization in agreement.
export const ADMIN_ROUTE_ROLES: Record<string, readonly string[]> = {
  '/admin': overview,
  '/admin/registrations': ticketReaders,
  '/admin/unpaid': ticketReaders,
  '/admin/promo-codes': ticketing,
  '/admin/issue-ticket': ticketing,
  '/admin/broadcast': communications,
  '/admin/sponsor-outreach': communications,
  '/admin/sponsor-pipeline': communications,
  '/admin/invoices': [...superAdmin, 'Read-only Viewer'],
  '/admin/email-logs': superAdmin,
  '/admin/inventory': superAdmin,
  '/admin/scanner': [...superAdmin, 'Check-in Scanner'],
  '/admin/site-settings': content,
  '/admin/page-controls': content,
  '/admin/schedule-builder': content,
  '/admin/speakers': content,
  '/admin/team-registry': content,
  '/admin/invitations': ticketing,
  '/admin/interview-slots': ticketing,
  '/admin/organizer-registrations': superAdmin,
  '/admin/newsletter': communications,
  '/admin/contact-messages': communications,
  '/admin/webhooks': superAdmin,
  '/admin/admin-users': superAdmin,
  '/admin/smtp-settings': superAdmin,
  '/admin/audit-logs': superAdmin,
};

export function canAccessAdminRoute(role: string | undefined, path: string): boolean {
  return Boolean(role && ADMIN_ROUTE_ROLES[path.replace(/\/$/, '') || '/']?.includes(role));
}

export function canAccessAdminApi(role: string, method: string, action: string): boolean {
  const readRoles: Record<string, readonly string[]> = {
    stats: overview, 'global-search': overview,
    registrations: ticketReaders, 'ticket-detail': ticketReaders,
    'promo-codes': ticketing, 'promo-usage': ticketing,
    'ticket-inventory': superAdmin, 'audit-logs': superAdmin,
    'email-logs': superAdmin, 'newsletter-subscribers': communications,
    'contact-messages': communications,
    invoices: [...superAdmin, 'Read-only Viewer'],
    'invoice-pdf': [...superAdmin, 'Read-only Viewer'],
  };
  const writeRoles: Record<string, readonly string[]> = {
    'payment-status': ticketing, 'promo-codes': ticketing,
    'log-export': ticketReaders, 'ticket-inventory': superAdmin,
    registrations: superAdmin, 'organizer-registrations': superAdmin,
    'interview-slots': superAdmin, 'contact-messages': superAdmin,
    'audit-logs': superAdmin, invoices: superAdmin, 'invoice-send': superAdmin,
  };
  return Boolean((method === 'GET' ? readRoles : writeRoles)[action]?.includes(role));
}
