import type { SiteSettings } from '../context/SiteSettingsContext';

export function ticketBookingLink(status: SiteSettings['statusTicketSales']) {
  switch (status) {
    case 'OPEN': return { href: '/tickets#ticket-packages', label: 'Choose tickets' };
    case 'SOLD_OUT': return { href: '/tickets#ticket-packages', label: 'View ticket status' };
    case 'WAITLIST': return { href: '/about#waitlist', label: 'Join the waitlist' };
    default: return { href: '/about#waitlist', label: 'Get ticket updates' };
  }
}
