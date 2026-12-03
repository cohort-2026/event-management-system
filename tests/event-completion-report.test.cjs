const assert = require('node:assert/strict');
const test = require('node:test');
const { prisma } = require('../backend/dist/lib/prisma.js');
const { completeElapsedEvents } = require('../backend/dist/services/eventCompletion.js');

test('on-demand completion is limited to the requested organizer and event', async () => {
  const original = prisma.event.updateMany;
  const now = new Date('2026-11-15T10:00:00Z');
  let query;
  prisma.event.updateMany = async args => { query = args; return { count: 1 }; };
  try {
    assert.equal(await completeElapsedEvents(now, { organizerId: 'organizer', id: 'event' }), 1);
    assert.deepEqual(query, {
      where: { organizerId: 'organizer', id: 'event', status: 'PUBLISHED', endTime: { lte: now } },
      data: { status: 'COMPLETED', closedAt: now },
    });
  } finally {
    prisma.event.updateMany = original;
  }
});
