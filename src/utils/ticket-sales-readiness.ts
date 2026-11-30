import { TICKET_TIERS } from '../config/tickets';

const saleModes = { OPEN: 'Open', COMING_SOON: 'Coming soon', WAITLIST: 'Waitlist', SOLD_OUT: 'Sold out' };
const pageStates = { live: 'Visible', hidden: 'Hidden', paused: 'Paused', stopped: 'Stopped' };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export function readStorefrontSettings(value: unknown) {
  if (!isRecord(value) || value.source !== 'database' || !isRecord(value.settings) || !Array.isArray(value.pageControls)) return null;
  const { statusTicketSales, comingSoonMode } = value.settings;
  if (typeof statusTicketSales !== 'string' || !Object.keys(saleModes).includes(statusTicketSales) || typeof comingSoonMode !== 'boolean') return null;
  if (!value.pageControls.every(control => isRecord(control) && typeof control.path === 'string')) return null;
  const control = value.pageControls.find(control => control.path === '/tickets');
  const pageState: unknown = control ? control.state : 'live';
  if (typeof pageState !== 'string' || !Object.keys(pageStates).includes(pageState)) return null;
  return {
    salesOpen: statusTicketSales === 'OPEN',
    saleLabel: saleModes[statusTicketSales as keyof typeof saleModes],
    siteComingSoon: comingSoonMode,
    pageVisible: !comingSoonMode && pageState === 'live',
    pageLabel: comingSoonMode ? 'Site in coming-soon mode' : pageStates[pageState as keyof typeof pageStates],
  };
}

export function readStorefrontInventory(value: unknown) {
  if (!isRecord(value) || typeof value.salesOpen !== 'boolean' || !Array.isArray(value.inventory)) return null;

  const rows: { name: string; price: number | null; remaining: number | null; availability: string; sellable: boolean }[] = [];
  const seen = new Set<string>();
  for (const item of value.inventory) {
    if (!isRecord(item) || typeof item.name !== 'string' || !item.name.trim() || seen.has(item.name)
      || typeof item.available !== 'boolean' || typeof item.status !== 'string'
      || !(item.remaining === null || (typeof item.remaining === 'number' && Number.isSafeInteger(item.remaining) && item.remaining >= 0))) return null;
    seen.add(item.name);
    const tier = TICKET_TIERS.find(tier => tier.name === item.name);
    const price = tier?.price ?? null;
    const sellable = Boolean(tier && !tier.isSoldOut && item.status === 'active' && item.available && item.remaining !== 0);
    let availability = 'Available';
    if (!tier) availability = 'Missing from ticket catalog';
    else if (tier.isSoldOut || item.status === 'sold_out' || item.remaining === 0) availability = 'Sold out';
    else if (!sellable) availability = 'Unavailable';
    rows.push({ name: item.name, price, remaining: item.remaining, availability, sellable });
  }
  return {
    salesOpen: value.salesOpen,
    cardPaymentsAvailable: typeof value.cardPaymentsAvailable === 'boolean' ? value.cardPaymentsAvailable : null,
    rows,
    eligibleClasses: rows.filter(row => row.sellable).length,
    uncappedClasses: rows.filter(row => row.sellable && row.remaining === null).length,
  };
}

export type StorefrontSettings = ReturnType<typeof readStorefrontSettings>;
export type StorefrontInventory = ReturnType<typeof readStorefrontInventory>;

export function storefrontSummary(settings: StorefrontSettings, inventory: StorefrontInventory) {
  if (!settings || !inventory) return 'Checks incomplete';
  if (!settings.pageVisible) return 'Ticket page unavailable';
  if (settings.salesOpen !== inventory.salesOpen) return 'Sales settings disagree';
  if (!settings.salesOpen) return settings.saleLabel;
  return inventory.eligibleClasses ? 'Open for orders' : 'No bookable classes';
}
