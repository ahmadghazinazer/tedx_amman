const superAdmin = ['Super Admin'];
const ticketing = [...superAdmin, 'Ticketing Manager'];
const ticketReaders = [...ticketing, 'Read-only Viewer'];
const communications = [...superAdmin, 'Communications Lead'];
const content = [...superAdmin, 'Content Manager'];
const overview = [...ticketReaders, 'Content Manager', 'Communications Lead'];

// Keep navigation, quick actions, search and server authorization in agreement.
export const ADMIN_ROUTE_ROLES: Record<string, readonly string[]> = {
  '/admin': overview,
  '/admin/operations': overview,
  '/admin/tasks': overview,
  '/admin/registrations': ticketReaders,
  '/admin/unpaid': ticketReaders,
  '/admin/promo-codes': ticketing,
  '/admin/issue-ticket': ticketing,
  '/admin/broadcast': communications,
  '/admin/sponsor-outreach': communications,
  '/admin/sponsor-pipeline': communications,
  '/admin/sponsor-call-requests': communications,
  '/admin/invoices': [...superAdmin, 'Read-only Viewer'],
  '/admin/email-logs': superAdmin,
  '/admin/inventory': superAdmin,
  '/admin/scanner': [...superAdmin, 'Check-in Scanner'],
  '/admin/site-settings': content,
  '/admin/page-controls': content,
  '/admin/schedule-builder': content,
  '/admin/curation': [...superAdmin, 'Curation Team'],
  '/admin/speakers': [...content, 'Curation Team'],
  '/admin/team-registry': content,
  '/admin/invitations': ticketing,
  '/admin/interview-slots': ticketing,
  '/admin/team-onboarding': ticketing,
  '/admin/team-communications': communications,
  '/admin/whatsapp': superAdmin,
  '/admin/sponsorship': [...superAdmin,'Sponsorship Team'],
  '/admin/partner-presentation': superAdmin,
  '/admin/organizer-registrations': superAdmin,
  '/admin/newsletter': communications,
  '/admin/contact-messages': communications,
  '/admin/webhooks': superAdmin,
  '/admin/admin-users': superAdmin,
  '/admin/smtp-settings': superAdmin,
  '/admin/audit-logs': superAdmin,
};

export function canAccessAdminRoute(role: string | undefined, path: string, pages?: readonly string[] | null): boolean {
  const route=path.replace(/\/$/, '') || '/';
  return Boolean(role && ADMIN_ROUTE_ROLES[route]?.includes(role) && (role==='Super Admin' || pages == null || pages.includes(route)));
}

export function canAccessAdminApi(role: string, method: string, action: string, pages?: readonly string[] | null): boolean {
  const readRoles: Record<string, readonly string[]> = {
    stats: overview, 'global-search': overview,
    registrations: ticketReaders, 'unpaid-registrations': ticketReaders, 'ticket-detail': ticketReaders,
    'promo-codes': ticketing, 'promo-usage': ticketing,
    'ticket-inventory': superAdmin, 'audit-logs': superAdmin,
    'email-logs': superAdmin, 'newsletter-subscribers': communications,
    'contact-messages': communications,
    invoices: [...superAdmin, 'Read-only Viewer'],
    'invoice-pdf': [...superAdmin, 'Read-only Viewer'],
  };
  const writeRoles: Record<string, readonly string[]> = {
    'payment-status': ticketing, 'unpaid-payment-status': ticketing, 'promo-codes': ticketing,
    'log-export': ticketReaders, 'ticket-inventory': superAdmin,
    registrations: superAdmin, 'organizer-registrations': superAdmin,
    'interview-slots': superAdmin, 'contact-messages': superAdmin,
    'audit-logs': superAdmin, invoices: superAdmin, 'invoice-send': superAdmin,
  };
  if (!(method === 'GET' ? readRoles : writeRoles)[action]?.includes(role)) return false;
  if (role==='Super Admin' || pages == null) return true;
  return (ADMIN_API_PAGES[action] || []).some(page=>canAccessAdminRoute(role,page,pages));
}

export const ADMIN_API_PAGES: Record<string, readonly string[]> = {
  stats:['/admin'], 'global-search':Object.keys(ADMIN_ROUTE_ROLES),
  registrations:['/admin/registrations','/admin/unpaid'], 'unpaid-registrations':['/admin/unpaid'], 'ticket-detail':['/admin/registrations'],
  'payment-status':['/admin/registrations','/admin/unpaid'], 'unpaid-payment-status':['/admin/unpaid'], 'log-export':['/admin/registrations','/admin/unpaid'],
  'promo-codes':['/admin/promo-codes'], 'promo-usage':['/admin/promo-codes'],
  'ticket-inventory':['/admin/inventory'], 'audit-logs':['/admin/audit-logs'], 'email-logs':['/admin/email-logs'],
  'newsletter-subscribers':['/admin/newsletter'], 'contact-messages':['/admin/contact-messages'],
  invoices:['/admin/invoices'], 'invoice-pdf':['/admin/invoices'], 'invoice-send':['/admin/invoices'],
  'organizer-registrations':['/admin/organizer-registrations'], 'interview-slots':['/admin/interview-slots'],
};
export const ADMIN_PAGE_LABELS: Record<string,string> = {
  '/admin/curation':'Curation workspace',
  '/admin/whatsapp':'WhatsApp workspace',
  '/admin/sponsorship':'Partnerships workspace',
  '/admin/partner-presentation':'2025 Post Event Statistics & Data',
  '/admin/operations':'Operations centre','/admin/tasks':'Tasks & deadlines',
  '/admin':'Overview','/admin/registrations':'Registrations','/admin/unpaid':'Unpaid & abandoned',
  '/admin/promo-codes':'Promo codes','/admin/issue-ticket':'Issue ticket','/admin/broadcast':'Audience broadcasts',
  '/admin/sponsor-outreach':'Partnership outreach','/admin/sponsor-pipeline':'Partner pipeline','/admin/sponsor-call-requests':'Partner enquiries','/admin/invoices':'Invoices',
  '/admin/email-logs':'Email logs','/admin/inventory':'Inventory','/admin/scanner':'Check-in scanner',
  '/admin/site-settings':'Conference settings','/admin/page-controls':'Website pages','/admin/schedule-builder':'Schedule builder',
  '/admin/speakers':'Speakers','/admin/team-registry':'Public team registry','/admin/invitations':'Invitations',
  '/admin/interview-slots':'Interviews','/admin/team-onboarding':'Team onboarding','/admin/team-communications':'Team communications',
  '/admin/organizer-registrations':'Private organizer files','/admin/newsletter':'Newsletter','/admin/contact-messages':'Contact messages',
  '/admin/webhooks':'Webhooks','/admin/admin-users':'Admin accounts','/admin/smtp-settings':'Email configuration','/admin/audit-logs':'Audit history',
};
export function rolePages(role: string) { return Object.keys(ADMIN_ROUTE_ROLES).filter(path=>ADMIN_ROUTE_ROLES[path].includes(role)); }
export function adminLandingPage(role: string | undefined,pages?:readonly string[] | null) { return Object.keys(ADMIN_ROUTE_ROLES).find(p=>canAccessAdminRoute(role,p,pages)); }
