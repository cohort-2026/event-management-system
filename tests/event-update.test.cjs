const assert = require('node:assert/strict');
const test = require('node:test');
const { prisma } = require('../backend/dist/lib/prisma.js');
const { updateEvent, patchEvent } = require('../backend/dist/controllers/eventController.js');

async function exerciseUpdate({ method = 'PUT', status = 'PUBLISHED', changedStart = false, futureStart = false }) {
  const start = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const end = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const ticket = { id: 'ticket-1', name: 'General', description: null, price: 0, quantity: 10, availableQuantity: 10, _count: { bookings: 0 } };
  const event = {
    id: 'event-1', organizerId: 'organizer-1', status, updatedAt: new Date(),
    title: 'Original event', description: 'A sufficiently detailed event description.',
    category: 'Networking', venue: 'Sandton', eventType: 'IN_PERSON',
    meetingDetails: null, directions: null, parkingInformation: null, bannerImageUrl: null,
    startTime: start, endTime: end,
    registrationOpensAt: new Date(start.getTime() - 86400000),
    registrationClosesAt: new Date(start.getTime() - 3600000),
    createdAt: new Date(start.getTime() - 1728000000),
    capacity: 10, availableCapacity: 10, vendorStandsAvailable: 0,
    vendorStandRatePerSqm: 100, price: null, ticketTypes: [ticket],
  };
  let updatedData;
  const transaction = {
    event: {
      findFirst: async ({ where }) => {
        assert.equal(where.id, event.id);
        assert.equal(where.organizerId, event.organizerId);
        assert.deepEqual(where.updatedAt, event.updatedAt);
        return event;
      },
      update: async ({ where, data }) => {
        assert.equal(where.id, event.id);
        updatedData = data;
      },
      findUniqueOrThrow: async () => ({ ...event, ...updatedData, _count: { vendorApplications: 0 } }),
    },
    eventTicketType: {
      update: async () => {},
      create: async () => { throw new Error('Existing ticket type must not be duplicated'); },
      deleteMany: async () => { throw new Error('Existing ticket type must not be deleted'); },
    },
  };
  const original = {
    findFirst: prisma.event.findFirst,
    findUnique: prisma.event.findUnique,
    transaction: prisma.$transaction,
  };
  prisma.event.findFirst = async () => event;
  prisma.event.findUnique = async () => ({ title: event.title, bookings: [], vendorApplications: [] });
  prisma.$transaction = async callback => callback(transaction);
  const requestedStart = futureStart ? new Date(Date.now() + 3600000) : new Date(start.getTime() - (changedStart ? 60000 : 0));
  const body = method === 'PATCH'
    ? { title: 'Updated event', ...((changedStart || futureStart) ? { startTime: requestedStart.toISOString() } : {}) }
    : {
      title: 'Updated event', description: event.description, category: event.category, venue: event.venue,
      eventType: event.eventType, startTime: requestedStart.toISOString(),
      endTime: end.toISOString(), registrationOpensAt: event.registrationOpensAt.toISOString(),
      registrationClosesAt: event.registrationClosesAt.toISOString(), capacity: 10,
      vendorStandsAvailable: 0, vendorStandRatePerSqm: 100,
      ticketTypes: [{ name: ticket.name, price: ticket.price, quantity: ticket.quantity }],
    };
  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
  try {
    await (method === 'PATCH' ? patchEvent : updateEvent)(
      { params: { id: event.id }, user: { id: event.organizerId }, body },
      response,
      error => { throw error; },
    );
    return { response, updatedData, event };
  } finally {
    prisma.event.findFirst = original.findFirst;
    prisma.event.findUnique = original.findUnique;
    prisma.$transaction = original.transaction;
  }
}

for (const method of ['PUT', 'PATCH']) {
  test(`${method} updates a published event with an unchanged past start`, async () => {
    const { response, updatedData, event } = await exerciseUpdate({ method });
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.id, event.id);
    assert.equal(response.body.data.status, 'PUBLISHED');
    assert.equal(updatedData.title, 'Updated event');
    assert.equal(updatedData.startTime.getTime(), event.startTime.getTime());
  });

  test(`${method} rejects a changed past start and an expired draft`, async () => {
    for (const options of [{ changedStart: true }, { status: 'DRAFT' }]) {
      const { response, updatedData } = await exerciseUpdate({ method, ...options });
      assert.equal(response.statusCode, 400);
      assert.match(response.body.message, /start date and time must be in the future/i);
      assert.equal(updatedData, undefined);
    }
  });

  test(`${method} allows moving the start to a future time`, async () => {
    const { response, updatedData } = await exerciseUpdate({ method, futureStart: true });
    assert.equal(response.statusCode, 200);
    assert.ok(updatedData.startTime > new Date());
  });
}
