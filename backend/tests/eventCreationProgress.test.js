const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

require('ts-node/register/transpile-only');

const secret = 'test-secret';
const ids = {
  organizer: '00000000-0000-4000-8000-000000000001',
  other: '00000000-0000-4000-8000-000000000002',
  attendee: '00000000-0000-4000-8000-000000000003',
};
let state;
let failClear;

function client(getState) {
  return {
    user: { findUnique: async ({ where }) => getState().users[where.id] || null },
    eventCreationProgress: {
      findUnique: async ({ where }) => getState().progress[where.userId] || null,
      upsert: async ({ where, create, update }) => {
        getState().progress[where.userId] = { data: structuredClone(getState().progress[where.userId] ? update.data : create.data) };
      },
      deleteMany: async ({ where }) => {
        if (failClear) throw new Error('progress deletion failed');
        delete getState().progress[where.userId];
      },
    },
    event: {
      create: async ({ data }) => {
        const event = { ...data, id: 'event-1', ticketTypes: data.ticketTypes.create, _count: { vendorApplications: 0 } };
        getState().events.push(event);
        return event;
      },
    },
  };
}
const prisma = {
  ...client(() => state),
  $transaction: async callback => {
    const draft = structuredClone(state);
    const result = await callback(client(() => draft));
    state = draft;
    return result;
  },
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../lib/prisma') return { prisma };
  if (request === '../config/index') return { config: { jwtSecret: secret } };
  return originalLoad.call(this, request, parent, isMain);
};
const progressRoutes = require('../src/routes/eventCreationProgressRoutes').default;
const { createEvent } = require('../src/controllers/eventController');
const { requireAuth, requireRole, requireApprovedOrganizerProfile } = require('../src/middleware/auth');
Module._load = originalLoad;

const app = express();
app.use(express.json(), cookieParser());
app.use('/progress', progressRoutes);
app.post('/events', requireAuth, requireRole('ORGANIZER'), requireApprovedOrganizerProfile, createEvent);
app.use((_error, _req, res, _next) => res.status(500).json({ success: false }));

let server;
let baseUrl;
test.before(async () => {
  server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
test.beforeEach(() => {
  failClear = false;
  const organizer = { role: 'ORGANIZER', isActive: true, mustChangePassword: false, firstname: 'First', lastname: 'Last', organizationName: 'Org', organizationEmail: 'org@example.test', organizationRegistrationNumber: '123', phone: '123', profileApprovalStatus: 'APPROVED' };
  state = { users: {
    [ids.organizer]: { ...organizer, id: ids.organizer },
    [ids.other]: { ...organizer, id: ids.other },
    [ids.attendee]: { id: ids.attendee, role: 'ATTENDEE', isActive: true, mustChangePassword: false },
  }, progress: {}, events: [] };
});

async function request(path, user, method = 'GET', body) {
  const headers = { 'Content-Type': 'application/json' };
  if (user) {
    const role = user === 'attendee' ? 'ATTENDEE' : 'ORGANIZER';
    headers.Cookie = `auth_token=${jwt.sign({ sub: ids[user], role }, secret, { expiresIn: '1h' })}`;
  }
  const response = await fetch(`${baseUrl}${path}`, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, body: await response.json() };
}

const progress = {
  step: 0,
  form: {
    title: 'Unfinished', description: '', category: '', categoryOther: '', eventType: 'IN_PERSON',
    venue: '', meetingDetails: '', directions: '', parkingInformation: '', startTime: '', endTime: '',
    registrationOpensAt: '', registrationClosesAt: '', capacity: '', vendorStandsAvailable: '0',
    vendorStandRatePerSqm: '100', bannerImageUrl: 'https://example.test/banner.png',
    ticketTypes: [{ name: 'General admission', description: '', price: '0', quantity: '', isFree: true, soldQuantity: 0 }],
  },
};
const event = {
  title: 'A new event', description: 'A sufficiently detailed event description.', category: 'Networking',
  eventType: 'IN_PERSON', venue: 'Venue', startTime: '2100-01-03T10:00:00Z', endTime: '2100-01-03T12:00:00Z',
  registrationOpensAt: '2100-01-01T10:00:00Z', registrationClosesAt: '2100-01-02T10:00:00Z',
  capacity: 10, ticketTypes: [{ name: 'General', price: 0, quantity: 10 }],
};

test('progress is private to approved organizers and supports saving, replacing, and discarding', async () => {
  assert.equal((await request('/progress')).status, 401);
  assert.equal((await request('/progress', 'attendee')).status, 403);
  assert.equal((await request('/progress', 'organizer', 'PUT', progress)).status, 200);
  assert.deepEqual((await request('/progress', 'organizer')).body.data, progress);
  assert.equal((await request('/progress', 'other')).body.data, null);
  assert.equal((await request('/progress', 'other', 'DELETE')).status, 200);
  assert.deepEqual((await request('/progress', 'organizer')).body.data, progress);
  const updated = { ...progress, step: 2, form: { ...progress.form, title: 'Changed' } };
  assert.equal((await request('/progress', 'organizer', 'PUT', updated)).status, 200);
  assert.deepEqual((await request('/progress', 'organizer')).body.data, updated);
  assert.equal((await request('/progress', 'organizer', 'DELETE')).status, 200);
  assert.equal((await request('/progress', 'organizer')).body.data, null);
  state.users[ids.organizer].profileApprovalStatus = 'PENDING_APPROVAL';
  assert.equal((await request('/progress', 'organizer')).status, 403);
});

test('invalid progress never overwrites a saved draft', async () => {
  await request('/progress', 'organizer', 'PUT', progress);
  for (const invalid of [
    { ...progress, step: 4 },
    { ...progress, form: { ...progress.form, eventType: 'INVALID' } },
    { ...progress, form: { ...progress.form, ticketTypes: [] } },
    { ...progress, form: { ...progress.form, bannerImageUrl: 123 } },
    { ...progress, userId: ids.other },
  ]) {
    assert.equal((await request('/progress', 'organizer', 'PUT', invalid)).status, 400);
  }
  assert.deepEqual((await request('/progress', 'organizer')).body.data, progress);
});

test('event creation clears only its organizer progress atomically', async () => {
  await request('/progress', 'organizer', 'PUT', progress);
  await request('/progress', 'other', 'PUT', progress);
  assert.equal((await request('/events', 'organizer', 'POST', { ...event, title: '' })).status, 400);
  failClear = true;
  assert.equal((await request('/events', 'organizer', 'POST', event)).status, 500);
  assert.equal(state.events.length, 0);
  assert.deepEqual((await request('/progress', 'organizer')).body.data, progress);
  failClear = false;
  assert.equal((await request('/events', 'organizer', 'POST', event)).status, 201);
  assert.equal((await request('/progress', 'organizer')).body.data, null);
  assert.deepEqual((await request('/progress', 'other')).body.data, progress);
});
