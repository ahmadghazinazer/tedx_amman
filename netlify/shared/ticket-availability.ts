import type { SupabaseClient } from '@supabase/supabase-js';
import { CheckoutValidationError } from './ticket-checkout';

export interface TicketAvailability { salesOpen: boolean; inventory: Array<{ name: string; status: string; remaining: number | null; available: boolean }> }

export async function loadTicketAvailability(db: SupabaseClient): Promise<TicketAvailability> {
  const { data, error } = await db.rpc('public_ticket_availability');
  if (error || !data || typeof data.salesOpen !== 'boolean' || !Array.isArray(data.inventory)) throw new CheckoutValidationError('Ticket availability cannot be verified. Please try again later.', 503);
  return data as TicketAvailability;
}

export async function assertTicketAvailability(db: SupabaseClient, type: unknown, quantity: number) {
  const availability = await loadTicketAvailability(db);
  if (!availability.salesOpen) throw new CheckoutValidationError('Ticket sales are currently closed.', 409);
  const tier = availability.inventory.find(item => item.name === type);
  if (!tier?.available || tier.status !== 'active') throw new CheckoutValidationError('This ticket class is currently unavailable.', 409);
  if (tier.remaining !== null && tier.remaining < quantity) throw new CheckoutValidationError('Not enough tickets remain in this class.', 409);
}
