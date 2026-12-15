import { Request, Response, NextFunction } from 'express';
import {
  BookingStatus,
  EventStatus,
  PaymentStatus,
  Prisma,
  TicketStatus,
  VendorApplicationStatus,
  VendorInvoiceStatus,
  WaitlistStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma';
import { completeElapsedEvents } from '../services/eventCompletion';
import { registrationsByWeek } from '../utils/registrationWeeks';

const REPORT_QUERY_KEYS = new Set(['page', 'limit', 'startDate', 'endDate']);

const parseDateFilter = (value: string | undefined): Date | undefined | null => {
  if (value === undefined) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? parsed : null;
};

const countMap = <T extends string>(rows: Array<{ status: T; _count: { _all: number } }>): Map<T, number> =>
  new Map(rows.map(row => [row.status, row._count._all]));

const amountMap = <T extends string>(rows: Array<{ status: T; _count: { _all: number }; _sum: { amount: Prisma.Decimal | null } }>) =>
  new Map(rows.map(row => [row.status, { count: row._count._all, amount: Number(row._sum.amount ?? 0) }]));

const percentage = (numerator: number, denominator: number): number =>
  denominator === 0 ? 0 : Math.round((numerator / denominator) * 10000) / 100;

const paymentStatusSummary = (payments: Map<PaymentStatus, { count: number; amount: number }>) =>
  Object.values(PaymentStatus).map(status => ({
    status,
    count: payments.get(status)?.count ?? 0,
  }));

const bookingPaymentStatusSummary = (
  payments: Map<PaymentStatus, { count: number; amount: number }>,
  bookingPaymentStatuses: Map<PaymentStatus, number>,
) => Object.values(PaymentStatus).map(status => ({
  status,
  count: status === PaymentStatus.NOT_REQUIRED
    ? bookingPaymentStatuses.get(status) ?? 0
    : payments.get(status)?.count ?? 0,
}));

const financialSummary = (
  payments: Map<PaymentStatus, { count: number; amount: number }>,
  notRequiredCount: number,
) => ({
  paymentMode: 'SIMULATED' as const,
  paidCount: payments.get(PaymentStatus.PAID)?.count ?? 0,
  simulatedPaidAmount: payments.get(PaymentStatus.PAID)?.amount ?? 0,
  pendingCount: payments.get(PaymentStatus.PENDING)?.count ?? 0,
  simulatedPendingAmount: payments.get(PaymentStatus.PENDING)?.amount ?? 0,
  failedCount: payments.get(PaymentStatus.FAILED)?.count ?? 0,
  failedAmount: payments.get(PaymentStatus.FAILED)?.amount ?? 0,
  notRequiredBookingCount: notRequiredCount,
  notRequiredAmount: 0,
});

export const getEventReport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (Object.keys(req.query).some(key => !REPORT_QUERY_KEYS.has(key))) {
      res.status(400).json({ success: false, message: 'Unsupported report filter' });
      return;
    }
    const readDateQuery = (key: string): string | undefined | null => {
      const value = req.query[key];
      return value === undefined ? undefined : typeof value === 'string' ? value : null;
    };
    const startDate = parseDateFilter(readDateQuery('startDate') ?? undefined);
    const endDate = parseDateFilter(readDateQuery('endDate') ?? undefined);
    if (startDate === null || endDate === null) {
      res.status(400).json({
        success: false,
        message: 'Dates must use the YYYY-MM-DD format and be valid calendar dates',
      });
      return;
    }
    if (readDateQuery('startDate') === null || readDateQuery('endDate') === null) {
      res.status(400).json({ success: false, message: 'Date filters must be single YYYY-MM-DD values' });
      return;
    }
    if (startDate && endDate && startDate > endDate) {
      res.status(400).json({ success: false, message: 'startDate must be on or before endDate' });
      return;
    }

    const startBoundary = startDate;
    const endBoundary = endDate
      ? new Date(endDate.getTime() + 24 * 60 * 60 * 1000 - 1)
      : undefined;
    const eventWhere: Prisma.EventWhereInput = startBoundary || endBoundary
      ? { createdAt: { ...(startBoundary ? { gte: startBoundary } : {}), ...(endBoundary ? { lte: endBoundary } : {}) } }
      : {};
    const bookingWhere: Prisma.BookingWhereInput = { event: { is: eventWhere } };
    const paymentWhere: Prisma.PaymentWhereInput = { booking: { is: { event: { is: eventWhere } } } };
    const ticketWhere: Prisma.TicketWhereInput = { event: { is: eventWhere } };
    const vendorApplicationWhere: Prisma.VendorApplicationWhereInput = { event: { is: eventWhere } };
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);

    const [
      events,
      totalEvents,
      eventStatusRows,
      categoryRows,
      bookingStatusRows,
      bookingPaymentStatusRows,
      paymentRows,
      ticketsIssued,
      validTickets,
      checkedInTickets,
      vendorApplicationStatusRows,
    ] = await Promise.all([
      prisma.event.findMany({
        where: eventWhere,
        select: {
          id: true,
          title: true,
          category: true,
          status: true,
          date: true,
          startTime: true,
          endTime: true,
          createdAt: true,
          capacity: true,
          availableCapacity: true,
          organizer: { select: { id: true, firstname: true, lastname: true, email: true } },
          _count: { select: { bookings: true, tickets: true, vendorApplications: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.event.count({ where: eventWhere }),
      prisma.event.groupBy({ by: ['status'], where: eventWhere, _count: { _all: true } }),
      prisma.event.groupBy({ by: ['category'], where: eventWhere, _count: { _all: true }, orderBy: { category: 'asc' } }),
      prisma.booking.groupBy({ by: ['status'], where: bookingWhere, _count: { _all: true } }),
      prisma.booking.groupBy({ by: ['paymentStatus'], where: bookingWhere, _count: { _all: true } }),
      prisma.payment.groupBy({
        by: ['status'],
        where: paymentWhere,
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.ticket.count({ where: ticketWhere }),
      prisma.ticket.count({ where: { ...ticketWhere, status: { not: TicketStatus.CANCELLED } } }),
      prisma.ticket.count({ where: { ...ticketWhere, status: TicketStatus.USED } }),
      prisma.vendorApplication.groupBy({
        by: ['status'],
        where: vendorApplicationWhere,
        _count: { _all: true },
      }),
    ]);

    const eventStatuses = countMap(eventStatusRows);
    const bookingStatuses = countMap(bookingStatusRows);
    const bookingPaymentStatuses = new Map(bookingPaymentStatusRows.map(row => [row.paymentStatus, row._count._all]));
    const payments = amountMap(paymentRows);
    const vendorApplicationStatuses = countMap(vendorApplicationStatusRows);
    const notRequiredCount = bookingPaymentStatuses.get(PaymentStatus.NOT_REQUIRED) ?? 0;
    const simulatedFinancials = financialSummary(payments, notRequiredCount);
    const totalBookings = [...bookingStatuses.values()].reduce((total, count) => total + count, 0);

    res.json({
      success: true,
      message: 'Payment figures represent simulated payments only, not real financial transactions.',
      data: {
        events,
        statusCounts: Object.values(EventStatus).map(status => ({
          status,
          count: eventStatuses.get(status) ?? 0,
        })),
        categoryCounts: categoryRows.map(({ category, _count }) => ({ category, count: _count._all })),
        bookingCounts: Object.values(BookingStatus).map(status => ({
          status,
          count: bookingStatuses.get(status) ?? 0,
        })),
        paymentStatusCounts: paymentStatusSummary(payments),
        bookingPaymentStatusCounts: bookingPaymentStatusSummary(payments, bookingPaymentStatuses),
        vendorApplicationCounts: Object.values(VendorApplicationStatus).map(status => ({
          status,
          count: vendorApplicationStatuses.get(status) ?? 0,
        })),
        summary: {
          totalEvents,
          publishedEvents: eventStatuses.get(EventStatus.PUBLISHED) ?? 0,
          draftEvents: eventStatuses.get(EventStatus.DRAFT) ?? 0,
          cancelledEvents: eventStatuses.get(EventStatus.CANCELLED) ?? 0,
          completedEvents: eventStatuses.get(EventStatus.COMPLETED) ?? 0,
          totalBookings,
          confirmedBookings: bookingStatuses.get(BookingStatus.CONFIRMED) ?? 0,
          pendingBookings: bookingStatuses.get(BookingStatus.PENDING) ?? 0,
          cancelledBookings: bookingStatuses.get(BookingStatus.CANCELLED) ?? 0,
          ticketsIssued,
          validTickets,
          checkedInTickets,
          attendancePercentage: percentage(checkedInTickets, validTickets),
        },
        financialSummary: simulatedFinancials,
        paidRevenue: simulatedFinancials.simulatedPaidAmount,
      },
      pagination: { page, limit, pageSize: limit, total: totalEvents, totalPages: Math.ceil(totalEvents / limit) },
    });
  } catch (error) {
    next(error);
  }
};

export const getEventReportById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(400).json({ success: false, message: 'A valid event ID is required' });
      return;
    }

    const event = await prisma.event.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        venue: true,
        date: true,
        startTime: true,
        endTime: true,
        eventType: true,
        bannerImageUrl: true,
        vendorStandsAvailable: true,
        vendorStandRatePerSqm: true,
        capacity: true,
        availableCapacity: true,
        isFree: true,
        price: true,
        status: true,
        createdAt: true,
        organizer: {
          select: { id: true, firstname: true, lastname: true, email: true, organizationName: true },
        },
        ticketTypes: {
          select: { id: true, name: true, description: true, price: true, quantity: true, availableQuantity: true },
          orderBy: { name: 'asc' },
        },
      },
    });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    const [
      bookingStatusRows,
      bookingPaymentStatusRows,
      paymentRows,
      ticketStatusRows,
      vendorApplicationStatusRows,
    ] = await Promise.all([
      prisma.booking.groupBy({ by: ['status'], where: { eventId: id }, _count: { _all: true } }),
      prisma.booking.groupBy({ by: ['paymentStatus'], where: { eventId: id }, _count: { _all: true } }),
      prisma.payment.groupBy({
        by: ['status'],
        where: { booking: { is: { eventId: id } } },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.ticket.groupBy({ by: ['status'], where: { eventId: id }, _count: { _all: true } }),
      prisma.vendorApplication.groupBy({ by: ['status'], where: { eventId: id }, _count: { _all: true } }),
    ]);

    const bookingStatuses = countMap(bookingStatusRows);
    const bookingPaymentStatuses = new Map(bookingPaymentStatusRows.map(row => [row.paymentStatus, row._count._all]));
    const payments = amountMap(paymentRows);
    const ticketStatuses = countMap(ticketStatusRows);
    const vendorApplicationStatuses = countMap(vendorApplicationStatusRows);
    const ticketsIssued = [...ticketStatuses.values()].reduce((total, count) => total + count, 0);
    const checkedInTickets = ticketStatuses.get(TicketStatus.USED) ?? 0;
    const validTickets = ticketsIssued - (ticketStatuses.get(TicketStatus.CANCELLED) ?? 0);
    const notRequiredCount = bookingPaymentStatuses.get(PaymentStatus.NOT_REQUIRED) ?? 0;
    const simulatedFinancials = financialSummary(payments, notRequiredCount);
    const totalBookings = [...bookingStatuses.values()].reduce((total, count) => total + count, 0);

    res.json({
      success: true,
      message: 'Payment figures represent simulated payments only, not real financial transactions.',
      data: {
        event,
        bookingsByStatus: Object.values(BookingStatus).map(status => ({
          status,
          count: bookingStatuses.get(status) ?? 0,
        })),
        bookingPaymentStatusCounts: bookingPaymentStatusSummary(payments, bookingPaymentStatuses),
        paymentsByStatus: Object.values(PaymentStatus).map(status => ({
          status,
          ...(payments.get(status) ?? { count: 0, amount: 0 }),
        })),
        ticketsByStatus: Object.values(TicketStatus).map(status => ({
          status,
          count: ticketStatuses.get(status) ?? 0,
        })),
        vendorApplicationsByStatus: Object.values(VendorApplicationStatus).map(status => ({
          status,
          count: vendorApplicationStatuses.get(status) ?? 0,
        })),
        summary: {
          totalBookings,
          confirmedBookings: bookingStatuses.get(BookingStatus.CONFIRMED) ?? 0,
          pendingBookings: bookingStatuses.get(BookingStatus.PENDING) ?? 0,
          cancelledBookings: bookingStatuses.get(BookingStatus.CANCELLED) ?? 0,
          ticketsIssued,
          validTickets,
          checkedInTickets,
          attendancePercentage: percentage(checkedInTickets, validTickets),
          totalVendorApplications: [...vendorApplicationStatuses.values()].reduce((total, count) => total + count, 0),
        },
        financialSummary: simulatedFinancials,
        paidRevenue: simulatedFinancials.simulatedPaidAmount,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getFinalEventReport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(400).json({ success: false, message: 'A valid event ID is required' });
      return;
    }

    await completeElapsedEvents(new Date(), { organizerId: req.user!.id, id });
    const outcome = await prisma.$transaction(async transaction => {
      const event = await transaction.event.findFirst({
        where: { id, organizerId: req.user!.id },
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          venue: true,
          eventType: true,
          date: true,
          startTime: true,
          endTime: true,
          status: true,
          capacity: true,
          isFree: true,
          price: true,
          vendorStandsAvailable: true,
          vendorStandRatePerSqm: true,
          organizer: { select: { firstname: true, lastname: true, organizationName: true } },
          ticketTypes: { select: { name: true, price: true, quantity: true }, orderBy: { name: 'asc' } },
        },
      });
      if (!event) return { kind: 'not_found' as const };
      if (event.status !== EventStatus.COMPLETED) return { kind: 'not_completed' as const };

      const [bookingRows, ticketRows, paymentRows, applications, checkedInTicketRows, waitlistedAttendees, confirmedBookings] = await Promise.all([
        transaction.booking.groupBy({
          by: ['status'],
          where: { eventId: id },
          _count: { _all: true },
          _sum: { quantity: true, totalAmount: true },
        }),
        transaction.ticket.groupBy({
          by: ['status'],
          where: { eventId: id },
          _count: { _all: true },
        }),
        transaction.payment.groupBy({
          by: ['status'],
          where: { booking: { is: { eventId: id } } },
          _count: { _all: true },
          _sum: { amount: true },
        }),
        transaction.vendorApplication.findMany({
          where: { eventId: id },
          select: {
            id: true,
            companyName: true,
            requestedStandType: true,
            requestedStandSize: true,
            standAreaSqm: true,
            standRatePerSqm: true,
            quotedAmount: true,
            assignedStand: true,
            status: true,
            vendor: { select: { firstname: true, lastname: true, email: true, vendorProfile: { select: { businessName: true } } } },
            invoice: { select: { invoiceNumber: true, amount: true, status: true, issuedAt: true, dueAt: true } },
          },
          orderBy: [{ status: 'asc' }, { companyName: 'asc' }],
        }),
        transaction.ticket.findMany({
          where: { eventId: id, status: TicketStatus.USED, checkedInAt: { not: null } },
          select: { checkedInAt: true },
          orderBy: { checkedInAt: 'asc' },
        }),
        transaction.waitlistEntry.findMany({
          where: { eventId: id, status: { not: WaitlistStatus.CANCELLED } },
          select: { attendeeId: true },
          distinct: ['attendeeId'],
        }),
        transaction.booking.findMany({
          where: { eventId: id, status: BookingStatus.CONFIRMED },
          select: { createdAt: true, quantity: true },
        }),
      ]);

      const bookingCounts = countMap(bookingRows);
      const ticketCounts = countMap(ticketRows);
      const paymentTotals = amountMap(paymentRows);
      const invoiceAmounts: Record<VendorInvoiceStatus, number> = {
        [VendorInvoiceStatus.ISSUED]: 0,
        [VendorInvoiceStatus.PAID]: 0,
        [VendorInvoiceStatus.VOID]: 0,
        [VendorInvoiceStatus.OVERDUE]: 0,
      };
      const invoiceCounts: Record<VendorInvoiceStatus, number> = {
        [VendorInvoiceStatus.ISSUED]: 0,
        [VendorInvoiceStatus.PAID]: 0,
        [VendorInvoiceStatus.VOID]: 0,
        [VendorInvoiceStatus.OVERDUE]: 0,
      };
      for (const application of applications) {
        if (!application.invoice) continue;
        invoiceAmounts[application.invoice.status] += Number(application.invoice.amount);
        invoiceCounts[application.invoice.status] += 1;
      }

      const checkedInAttendees = ticketCounts.get(TicketStatus.USED) ?? 0;
      const noShowAttendees = ticketCounts.get(TicketStatus.ACTIVE) ?? 0;
      const validIssuedTickets = checkedInAttendees + noShowAttendees;
      const ticketRevenue = paymentTotals.get(PaymentStatus.PAID)?.amount ?? 0;
      const paidVendorRevenue = invoiceAmounts.PAID;
      const checkInsByHourMap = new Map<number, number>();
      for (const ticket of checkedInTicketRows) {
        if (!ticket.checkedInAt) continue;
        const hour = Number(new Intl.DateTimeFormat('en-ZA', {
          hour: '2-digit',
          hourCycle: 'h23',
          timeZone: 'Africa/Johannesburg',
        }).format(ticket.checkedInAt));
        checkInsByHourMap.set(hour, (checkInsByHourMap.get(hour) ?? 0) + 1);
      }
      const checkInsByHour = [...checkInsByHourMap.entries()].sort(([left], [right]) => left - right).map(([hour, count]) => ({
        hour,
        label: new Intl.DateTimeFormat('en-ZA', {
          hour: 'numeric',
          hour12: true,
          timeZone: 'Africa/Johannesburg',
        }).format(new Date(Date.UTC(2020, 0, 1, hour))),
        count,
      }));

      return {
        kind: 'report' as const,
        data: {
          generatedAt: new Date(),
          event: {
            ...event,
            price: event.price === null ? null : Number(event.price),
            vendorStandRatePerSqm: Number(event.vendorStandRatePerSqm),
            ticketTypes: event.ticketTypes.map(ticket => ({ ...ticket, price: Number(ticket.price) })),
          },
          attendance: {
            totalTicketCapacity: event.capacity,
            totalBookings: [...bookingCounts.values()].reduce((sum, count) => sum + count, 0),
            totalConfirmedBookings: bookingCounts.get(BookingStatus.CONFIRMED) ?? 0,
            totalRegisteredAttendees: Number(bookingRows.find(row => row.status === BookingStatus.CONFIRMED)?._sum.quantity ?? 0),
            totalCancellations: bookingCounts.get(BookingStatus.CANCELLED) ?? 0,
            totalWaitlistedAttendees: waitlistedAttendees.length,
            waitlistTrackingAvailable: true,
            totalTicketsIssued: validIssuedTickets + (ticketCounts.get(TicketStatus.CANCELLED) ?? 0),
            totalAttendeesCheckedIn: checkedInAttendees,
            totalNoShows: noShowAttendees,
            noShowRate: percentage(noShowAttendees, validIssuedTickets),
            attendanceRate: percentage(checkedInAttendees, validIssuedTickets),
            checkInsByHour,
            registrationsByWeek: registrationsByWeek(confirmedBookings),
          },
          vendors: {
            totalApplications: applications.length,
            approved: applications.filter(application => application.status === VendorApplicationStatus.APPROVED).length,
            pending: applications.filter(application => application.status === VendorApplicationStatus.PENDING_REVIEW).length,
            rejected: applications.filter(application => application.status === VendorApplicationStatus.REJECTED).length,
            standAllocations: applications.filter(application => application.status === VendorApplicationStatus.APPROVED).map(application => ({
              companyName: application.vendor.vendorProfile?.businessName || application.companyName,
              contactName: `${application.vendor.firstname} ${application.vendor.lastname}`,
              email: application.vendor.email,
              stand: application.assignedStand,
              standType: application.requestedStandType,
              standSize: application.requestedStandSize,
              areaSqm: Number(application.standAreaSqm),
              quotedAmount: Number(application.quotedAmount),
              invoiceNumber: application.invoice?.invoiceNumber ?? null,
              invoiceStatus: application.invoice?.status ?? null,
            })),
          },
          vendorInvoices: {
            issuedCount: invoiceCounts.ISSUED + invoiceCounts.OVERDUE,
            issuedAmount: invoiceAmounts.ISSUED + invoiceAmounts.OVERDUE,
            paidCount: invoiceCounts.PAID,
            paidAmount: invoiceAmounts.PAID,
            voidCount: invoiceCounts.VOID,
            voidAmount: invoiceAmounts.VOID,
            outstandingAmount: invoiceAmounts.ISSUED + invoiceAmounts.OVERDUE,
          },
          revenue: {
            ticketRevenue,
            paidVendorRevenue,
            totalRevenue: ticketRevenue + paidVendorRevenue,
            ticketPaymentMode: 'SIMULATED' as const,
          },
        },
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

    if (outcome.kind === 'not_found') {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }
    if (outcome.kind === 'not_completed') {
      res.status(409).json({ success: false, message: 'Final reports are available after event completion' });
      return;
    }
    res.json({ success: true, data: outcome.data });
  } catch (error) {
    next(error);
  }
};
