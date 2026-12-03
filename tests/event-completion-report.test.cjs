const assert = require('node:assert/strict');
const test = require('node:test');
const { prisma } = require('../backend/dist/lib/prisma.js');
const { completeElapsedEvents } = require('../backend/dist/services/eventCompletion.js');
const { getFinalEventReport } = require('../backend/dist/controllers/reportController.js');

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

test('final report includes overdue invoices in outstanding totals', async () => {
  const originalUpdate = prisma.event.updateMany;
  const originalTransaction = prisma.$transaction;
  const applications = [
    { status: 'ISSUED', amount: 100 },
    { status: 'OVERDUE', amount: 200 },
    { status: 'PAID', amount: 50 },
    { status: 'VOID', amount: 10 },
  ].map(invoice => ({
    status: 'APPROVED',
    companyName: 'Vendor',
    standAreaSqm: 9,
    quotedAmount: 100,
    invoice: { ...invoice, invoiceNumber: invoice.status },
    vendor: { firstname: 'Vendor', lastname: 'Owner', email: 'vendor@example.test', vendorProfile: null },
  }));
  prisma.event.updateMany = async () => ({ count: 0 });
  prisma.$transaction = async callback => callback({
    event: { findFirst: async () => ({
      status: 'COMPLETED', price: null, vendorStandRatePerSqm: 10, capacity: 100, ticketTypes: [],
    }) },
    booking: { groupBy: async () => [], findMany: async () => [] },
    ticket: { groupBy: async () => [], findMany: async () => [] },
    payment: { groupBy: async () => [] },
    vendorApplication: { findMany: async () => applications },
    waitlistEntry: { findMany: async () => [] },
  });
  try {
    let response;
    let error;
    await getFinalEventReport(
      { params: { id: 'event' }, user: { id: 'organizer' } },
      { json: body => { response = body; } },
      value => { error = value; },
    );
    assert.equal(error, undefined);
    assert.deepEqual(response.data.vendorInvoices, {
      issuedCount: 2, issuedAmount: 300, paidCount: 1, paidAmount: 50,
      voidCount: 1, voidAmount: 10, outstandingAmount: 300,
    });
    assert.equal(response.data.vendors.standAllocations[1].invoiceStatus, 'OVERDUE');
    assert.equal(response.data.revenue.paidVendorRevenue, 50);
  } finally {
    prisma.event.updateMany = originalUpdate;
    prisma.$transaction = originalTransaction;
  }
});
