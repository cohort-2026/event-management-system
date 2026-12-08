const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

require('ts-node/register/transpile-only');

let state;
let failNotification;
const prisma = {
  event: {
    findUniqueOrThrow: async () => ({ ...state.event, _count: { vendorApplications: 0 } }),
  },
  $transaction: async callback => {
    const draft = structuredClone(state);
    const result = await callback({
      event: {
        findFirst: async ({ where }) =>
          draft.event.id === where.id && draft.event.organizerId === where.organizerId ? draft.event : null,
        updateMany: async ({ where, data }) => {
          if (draft.event.status !== where.status) return { count: 0 };
          Object.assign(draft.event, data);
          return { count: 1 };
        },
      },
      notification: {
        create: async ({ data }) => {
          if (failNotification) throw new Error('notification insert failed');
          draft.notifications.push(data);
        },
      },
    });
    state = draft;
    return result;
  },
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../lib/prisma') return { prisma };
  return originalLoad.call(this, request, parent, isMain);
};
const { publishEvent } = require('../src/controllers/eventController');
Module._load = originalLoad;

test.beforeEach(() => {
  failNotification = false;
  state = {
    event: {
      id: 'event-1',
      organizerId: 'organizer-1',
      status: 'DRAFT',
      title: 'Market day',
      description: 'A sufficiently detailed event description.',
      category: 'Networking',
      eventType: 'IN_PERSON',
      venue: 'Venue',
      startTime: new Date(Date.now() + 86400000),
      endTime: new Date(Date.now() + 90000000),
      capacity: 10,
      vendorStandsAvailable: 0,
      vendorStandRatePerSqm: 0,
      price: null,
      ticketTypes: [{ name: 'General', quantity: 10, availableQuantity: 10, price: 0 }],
    },
    notifications: [],
  };
});

async function publish(userId = 'organizer-1') {
  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let error;
  await publishEvent(
    { params: { id: 'event-1' }, user: { id: userId } },
    response,
    caught => { error = caught; },
  );
  return { response, error };
}

test('publishing creates one organizer notification linking to the event', async () => {
  const { response, error } = await publish();
  assert.ifError(error);
  assert.equal(response.statusCode, 200);
  assert.equal(state.event.status, 'PUBLISHED');
  assert.deepEqual(state.notifications, [{
    recipientId: 'organizer-1',
    title: 'Event published',
    message: 'Market day has been published and is now available.',
    link: '/organizer/events/event-1',
  }]);

  assert.equal((await publish()).response.statusCode, 409);
  assert.equal(state.notifications.length, 1);
});

test('failed or unauthorized publishing creates no notification', async () => {
  assert.equal((await publish('other-organizer')).response.statusCode, 404);
  assert.equal(state.notifications.length, 0);

  failNotification = true;
  const { error } = await publish();
  assert.match(error.message, /notification insert failed/);
  assert.equal(state.event.status, 'DRAFT');
  assert.equal(state.notifications.length, 0);
});
