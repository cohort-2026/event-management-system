const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

Object.assign(process.env, {
  NODE_ENV: 'test',
  PORT: '5099',
  CLIENT_URL: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  JWT_SECRET: 'test-secret',
  JWT_EXPIRES_IN: '1h',
  MAIL_HOST: 'localhost',
  MAIL_PORT: '25',
  MAIL_USER: 'test',
  MAIL_PASSWORD: 'test',
  MAIL_FROM: 'test@example.com',
  TS_NODE_PROJECT: path.resolve(__dirname, '../backend/tsconfig.json'),
});
require('../backend/node_modules/ts-node/register/transpile-only');

const { prisma, disconnectPrisma } = require('../backend/src/lib/prisma');
const { claimWaitlistOffer } = require('../backend/src/services/waitlistService');

test.after(() => disconnectPrisma());

for (const price of ['0', '100']) {
  test(`claiming a ${price === '0' ? 'free' : 'paid'} offer creates a booking with ticket access`, async t => {
    const entry = {
      id: 'offer', attendeeId: 'attendee', eventId: 'event', ticketTypeId: 'type',
      status: 'OFFERED', expiresAt: new Date(Date.now() + 60000), booking: null,
      event: { id: 'event', title: 'Event', status: 'PUBLISHED', startTime: new Date(Date.now() + 60000) },
      ticketType: { id: 'type', name: 'General', price },
    };
    let bookingData;
    let issuedTickets = 0;
    let claimed = false;
    const transaction = {
      $queryRaw: async () => [],
      waitlistEntry: {
        findUnique: async () => entry,
        update: async () => { claimed = true; },
      },
      booking: { create: async ({ data }) => { bookingData = data; return { id: 'booking', ...data }; } },
      ticket: {
        count: async () => 0,
        createMany: async ({ data }) => { issuedTickets = data.length; },
        findMany: async () => [],
      },
      notification: { create: async () => {} },
    };
    t.mock.method(prisma, '$transaction', async callback => callback(transaction));

    const result = await claimWaitlistOffer('offer', 'attendee');
    assert.match(bookingData.ticketAccessToken, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    assert.equal(bookingData.waitlistEntryId, 'offer');
    assert.equal(result.kind, price === '0' ? 'claimed' : 'payment_required');
    assert.equal(issuedTickets, price === '0' ? 1 : 0);
    assert.equal(claimed, price === '0');
    assert.equal(Boolean(bookingData.payment), price !== '0');
  });
}

test('an expired offer does not create a booking', async t => {
  let created = false;
  const entry = {
    id: 'offer', ticketTypeId: 'type', attendeeId: 'attendee',
    status: 'OFFERED', expiresAt: new Date(Date.now() - 1000), booking: null,
  };
  const transaction = {
    $queryRaw: async () => [],
    waitlistEntry: { findUnique: async () => entry },
    booking: { create: async () => { created = true; } },
  };
  t.mock.method(prisma, '$transaction', async callback => callback(transaction));
  assert.equal((await claimWaitlistOffer('offer', 'attendee')).kind, 'expired');
  assert.equal(created, false);
});
