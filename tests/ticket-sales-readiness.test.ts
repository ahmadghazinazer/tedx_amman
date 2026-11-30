import test from 'node:test';
import assert from 'node:assert/strict';
import { readStorefrontInventory, readStorefrontSettings, storefrontSummary } from '../src/utils/ticket-sales-readiness';
import { TICKET_PRICES_JOD } from '../netlify/shared/ticket-checkout';

const setting = (sales = 'OPEN', pageControls: unknown[] = [], comingSoonMode = false) => ({
  settings: { statusTicketSales: sales, comingSoonMode }, source: 'database', pageControls,
});
const ticket = (name = 'Class C Maxima', remaining: number | null = 2) => ({ name, status: 'active', available: true, remaining });

test('readiness distinguishes database-confirmed public behavior, defaults, and unavailable data', () => {
  assert.equal(readStorefrontSettings({ ...setting(), source: 'defaults' }), null);
  assert.equal(readStorefrontSettings({ ...setting(), pageControls: null }), null);
  assert.equal(readStorefrontSettings(setting('OPEN', [null])), null);
  assert.equal(readStorefrontSettings(setting('OPEN', [{ path: '/tickets', state: 'other' }])), null);
  assert.equal(readStorefrontSettings(setting('unknown')), null);
  assert.equal(readStorefrontSettings(setting())?.pageVisible, true);
  for (const state of ['hidden', 'paused', 'stopped']) {
    assert.equal(readStorefrontSettings(setting('OPEN', [{ path: '/tickets', state }]))?.pageVisible, false);
  }
  assert.equal(readStorefrontSettings(setting('OPEN', [], true))?.pageVisible, false);
  assert.equal(readStorefrontSettings(setting('WAITLIST'))?.saleLabel, 'Waitlist');
  assert.equal(storefrontSummary(null, readStorefrontInventory({ salesOpen: false, inventory: [] })), 'Checks incomplete');
});

test('readiness counts bookable catalog classes and distinguishes exhausted and uncapped inventory', () => {
  const inventory = readStorefrontInventory({ salesOpen: true, cardPaymentsAvailable: false, inventory: [
    ticket(), ticket('Class B Media', null), ticket('Orchestra Class (VIP)', 0),
    { ...ticket('Class A Prima'), available: false },
    { ...ticket('Networking Class + Luxury Dinner'), status: 'closed' },
    ticket('Unsupported class'),
  ] });
  assert.ok(inventory);
  assert.equal(inventory.eligibleClasses, 2);
  assert.equal(inventory.uncappedClasses, 1);
  assert.equal(inventory.cardPaymentsAvailable, false);
  assert.equal(inventory.rows.find(row => row.remaining === 0)?.availability, 'Sold out');
  assert.equal(inventory.rows.find(row => row.name === 'Unsupported class')?.price, null);
  for (const row of inventory.rows.filter(row => row.price !== null)) assert.equal(row.price, TICKET_PRICES_JOD[row.name]);
  assert.equal(storefrontSummary(readStorefrontSettings(setting()), inventory), 'Open for orders');
  assert.equal(storefrontSummary(readStorefrontSettings(setting('WAITLIST')), inventory), 'Sales settings disagree');
  assert.equal(storefrontSummary(readStorefrontSettings(setting('OPEN', [{ path: '/tickets', state: 'hidden' }])), inventory), 'Ticket page unavailable');
  assert.equal(storefrontSummary(readStorefrontSettings(setting()), readStorefrontInventory({ salesOpen: true, inventory: [] })), 'No bookable classes');
  const closed = readStorefrontInventory({ salesOpen: false, cardPaymentsAvailable: true, inventory: [] });
  assert.equal(closed?.cardPaymentsAvailable, true);
  assert.equal(storefrontSummary(readStorefrontSettings(setting('COMING_SOON')), closed), 'Coming soon');
});

test('missing payment readiness is unknown and invalid inventory never becomes a valid zero', () => {
  assert.equal(readStorefrontInventory({ salesOpen: false, inventory: [] })?.cardPaymentsAvailable, null);
  assert.equal(readStorefrontInventory({ salesOpen: false, cardPaymentsAvailable: 'true', inventory: [] })?.cardPaymentsAvailable, null);
  assert.equal(readStorefrontInventory(null), null);
  for (const invalid of [null, { ...ticket(), remaining: -1 }, { ...ticket(), remaining: 1.5 }, { ...ticket(), available: 'yes' }]) {
    assert.equal(readStorefrontInventory({ salesOpen: true, inventory: [invalid] }), null);
  }
  assert.equal(readStorefrontInventory({ salesOpen: true, inventory: [ticket(), ticket()] }), null);
});
