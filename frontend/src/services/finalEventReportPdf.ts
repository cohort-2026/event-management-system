import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { FinalEventReport } from '@/types/eventReport';

const money = (value: number) => `R ${value.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u00a0\u202f]/g, ' ')}`;
const date = (value: string) => new Date(value).toLocaleString('en-ZA', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Africa/Johannesburg' });

export function createFinalEventReportPdf(report: FinalEventReport): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const { event, attendance, vendors, vendorInvoices, revenue } = report;
  const organizer = event.organizer.organizationName || `${event.organizer.firstname} ${event.organizer.lastname}`;
  let nextY = 37;

  const titleLines = doc.splitTextToSize(event.title, 174) as string[];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(23, 50, 84);
  doc.text(titleLines.length > 2 ? [titleLines[0], `${titleLines[1]}...`] : titleLines, 18, 35);

  const cards = [
    { label: 'Registered', value: String(attendance.totalRegisteredAttendees) },
    { label: 'Checked in', value: String(attendance.totalAttendeesCheckedIn) },
    { label: 'Attendance rate', value: `${attendance.attendanceRate}%` },
    { label: 'Total revenue', value: money(revenue.totalRevenue) },
  ];
  cards.forEach((card, index) => {
    const x = 18 + index * 44.5;
    doc.setFillColor(237, 245, 252);
    doc.roundedRect(x, 49, 40.5, 23, 2, 2, 'F');
    doc.setTextColor(82, 107, 133);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(card.label, x + 3, 55);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 75, 128);
    let size = 14;
    doc.setFontSize(size);
    while (doc.getTextWidth(card.value) > 34 && size > 6) {
      size -= 0.5;
      doc.setFontSize(size);
    }
    doc.text(card.value, x + 3, 65);
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(22, 75, 128);
  doc.text('Ticket outcomes', 18, 85);
  doc.text('Registration and attendance', 101, 85);

  const checkedIn = attendance.totalAttendeesCheckedIn;
  const noShows = attendance.totalNoShows;
  const validTickets = checkedIn + noShows;
  if (validTickets === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(82, 107, 133);
    doc.text('No valid issued tickets', 18, 101);
  } else {
    let startAngle = -Math.PI / 2;
    const slices = [
      { count: checkedIn, color: [29, 95, 158] as const },
      { count: noShows, color: [151, 190, 222] as const },
    ];
    for (const slice of slices) {
      if (slice.count === 0) continue;
      const endAngle = startAngle + 2 * Math.PI * slice.count / validTickets;
      const steps = Math.max(1, Math.ceil((endAngle - startAngle) / (Math.PI / 30)));
      const points: Array<[number, number]> = [[0, 0]];
      for (let step = 0; step <= steps; step += 1) {
        const angle = startAngle + (endAngle - startAngle) * step / steps;
        points.push([22 * Math.cos(angle), 22 * Math.sin(angle)]);
      }
      points.push([0, 0]);
      const segments = points.slice(1).map((point, index): [number, number] => [
        point[0] - points[index][0], point[1] - points[index][1],
      ]);
      doc.setFillColor(slice.color[0], slice.color[1], slice.color[2]);
      doc.lines(segments, 51, 115, [1, 1], 'F', true);
      startAngle = endAngle;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(23, 50, 84);
    doc.setFillColor(29, 95, 158);
    doc.rect(18, 146, 3, 3, 'F');
    doc.text(`Checked in: ${checkedIn} (${attendance.attendanceRate}%)`, 23, 149);
    doc.setFillColor(151, 190, 222);
    doc.rect(18, 154, 3, 3, 'F');
    doc.text(`No-shows: ${noShows} (${attendance.noShowRate}%)`, 23, 157);
  }

  const bars = [
    { label: 'Ticket capacity', value: attendance.totalTicketCapacity },
    { label: 'Registered', value: attendance.totalRegisteredAttendees },
    { label: 'Checked in', value: checkedIn },
    { label: 'No-shows', value: noShows },
  ];
  const maxBar = Math.max(1, ...bars.map(bar => bar.value));
  bars.forEach((bar, index) => {
    const y = 95 + index * 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(23, 50, 84);
    doc.text(bar.label, 101, y);
    doc.text(String(bar.value), 192, y, { align: 'right' });
    doc.setFillColor(229, 239, 248);
    doc.rect(101, y + 2, 91, 4, 'F');
    if (bar.value > 0) {
      doc.setFillColor(29, 95, 158);
      doc.rect(101, y + 2, 91 * bar.value / maxBar, 4, 'F');
    }
  });
  doc.setFontSize(8);
  doc.setTextColor(82, 107, 133);
  doc.text('Attendance and no-show rates are based on valid issued tickets.', 18, 174);

  doc.addPage();

  function section(title: string, columns: string[], rows: string[][]) {
    autoTable(doc, {
      startY: nextY,
      margin: { top: 37, right: 18, bottom: 20, left: 18 },
      head: [[{ content: title, colSpan: columns.length }], columns],
      body: rows,
      theme: 'striped',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: 2.4, textColor: [23, 50, 84], overflow: 'linebreak' },
      headStyles: { fillColor: [25, 88, 143], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [243, 248, 252] },
      rowPageBreak: 'avoid',
      didDrawPage: data => { if (data.cursor) nextY = data.cursor.y + 7; },
    });
  }

  section('Event Overview', ['Detail', 'Information'], [
    ['Event', event.title],
    ['Date and time', date(event.startTime)],
    ['Location', event.venue],
    ['Format', event.eventType.replace(/_/g, ' ')],
    ['Category', event.category],
    ['Organizer', organizer],
  ]);
  section('Executive Summary', ['Summary'], [[
    `The event had a ticket capacity of ${attendance.totalTicketCapacity}, with ${attendance.totalRegisteredAttendees} registered attendees and ${attendance.totalConfirmedBookings} confirmed bookings. ${attendance.totalAttendeesCheckedIn} tickets were checked in, giving an attendance rate of ${attendance.attendanceRate}% and ${attendance.totalNoShows} no-shows. ${vendors.totalApplications} vendor applications were received. Total recorded revenue was ${money(revenue.totalRevenue)}, including simulated ticket payments.`,
  ]]);
  section('Attendance', ['Metric', 'Count'], [
    ['Ticket capacity', String(attendance.totalTicketCapacity)],
    ['Registered attendees', String(attendance.totalRegisteredAttendees)],
    ['Confirmed bookings', String(attendance.totalConfirmedBookings)],
    ['Cancellations', String(attendance.totalCancellations)],
    ['Checked in', String(attendance.totalAttendeesCheckedIn)],
    ['Waitlisted attendees', attendance.waitlistTrackingAvailable ? String(attendance.totalWaitlistedAttendees) : 'Tracking unavailable'],
    ['Attendance rate', `${attendance.attendanceRate}%`],
    ['No-shows', `${attendance.totalNoShows} (${attendance.noShowRate}%)`],
  ]);
  section('Registrations by Week - Monday start, South Africa time', ['Week starting', 'Registrations'],
    attendance.registrationsByWeek.length
      ? attendance.registrationsByWeek.map(row => [row.startDate, String(row.count)])
      : [['No confirmed registrations', '0']]);
  section('Check-ins by Hour - South Africa time', ['Hour', 'Check-ins'],
    attendance.checkInsByHour.length
      ? attendance.checkInsByHour.map(row => [row.label, String(row.count)])
      : [['No check-ins were recorded', '0']]);
  section('Vendor Participation', ['Applications', 'Approved', 'Pending', 'Rejected'], [[
    String(vendors.totalApplications), String(vendors.approved), String(vendors.pending), String(vendors.rejected),
  ]]);
  section('Approved Stand Allocations', ['Business', 'Stand', 'Size', 'Quote', 'Invoice'], vendors.standAllocations.length
    ? vendors.standAllocations.map(row => [
      row.companyName, row.stand || 'Not recorded', `${row.standSize}, ${row.areaSqm.toFixed(2)} m2`,
      money(row.quotedAmount), row.invoiceNumber ? `${row.invoiceNumber} (${row.invoiceStatus})` : 'None',
    ])
    : [['No stands were allocated', '', '', '', '']]);
  section('Vendor Invoices', ['Status', 'Count', 'Amount'], [
    ['Issued (outstanding)', String(vendorInvoices.issuedCount), money(vendorInvoices.outstandingAmount)],
    ['Paid', String(vendorInvoices.paidCount), money(vendorInvoices.paidAmount)],
    ['Voided', String(vendorInvoices.voidCount), money(vendorInvoices.voidAmount)],
  ]);
  section('Event Revenue', ['Revenue stream', 'Amount'], [
    ['Ticket revenue', money(revenue.ticketRevenue)],
    ['Paid vendor invoices', money(revenue.paidVendorRevenue)],
    ['Total revenue', money(revenue.totalRevenue)],
  ]);
  section('Notes', ['Information'], [
    ['Ticket payments were simulated; ticket revenue does not reflect real transactions.'],
    ['Budget and event expenses are not recorded in the system, so net profit or loss cannot be determined.'],
    ['Attendance and no-show rates are based on valid issued tickets.'],
  ]);

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 75, 128);
    doc.setFontSize(18);
    doc.text('Final Event Report', 18, 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(82, 107, 133);
    doc.text(`Generated: ${date(report.generatedAt)} (South Africa time)`, 18, 22);
    doc.setFillColor(29, 95, 158);
    doc.rect(18, 26, 174, 1.5, 'F');
    doc.setDrawColor(199, 217, 232);
    doc.line(18, 282, 192, 282);
    doc.text('EVENT MANAGEMENT SYSTEM', 18, 288);
    doc.text(`${page} / ${pageCount}`, 192, 288, { align: 'right' });
  }
  return doc;
}

export function downloadFinalEventReportPdf(report: FinalEventReport) {
  const blob = createFinalEventReportPdf(report).output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${report.event.title.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'event'}-final-report.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
