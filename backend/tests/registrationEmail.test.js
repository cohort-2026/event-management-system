const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

require('ts-node/register/transpile-only');

let users;
let notifications;
let failEmail;

const prisma = {
  user: { findUnique: async () => null },
  $transaction: async callback => callback({
    user: {
      create: async ({ data }) => {
        const user = { id: 'organizer', ...data };
        users.push(user);
        return user;
      },
      findMany: async () => [{ id: 'admin' }],
    },
    emailVerification: { create: async () => ({}) },
    notification: { createMany: async ({ data }) => { notifications.push(...data); } },
  }),
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../lib/prisma') return { prisma };
  if (request === '../config/index') return { config: { nodeEnv: 'test' } };
  if (request === '../services/emailService') return {
    sendVerificationCode: async () => {
      if (failEmail) throw new Error('SMTP unavailable');
    },
  };
  return originalLoad.call(this, request, parent, isMain);
};
const { register } = require('../src/controllers/authController');
Module._load = originalLoad;

test.beforeEach(() => {
  users = [];
  notifications = [];
  failEmail = false;
});

async function submit() {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let error;
  await register({
    body: {
      firstname: 'Test',
      lastname: 'Organizer',
      email: 'organizer@example.test',
      password: 'StrongPass1!',
      role: 'ORGANIZER',
    },
  }, res, value => { error = value; });
  if (error) throw error;
  return res;
}

test('registration reports email failure without losing the account or admin notification', async t => {
  failEmail = true;
  const log = t.mock.method(console, 'error', () => {});
  const response = await submit();
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.verificationEmailSent, false);
  assert.match(response.body.message, /account created.*email could not be sent.*new code/i);
  assert.equal(users.length, 1);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].recipientId, 'admin');
  assert.equal(notifications[0].link, '/admin/users/organizers/pending');
  assert.equal(log.mock.callCount(), 1);
});

test('registration reports successful verification email delivery', async () => {
  const response = await submit();
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.verificationEmailSent, true);
});
