import type { SupabaseClient } from '@supabase/supabase-js';

export const TICKET_PRICES_JOD: Readonly<Record<string, number>> = Object.freeze({
  'Class C Maxima': 40,
  'Class B Media': 65,
  'Class A Prima': 85,
  'Orchestra Class (VIP)': 150,
  'Networking Class + Luxury Dinner': 177,
});

export const PAYMENT_METHODS = ['credit_card', 'apple_pay', 'cliq', 'etihad', 'cash_on_delivery'] as const;
export type PaymentMethod = typeof PAYMENT_METHODS[number];

export class CheckoutValidationError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'CheckoutValidationError';
    this.statusCode = statusCode;
  }
}

type CheckoutInput = {
  ticketType: unknown;
  quantity: unknown;
  paymentMethod: unknown;
  promoCodeId?: unknown;
  buyerEmail?: unknown;
};

type PromoRecord = {
  id: string;
  discount_type: string;
  discount_value: number | string;
  current_uses?: number | null;
  max_uses?: number | null;
  quantity_used?: number | null;
  quantity_limit?: number | null;
  start_at?: string | null;
  end_at?: string | null;
  allowed_ticket_types?: string[] | string | null;
  status?: string | null;
  max_uses_per_email?: number | null;
};

const roundJod = (amount: number) => Math.round((amount + Number.EPSILON) * 1000) / 1000;

// JOD is recorded in thousandths. Distribute any remaining fils once so that
// the sum of individual ticket amounts always matches the reservation total.
export function allocateTicketAmounts(totalJod: number, quantity: number): number[] {
  const totalFils = Math.round(totalJod * 1000);
  const each = Math.floor(totalFils / quantity);
  const remainder = totalFils % quantity;
  return Array.from({length: quantity}, (_, i) => (each + (i < remainder ? 1 : 0)) / 1000);
}

const parseAllowedTicketTypes = (value: PromoRecord['allowed_ticket_types']): string[] => {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
};

const calculateServiceCharge = (baseCost: number, method: PaymentMethod) => {
  if (method === 'cash_on_delivery') return 3.5;

  let fee = 0.15 + (baseCost * 0.0085);
  if (method === 'cliq') {
    if (baseCost <= 5) fee += 0.06;
    else if (baseCost <= 20) fee += 0.09;
    else if (baseCost <= 50) fee += 0.15;
    else if (baseCost <= 100) fee += 0.21;
    else if (baseCost <= 500) fee += 0.30;
    else fee += 0.43;
  }
  return roundJod(fee);
};

const loadPromo = async (
  supabase: SupabaseClient,
  promoCodeId: string,
  ticketType: string,
  buyerEmail: string,
): Promise<PromoRecord> => {
  const { data, error } = await supabase
    .from('promo_codes')
    .select('id, discount_type, discount_value, current_uses, max_uses, quantity_used, quantity_limit, start_at, end_at, allowed_ticket_types, status, max_uses_per_email')
    .eq('id', promoCodeId)
    .single();

  if (error || !data) throw new CheckoutValidationError('The selected promo code is invalid or unavailable.');
  const promo = data as PromoRecord;
  if (promo.status !== 'active') {
    throw new CheckoutValidationError('The selected promo code is no longer active.');
  }

  const now = Date.now();
  if (promo.start_at && new Date(promo.start_at).getTime() > now) {
    throw new CheckoutValidationError('The selected promo code is not active yet.');
  }
  if (promo.end_at && new Date(promo.end_at).getTime() < now) {
    throw new CheckoutValidationError('The selected promo code has expired.');
  }

  const uses = Number(promo.current_uses ?? promo.quantity_used ?? 0);
  const limit = promo.max_uses ?? promo.quantity_limit;
  if (limit !== null && limit !== undefined && uses >= Number(limit)) {
    throw new CheckoutValidationError('The selected promo code has reached its usage limit.');
  }

  const allowedTypes = parseAllowedTicketTypes(promo.allowed_ticket_types);
  if (allowedTypes.length > 0 && !allowedTypes.includes(ticketType)) {
    throw new CheckoutValidationError(`The selected promo code is not valid for ${ticketType}.`);
  }

  if (promo.max_uses_per_email && buyerEmail) {
    const { count, error: countError } = await supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('promo_code_id', promo.id)
      .ilike('buyer_email', buyerEmail);
    if (countError) throw new Error('Unable to verify the promo code usage limit.');
    if ((count ?? 0) >= promo.max_uses_per_email) {
      throw new CheckoutValidationError(`This promo code can only be used ${promo.max_uses_per_email} time(s) per email.`);
    }
  }

  return promo;
};

export const calculateCheckout = async (supabase: SupabaseClient, input: CheckoutInput) => {
  const ticketType = typeof input.ticketType === 'string' ? input.ticketType.trim() : '';
  const unitPrice = TICKET_PRICES_JOD[ticketType];
  if (!Object.hasOwn(TICKET_PRICES_JOD, ticketType)) throw new CheckoutValidationError('Invalid ticket type.');

  const quantity = Number(input.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw new CheckoutValidationError('Ticket quantity must be between 1 and 10.');
  }

  const paymentMethod = typeof input.paymentMethod === 'string' ? input.paymentMethod : '';
  if (!PAYMENT_METHODS.includes(paymentMethod as PaymentMethod)) {
    throw new CheckoutValidationError('Invalid payment method.');
  }

  const buyerEmail = typeof input.buyerEmail === 'string' ? input.buyerEmail.trim().toLowerCase() : '';
  const baseCost = roundJod(unitPrice * quantity);
  let discountAmount = 0;
  let promoCodeId: string | null = null;

  if (typeof input.promoCodeId === 'string' && input.promoCodeId.trim()) {
    promoCodeId = input.promoCodeId.trim();
    const promo = await loadPromo(supabase, promoCodeId, ticketType, buyerEmail);
    const promoValue = Number(promo.discount_value);
    if (!['percentage', 'fixed'].includes(promo.discount_type) || !Number.isFinite(promoValue) || promoValue < 0) {
      throw new CheckoutValidationError('The selected promo code has an invalid value.');
    }
    discountAmount = promo.discount_type === 'percentage'
      ? baseCost * (Math.min(promoValue, 100) / 100)
      : Math.min(promoValue, baseCost);
  }

  discountAmount = roundJod(discountAmount);
  const serviceCharge = calculateServiceCharge(baseCost, paymentMethod as PaymentMethod);
  const totalCost = roundJod(Math.max(0, baseCost - discountAmount + serviceCharge));

  return {
    ticketType,
    quantity,
    paymentMethod: paymentMethod as PaymentMethod,
    promoCodeId,
    baseCost,
    discountAmount,
    serviceCharge,
    totalCost,
    currency: 'JOD' as const,
  };
};
