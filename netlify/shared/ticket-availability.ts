import type { SupabaseClient } from '@supabase/supabase-js';
import { CheckoutValidationError } from './ticket-checkout';

export interface TicketAvailability { salesOpen: boolean; inventory: Array<{ name: string; status: string; remaining: number | null; available: boolean }> }

export async function loadTicketAvailability(db: SupabaseClient): Promise<TicketAvailability> {
  const { data, error } = await db.rpc('public_ticket_availability');
  if (error || !data || typeof data.salesOpen !== 'boolean' || !Array.isArray(data.inventory)) throw new CheckoutValidationError('Ticket availability cannot be verified. Please try again later.', 503);
  const inventory = data.inventory as TicketAvailability['inventory'];
  if (!inventory.every(tier => tier && typeof tier.name === 'string' && typeof tier.status === 'string'
    && typeof tier.available === 'boolean' && (tier.remaining === null || (Number.isSafeInteger(tier.remaining) && tier.remaining >= 0)))) {
    throw new CheckoutValidationError('Ticket availability cannot be verified. Please try again later.', 503);
  }
  if (!data.salesOpen) return { salesOpen: false, inventory };
  const page = await db.from('page_controls').select('state').eq('path', '/tickets').maybeSingle();
  if (page.error) throw new CheckoutValidationError('Ticket availability cannot be verified. Please try again later.', 503);
  return { salesOpen: page.data === null || page.data?.state === 'live', inventory };
}

export async function assertTicketAvailability(db: SupabaseClient, type: unknown, quantity: number) {
  const availability = await loadTicketAvailability(db);
  if (!availability.salesOpen) throw new CheckoutValidationError('Ticket sales are currently closed.', 409);
  const tier = availability.inventory.find(item => item.name === type);
  if (!tier?.available || tier.status !== 'active') throw new CheckoutValidationError('This ticket class is currently unavailable.', 409);
  if (tier.remaining !== null && tier.remaining < quantity) throw new CheckoutValidationError('Not enough tickets remain in this class.', 409);
}
