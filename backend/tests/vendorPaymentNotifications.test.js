const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

require('ts-node/register/transpile-only');

const vendorId = 'vendor';
const organizerId = 'organizer';
let state;
let failNotification;

function client(current) {
  return {
    $queryRaw: async () => [],
    vendorInvoice: {
      findFirst: async ({ where }) => where.id === current.invoice.id &&
        where.application.is.vendorId === vendorId ? current.invoice : null,
      updateMany: async ({ data }) => {
        current.invoice.status = data.status;
        return { count: 1 };
      },
    },
    vendorPayment: {
      create: async ({ data }) => {
        current.invoice.vendorPayment = { id: 'payment', ...data, createdAt: new Date(), updatedAt: new Date() };
        return current.invoice.vendorPayment;
      },
      update: async ({ data }) => {
        Object.assign(current.invoice.vendorPayment, data);
        return current.invoice.vendorPayment;
      },
    },
    notification: {
      create: async ({ data }) => {
        if (failNotification) throw new Error('notification insert failed');
        current.notifications.push(data);
      },
    },
  };
}

const prisma = {
  vendorInvoice: { findFirst: (...args) => client(state).vendorInvoice.findFirst(...args) },
  $transaction: async callback => {
    const draft = structuredClone(state);
    const result = await callback(client(draft));
    state = draft;
    return result;
  },
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../lib/prisma') return { prisma };
  return originalLoad.call(this, request, parent, isMain);
};
const { processVendorInvoicePayment } = require('../src/controllers/paymentController');
Module._load = originalLoad;

test.beforeEach(() => {
  failNotification = false;
  state = {
    notifications: [],
    invoice: {
      id: 'invoice',
      invoiceNumber: 'INV-1',
      amount: 100,
      taxRate: 15,
      taxAmount: 15,
      currency: 'ZAR',
      status: 'ISSUED',
      issuedAt: new Date(),
      dueAt: new Date(Date.now() + 86400000),
      vendorPayment: null,
      application: {
        id: 'application',
        vendorId,
        status: 'APPROVED',
        event: { id: 'event', title: 'Market', organizerId },
        vendor: { id: vendorId },
      },
    },
  };
});

async function process(outcome, userId = vendorId) {
  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let error;
  await processVendorInvoicePayment(
    { params: { invoiceId: 'invoice' }, user: { id: userId }, body: { confirmed: true, outcome } },
    response,
    value => { error = value; },
  );
  if (error) throw error;
  return response;
}

test('failed simulated payment notifies only the vendor once and can be retried successfully', async () => {
  assert.equal((await process('FAILED')).statusCode, 200);
  assert.equal(state.invoice.status, 'ISSUED');
  assert.equal(state.notifications.length, 1);
  assert.equal(state.notifications[0].recipientId, vendorId);
  assert.match(state.notifications[0].message, /simulated.*INV-1.*Market.*unpaid.*retry/i);
  assert.equal(state.notifications[0].link, '/vendor/applications');
  await process('FAILED');
  assert.equal(state.notifications.length, 1);

  assert.equal((await process('SUCCESS')).statusCode, 200);
  assert.equal(state.invoice.status, 'PAID');
  assert.equal(state.notifications.length, 3);
  assert.equal(state.notifications[1].recipientId, vendorId);
  assert.match(state.notifications[1].message, /simulated.*no real money/i);
  assert.equal(state.notifications[2].recipientId, organizerId);
  assert.match(state.notifications[2].message, /simulated.*no real money/i);
  assert.equal(state.notifications[2].link, '/organizer/events/event/vendors');
  assert.equal((await process('SUCCESS')).statusCode, 409);
  assert.equal(state.notifications.length, 3);
});

test('cancelled or unauthorized payments do not produce notifications', async () => {
  assert.equal((await process('SUCCESS', 'other')).statusCode, 404);
  assert.equal((await process('CANCELLED')).statusCode, 200);
  assert.equal(state.notifications.length, 0);
});

test('notification failure rolls back the simulated payment', async () => {
  failNotification = true;
  await assert.rejects(process('SUCCESS'), /notification insert failed/);
  assert.equal(state.invoice.status, 'ISSUED');
  assert.equal(state.invoice.vendorPayment, null);
  assert.equal(state.notifications.length, 0);
});
