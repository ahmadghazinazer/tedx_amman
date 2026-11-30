import { jodFils } from '../../src/utils/jod';

function readFils(value: unknown) {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') throw new Error('Enter a JOD amount.');
  const amount = Number(value);
  const fils = jodFils(amount);
  if (!Number.isFinite(amount) || amount < 0 || fils > 99999999999 || Math.abs(fils / 1000 - amount) > Number.EPSILON * Math.max(1, amount) * 2) {
    throw new Error('Invoice amounts must be nonnegative JOD values with up to three decimal places.');
  }
  return fils;
}

export function invoicePricing(input: {amount?: unknown; subtotal?: unknown; discount_amount?: unknown; tax_amount?: unknown; line_items?: unknown}) {
  const amount = readFils(input.amount);
  const discount = readFils(input.discount_amount ?? 0);
  const tax = readFils(input.tax_amount ?? 0);
  const items = input.line_items ?? [];
  if (!Array.isArray(items)) throw new Error('Enter valid invoice line items.');
  let linesSubtotal = 0;
  const line_items = items.map(item => {
    const quantity = Number(item?.qty);
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error('Invoice quantities must be positive whole numbers.');
    const unit = readFils(item.unitPrice);
    const total = quantity * unit;
    if (!Number.isSafeInteger(total) || (item.total != null && readFils(item.total) !== total)) throw new Error('Check the invoice line total.');
    linesSubtotal += total;
    return {...item, qty:quantity, unitPrice:unit / 1000, total:total / 1000};
  });
  const subtotal = input.subtotal != null ? readFils(input.subtotal) : (items.length ? linesSubtotal : amount + discount - tax);
  if (amount <= 0 || subtotal < 0 || subtotal > 99999999999 || (items.length > 0 && linesSubtotal !== subtotal) || subtotal - discount + tax !== amount) {
    throw new Error('Invoice lines, discount, tax and total must agree.');
  }
  return {amount:amount / 1000, subtotal:subtotal / 1000, discount_amount:discount / 1000, tax_amount:tax / 1000, line_items};
}
