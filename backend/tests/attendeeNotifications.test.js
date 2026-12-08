const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');

require('ts-node/register/transpile-only');

const secret = 'notification-test-secret';
const attendeeId = '00000000-0000-4000-8000-000000000001';
const otherId = '00000000-0000-4000-8000-000000000002';
const ownId = '00000000-0000-4000-8000-000000000003';
const otherNotificationId = '00000000-0000-4000-8000-000000000004';
const readId = '00000000-0000-4000-8000-000000000005';
let notifications;

function matchingNotifications(where) {
  return notifications.filter(item =>
    item.recipientId === where.recipientId &&
    (where.readAt === undefined ||
      (where.readAt === null ? item.readAt === null : where.readAt.not === null && item.readAt !== null)));
}

const prisma = {
  user: {
    findUnique: async ({ where }) => ({
      id: where.id,
      role: 'ATTENDEE',
      isActive: true,
      mustChangePassword: false,
    }),
  },
  notification: {
    findMany: async ({ where, skip, take }) => matchingNotifications(where).slice(skip, skip + take),
    count: async ({ where }) => matchingNotifications(where).length,
    deleteMany: async ({ where }) => {
      const matches = matchingNotifications(where);
      notifications = notifications.filter(item => !matches.includes(item));
      return { count: matches.length };
    },
    updateMany: async ({ where, data }) => {
      const matches = notifications.filter(item =>
        item.recipientId === where.recipientId &&
        item.readAt === null &&
        (!where.id || item.id === where.id));
      matches.forEach(item => Object.assign(item, data));
      return { count: matches.length };
    },
    findFirst: async ({ where }) =>
      notifications.find(item => item.id === where.id && item.recipientId === where.recipientId) ?? null,
    deleteMany: async ({ where }) => {
      const matches = notifications.filter(item =>
        item.recipientId === where.recipientId && (!where.id || item.id === where.id));
      notifications = notifications.filter(item => !matches.includes(item));
      return { count: matches.length };
    },
  },
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../lib/prisma') return { prisma };
  if (request === '../config/index') return { config: { jwtSecret: secret } };
  return originalLoad.call(this, request, parent, isMain);
};
const notificationRoutes = require('../src/routes/notificationRoutes').default;
Module._load = originalLoad;

const app = express();
app.use(express.json(), cookieParser());
app.use('/notifications', notificationRoutes);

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
  notifications = [
    { id: ownId, recipientId: attendeeId, readAt: null },
    { id: otherNotificationId, recipientId: otherId, readAt: null },
    { id: readId, recipientId: attendeeId, readAt: new Date('2026-01-01T00:00:00.000Z') },
  ];
});

async function get(path, userId = attendeeId) {
  const token = jwt.sign({ sub: userId, role: 'ATTENDEE' }, secret, { expiresIn: '1h' });
  return fetch(`${baseUrl}${path}`, { headers: { Cookie: `auth_token=${token}` } });
}

async function patch(path, userId = attendeeId) {
  const token = jwt.sign({ sub: userId, role: 'ATTENDEE' }, secret, { expiresIn: '1h' });
  return fetch(`${baseUrl}${path}`, {
    method: 'PATCH',
    headers: { Cookie: `auth_token=${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
}

async function remove(path, userId = attendeeId) {
  const token = jwt.sign({ sub: userId, role: 'ATTENDEE' }, secret, { expiresIn: '1h' });
  return fetch(`${baseUrl}${path}`, {
    method: 'DELETE',
    headers: { Cookie: `auth_token=${token}` },
  });
}

test('notification list supports read, unread, and all status filters with scoped totals', async () => {
  const unread = await (await get('/notifications?status=unread')).json();
  assert.deepEqual(unread.data.map(item => item.id), [ownId]);
  assert.equal(unread.unreadCount, 1);
  assert.equal(unread.pagination.total, 1);

  const read = await (await get('/notifications?status=read')).json();
  assert.deepEqual(read.data.map(item => item.id), [readId]);
  assert.equal(read.unreadCount, 1);
  assert.equal(read.pagination.total, 1);

  const all = await (await get('/notifications')).json();
  assert.equal(all.data.length, 2);
  assert.equal(all.pagination.total, 2);
  assert.equal((await get('/notifications?status=archived')).status, 400);
});

async function remove(path, userId = attendeeId) {
  const token = jwt.sign({ sub: userId, role: 'ATTENDEE' }, secret, { expiresIn: '1h' });
  return fetch(`${baseUrl}${path}`, {
    method: 'DELETE',
    headers: { Cookie: `auth_token=${token}` },
  });
}

test('attendees can mark their own notification as read, but not another recipient’s', async () => {
  assert.equal((await patch(`/notifications/${otherNotificationId}/read`)).status, 404);
  assert.equal(notifications[1].readAt, null);
  assert.equal((await patch(`/notifications/${ownId}/read`)).status, 200);
  assert.ok(notifications[0].readAt instanceof Date);
  assert.equal((await patch(`/notifications/${ownId}/read`)).status, 200);
});

test('mark all read is scoped to the attendee and requires authentication', async () => {
  assert.equal((await fetch(`${baseUrl}/notifications/read-all`, { method: 'PATCH' })).status, 401);
  assert.equal((await patch('/notifications/read-all')).status, 200);
  assert.ok(notifications[0].readAt instanceof Date);
  assert.equal(notifications[1].readAt, null);
});

test('clear notifications deletes only the selected status for the authenticated attendee', async () => {
  const response = await remove('/notifications?status=read');
  assert.equal(response.status, 200);
  assert.equal((await response.json()).deletedCount, 1);
  assert.deepEqual(notifications.map(item => item.id), [ownId, otherNotificationId]);

  const unreadResponse = await remove('/notifications?status=unread');
  assert.equal((await unreadResponse.json()).deletedCount, 1);
  assert.deepEqual(notifications.map(item => item.id), [otherNotificationId]);
  assert.equal((await remove('/notifications?status=archived')).status, 400);
  notifications.push(
    { id: ownId, recipientId: attendeeId, readAt: null },
    { id: readId, recipientId: attendeeId, readAt: new Date('2026-01-01T00:00:00.000Z') },
  );
  const allResponse = await remove('/notifications');
  assert.equal((await allResponse.json()).deletedCount, 2);
  assert.deepEqual(notifications.map(item => item.id), [otherNotificationId]);
});

test('notification deletion is recipient-scoped and supports clearing all', async () => {
  const additionalOwnId = '00000000-0000-4000-8000-000000000005';
  notifications.push({ id: additionalOwnId, recipientId: attendeeId, readAt: null });

  assert.equal((await fetch(`${baseUrl}/notifications`, { method: 'DELETE' })).status, 401);
  assert.equal((await remove(`/notifications/${ownId}`, otherId)).status, 404);
  assert.equal(notifications.some(item => item.id === ownId), true);

  assert.equal((await remove(`/notifications/${ownId}`)).status, 200);
  assert.equal(notifications.some(item => item.id === ownId), false);

  const cleared = await remove('/notifications');
  assert.equal(cleared.status, 200);
  assert.equal((await cleared.json()).deletedCount, 1);
  assert.deepEqual(notifications.map(item => item.id), [otherNotificationId]);
});
