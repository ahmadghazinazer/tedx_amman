import { AdminInputError } from './admin-input';
import { TICKET_PRICES_JOD } from './ticket-checkout';

export function validatePromo(value: Record<string, unknown>): Record<string, unknown> & { code: string; allowed_ticket_types: string[] | null } {
  const code = String(value.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,50}$/.test(code)) throw new AdminInputError('Use 2–50 letters, numbers, dashes or underscores for the code.');
  if (!['percentage', 'fixed'].includes(String(value.discount_type))) throw new AdminInputError('Invalid discount type.');
  if (typeof value.discount_value !== 'number' || !Number.isFinite(value.discount_value) || value.discount_value < 0 || (value.discount_type === 'percentage' && value.discount_value > 100)) throw new AdminInputError('Discount must be nonnegative; percentage discounts cannot exceed 100%.');
  for (const key of ['quantity_limit', 'max_uses_per_email']) {
    if (value[key] != null && (!Number.isSafeInteger(value[key]) || Number(value[key]) < 1)) throw new AdminInputError('Usage limits must be positive whole numbers.');
  }
  for (const key of ['start_at', 'end_at']) {
    if (value[key] && (typeof value[key] !== 'string' || !Number.isFinite(Date.parse(String(value[key]))))) throw new AdminInputError('Invalid validity date.');
  }
  if (value.start_at && value.end_at && Date.parse(String(value.start_at)) >= Date.parse(String(value.end_at))) throw new AdminInputError('End date must be after the start date.');
  let types = value.allowed_ticket_types;
  if (typeof types === 'string') { try { types = JSON.parse(types); } catch { throw new AdminInputError('Invalid ticket types.'); } }
  if (types != null && (!Array.isArray(types) || types.some(type => typeof type !== 'string' || !Object.hasOwn(TICKET_PRICES_JOD, type)))) throw new AdminInputError('Select valid ticket types.');
  return { ...value, code, allowed_ticket_types: Array.isArray(types) && types.length ? types : null };
}
