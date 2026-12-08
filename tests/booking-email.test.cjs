const test = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.PORT = '5099';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = 'booking-email-test-secret-32-bytes';
process.env.JWT_EXPIRES_IN = '1h';
process.env.MAIL_HOST = 'localhost';
process.env.MAIL_PORT = '25';
process.env.MAIL_USER = 'test';
process.env.MAIL_PASSWORD = 'test';
process.env.MAIL_FROM = 'test@example.com';
process.env.TS_NODE_PROJECT = require('node:path').resolve(__dirname, '../backend/tsconfig.json');

require('../backend/node_modules/ts-node/register/transpile-only');
const { createBookingConfirmationMessage } = require('../backend/src/services/emailService.ts');

test('booking confirmation attaches one PDF per ticket and calendar actions without inline QR codes', async () => {
  const message = await createBookingConfirmationMessage({
    email: 'attendee@example.com',
    attendeeName: 'Test Attendee',
    bookingReference: 'BKG-TEST',
    eventId: 'event-test',
    eventTitle: 'Sample Event',
    eventDescription: 'Event description',
    startTime: new Date('2027-01-01T10:00:00Z'),
    endTime: new Date('2027-01-01T12:00:00Z'),
    venue: 'Convention Centre',
    meetingDetails: null,
    tickets: [
      { referenceNumber: 'EVT-ONE', qrPayload: 'QR-one', ticketTypeName: 'General' },
      { referenceNumber: 'EVT-TWO', qrPayload: 'QR-two', ticketTypeName: 'VIP' },
    ],
  });

  assert.deepEqual(message.attachments.map(attachment => attachment.filename), [
    'EVT-ONE.pdf',
    'EVT-TWO.pdf',
    'event-calendar.ics',
  ]);
  for (const ticket of message.attachments.slice(0, 2)) {
    assert.equal(ticket.contentType, 'application/pdf');
    assert.equal(Buffer.from(ticket.content).subarray(0, 4).toString(), '%PDF');
  }
  assert.match(message.attachments[2].content.toString(), /BEGIN:VCALENDAR/);
  assert.match(message.html, /Add to calendar/);
  assert.match(message.html, /View location/);
  assert.doesNotMatch(message.html, /Open your tickets and event details|cid:ticket-qr/);
  assert.match(message.html, /Convention%20Centre/);
});
