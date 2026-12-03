const test = require('node:test');
const assert = require('node:assert/strict');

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
});

const {
  notifyAttendeeBookingConfirmed,
  notifyOrganizerIfCapacityReached,
} = require('../backend/dist/services/notificationService');
const { Prisma } = require('../backend/node_modules/@prisma/client');
const prismaModule = require('../backend/dist/lib/prisma');
const { disconnectPrisma } = prismaModule;
const emailService = require('../backend/dist/services/emailService');
const { sendUpcomingEventReminders } = require('../backend/dist/services/eventReminderJob');
const { sendWorkflowReminders } = require('../backend/dist/services/workflowReminderJob');

test.after(() => disconnectPrisma());

test('confirmed booking notifies the attendee and the correct organizer', async () => {
  const notifications = [];
  const transaction = { notification: { create: async ({ data }) => notifications.push(data) } };

  await notifyAttendeeBookingConfirmed(transaction, 'attendee', 'Concert', 'BKG-1', 'event', 'organizer');

  assert.equal(notifications.length, 2);
  assert.equal(notifications[0].recipientId, 'attendee');
  assert.match(notifications[0].message, /tickets are ready/);
  assert.equal(notifications[0].link, '/attendee/bookings');
  assert.equal(notifications[1].recipientId, 'organizer');
  assert.equal(notifications[1].link, '/organizer/events/event/registrations');
  assert.match(notifications[1].message, /BKG-1/);
});

test('capacity notification is emitted only when no capacity remains', async () => {
  const notifications = [];
  let availableCapacity = 1;
  const transaction = {
    event: { findUniqueOrThrow: async () => ({ organizerId: 'organizer', title: 'Concert', availableCapacity }) },
    notification: { create: async ({ data }) => notifications.push(data) },
  };

  await notifyOrganizerIfCapacityReached(transaction, 'event');
  assert.equal(notifications.length, 0);
  availableCapacity = 0;
  await notifyOrganizerIfCapacityReached(transaction, 'event');
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].recipientId, 'organizer');
  assert.equal(notifications[0].link, '/organizer/events/event/registrations');
});

test('event reminder remains visible when email fails and is not duplicated', async t => {
  const notifications = [];
  const updates = [];
  let claimed = false;
  const booking = {
    id: 'booking',
    attendeeId: 'attendee',
    attendee: { email: 'attendee@example.com', firstname: 'Attendee' },
    event: { id: 'event', title: 'Concert', startTime: new Date(), venue: 'Venue', directions: null, parkingInformation: null },
    tickets: [{ id: 'ticket' }],
  };
  const originalPrisma = prismaModule.prisma;
  prismaModule.prisma = {
    booking: { findMany: async () => [booking] },
    $transaction: async callback => callback({
      eventReminderDelivery: {
        create: async () => {
          if (claimed) throw new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' });
          claimed = true;
        },
      },
      notification: { create: async ({ data }) => notifications.push(data) },
    }),
    eventReminderDelivery: { update: async ({ data }) => updates.push(data) },
  };
  t.after(() => { prismaModule.prisma = originalPrisma; });
  t.mock.method(emailService, 'sendAttendeeEventReminder', async () => { throw new Error('SMTP unavailable'); });
  const log = t.mock.method(console, 'error', () => {});

  assert.equal(await sendUpcomingEventReminders(), 0);
  assert.equal(await sendUpcomingEventReminders(), 0);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].recipientId, 'attendee');
  assert.equal(notifications[0].link, '/attendee/tickets/ticket');
  assert.equal(updates[0].status, 'FAILED');
  assert.match(updates[0].failureReason, /SMTP unavailable/);
  assert.equal(log.mock.callCount(), 1);
});

test('workflow reminders use the requested windows and skip duplicates and no-longer-eligible records', async t => {
  const now = new Date('2026-12-01T10:00:00Z');
  const seen = new Set();
  const notifications = [];
  let invoiceQuery;
  let offerQuery;
  const originalPrisma = prismaModule.prisma;
  prismaModule.prisma = {
    vendorInvoice: { findMany: async query => { invoiceQuery = query; return [{ id: 'invoice' }, { id: 'paid' }]; } },
    waitlistEntry: { findMany: async query => { offerQuery = query; return [{ id: 'offer' }, { id: 'claimed' }]; } },
    $transaction: async callback => callback({
      $queryRaw: async () => [],
      vendorInvoice: { findFirst: async ({ where }) => where.id === 'paid' ? null : {
        id: 'invoice', invoiceNumber: 'INV-1', dueAt: new Date(now.getTime() + 86400000),
        application: { vendorId: 'vendor', event: { title: 'Concert' } },
      } },
      waitlistEntry: { findFirst: async ({ where }) => where.id === 'claimed' ? null : {
        id: 'offer', attendeeId: 'attendee', expiresAt: new Date(now.getTime() + 3600000),
        event: { title: 'Concert' },
      } },
      notification: { createMany: async ({ data }) => {
        if (seen.has(data[0].dedupeKey)) return { count: 0 };
        seen.add(data[0].dedupeKey);
        notifications.push(data[0]);
        return { count: 1 };
      } },
    }),
  };
  t.after(() => { prismaModule.prisma = originalPrisma; });

  assert.equal(await sendWorkflowReminders(now), 2);
  assert.equal(await sendWorkflowReminders(now), 0);
  assert.equal(invoiceQuery.where.dueAt.gt.getTime(), now.getTime());
  assert.equal(invoiceQuery.where.dueAt.lte.getTime(), now.getTime() + 3 * 86400000);
  assert.equal(offerQuery.where.expiresAt.gt.getTime(), now.getTime());
  assert.equal(offerQuery.where.expiresAt.lte.getTime(), now.getTime() + 6 * 3600000);
  assert.equal(notifications[0].recipientId, 'vendor');
  assert.equal(notifications[0].link, '/vendor/applications');
  assert.equal(notifications[1].recipientId, 'attendee');
  assert.equal(notifications[1].link, '/attendee');
});
