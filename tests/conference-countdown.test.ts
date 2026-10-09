import assert from 'node:assert/strict';
import test from 'node:test';
import { getConferenceCountdown } from '../src/utils/conference-countdown';

test('countdown respects the configured Amman timezone and day rollover', () => {
  const date = '2027-07-10T00:00:00+03:00';
  assert.deepEqual(getConferenceCountdown(date, Date.parse('2027-07-08T20:58:59Z')), {
    days: 1, hours: 0, minutes: 1, seconds: 1, reached: false,
  });
  assert.deepEqual(getConferenceCountdown(date, Date.parse('2027-07-09T20:59:59Z')), {
    days: 0, hours: 0, minutes: 0, seconds: 1, reached: false,
  });
});

test('countdown never becomes negative and hides invalid dates', () => {
  assert.deepEqual(getConferenceCountdown('2027-07-10T00:00:00+03:00', Date.parse('2027-07-09T21:00:00Z')), {
    days: 0, hours: 0, minutes: 0, seconds: 0, reached: true,
  });
  assert.equal(getConferenceCountdown('unannounced'), null);
});
