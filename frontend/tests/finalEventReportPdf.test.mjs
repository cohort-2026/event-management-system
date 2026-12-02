import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinalEventReportPdf } from '../src/services/finalEventReportPdf.ts';

function report() {
  return {
    generatedAt: '2026-12-02T08:44:00Z',
    event: {
      id: 'event-1', title: 'Networking Event', description: '', category: 'Networking',
      venue: 'Sandton', eventType: 'IN_PERSON', date: '2026-12-01',
      startTime: '2026-12-01T09:30:00Z', endTime: '2026-12-01T10:30:00Z',
      status: 'COMPLETED', capacity: 1, isFree: false, price: 100,
      vendorStandsAvailable: 0, vendorStandRatePerSqm: 0,
      organizer: { firstname: 'First', lastname: 'Last', organizationName: 'Artificial Intelligent (AI)' },
      ticketTypes: [],
    },
    attendance: {
      totalTicketCapacity: 1, totalBookings: 1, totalConfirmedBookings: 1,
      totalRegisteredAttendees: 1, totalCancellations: 0, totalWaitlistedAttendees: 0,
      waitlistTrackingAvailable: true, totalTicketsIssued: 1, totalAttendeesCheckedIn: 0,
      totalNoShows: 1, noShowRate: 100, attendanceRate: 0, checkInsByHour: [],
      registrationsByWeek: [{ week: 1, startDate: '2026-11-30', count: 1 }],
    },
    vendors: { totalApplications: 0, approved: 0, pending: 0, rejected: 0, standAllocations: [] },
    vendorInvoices: { issuedCount: 0, issuedAmount: 0, paidCount: 0, paidAmount: 0, voidCount: 0, voidAmount: 0, outstandingAmount: 0 },
    revenue: { ticketRevenue: 100, paidVendorRevenue: 0, totalRevenue: 100, ticketPaymentMode: 'SIMULATED' },
  };
}

test('completed event PDF includes report data and simulated-payment notes', () => {
  const pdf = createFinalEventReportPdf(report());
  const text = pdf.output();
  for (const value of ['Networking Event', 'Sandton', '2026-11-30', 'No check-ins were recorded',
    'No stands were allocated', 'R 100,00', 'ticket revenue does not reflect real transactions',
    'Ticket outcomes', 'Registration and attendance', 'No-shows: 1']) {
    assert.ok(text.includes(value), `Missing ${value}`);
  }
  assert.ok(pdf.getNumberOfPages() >= 2);
});

test('long lists paginate without dropping allocations or unavailable waitlist status', () => {
  const data = report();
  data.attendance.waitlistTrackingAvailable = false;
  data.vendors.standAllocations = Array.from({ length: 100 }, (_, index) => ({
    companyName: `Vendor ${index + 1}`, contactName: 'Contact', email: 'vendor@example.com',
    stand: `A${index + 1}`, standType: 'INDOOR', standSize: 'Small',
    areaSqm: 4, quotedAmount: 200, invoiceNumber: null, invoiceStatus: null,
  }));
  const pdf = createFinalEventReportPdf(data);
  const text = pdf.output();
  assert.ok(pdf.getNumberOfPages() > 2);
  assert.ok(text.includes('Vendor 1'));
  assert.ok(text.includes('Vendor 100'));
  assert.ok(text.includes('Tracking unavailable'));
  assert.ok(text.includes('Total revenue'));
});

test('charts handle events without valid tickets and display both ticket outcomes', () => {
  const data = report();
  data.attendance.totalNoShows = 0;
  data.attendance.noShowRate = 0;
  const emptyPdf = createFinalEventReportPdf(data).output();
  assert.ok(emptyPdf.includes('No valid issued tickets'));

  data.attendance.totalAttendeesCheckedIn = 1;
  data.attendance.totalNoShows = 1;
  data.attendance.attendanceRate = 50;
  data.attendance.noShowRate = 50;
  const populatedPdf = createFinalEventReportPdf(data).output();
  assert.ok(populatedPdf.includes('Checked in: 1'));
  assert.ok(populatedPdf.includes('No-shows: 1'));
  assert.ok(!populatedPdf.includes('No valid issued tickets'));
});
