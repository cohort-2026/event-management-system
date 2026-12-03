const assert = require('node:assert/strict');
const test = require('node:test');
const { registrationsByWeek } = require('../backend/dist/utils/registrationWeeks.js');

test('groups confirmed attendee quantities into South African calendar weeks, including gaps', () => {
  const rows = registrationsByWeek([
    { createdAt: new Date('2026-11-15T21:59:00Z'), quantity: 2 },
    { createdAt: new Date('2026-11-15T22:00:00Z'), quantity: 3 },
    { createdAt: new Date('2026-11-30T10:00:00Z'), quantity: 4 },
    { createdAt: new Date('2026-11-16T08:00:00Z'), quantity: 1 },
  ]);
  assert.deepEqual(rows, [
    { week: 1, startDate: '2026-11-09', count: 2 },
    { week: 2, startDate: '2026-11-16', count: 4 },
    { week: 3, startDate: '2026-11-23', count: 0 },
    { week: 4, startDate: '2026-11-30', count: 4 },
  ]);
});

test('returns no weeks when there are no confirmed bookings', () => {
  assert.deepEqual(registrationsByWeek([]), []);
});
