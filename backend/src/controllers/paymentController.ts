import { BookingStatus, EventStatus, PaymentStatus, Prisma, TypeOfTickets, VendorInvoiceStatus } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma';
import {
  notifyAttendeeBookingConfirmed,
} from '../services/notificationService';
import { TicketsAlreadyIssuedError, issueTicketsForBooking } from '../services/ticketService';
import { sendBookingConfirmationOnce } from '../services/bookingConfirmationService';

type SimulatedOutcome = 'SUCCESS' | 'FAILED';

const getBookingId = (req: Request): string | null =>
  typeof req.params.bookingId === 'string' ? req.params.bookingId.trim() : null;

type PaymentProcessResult =
  | { kind: 'not_found' }
  | { kind: 'free_booking' }
  | { kind: 'cancelled_booking' }
  | { kind: 'waitlist_offer_expired' }
  | { kind: 'not_pending' }
  | { kind: 'amount_mismatch' }
  | { kind: 'ticket_conflict' }
  | { kind: 'payment_failed'; data: PaymentView; repeated: boolean }
  | { kind: 'capacity_unavailable'; data: PaymentView; repeated: boolean }
  | { kind: 'event_unavailable'; data: PaymentView; repeated: boolean }
  | { kind: 'success'; data: PaymentView; repeated: boolean };

class InventoryClaimConflictError extends Error {}

interface PaymentView {
  booking: {
    reference: string;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    quantity: number;
    totalAmount: number;
    event: { title: string; startTime: Date };
    ticketType: { name: string } | null;
    items: Array<{ ticketTypeName: string; quantity: number; unitPrice: number; total: number }>;
  };
  payment: {
    status: PaymentStatus;
    amount: number;
    currency: string;
    simulated: boolean;
    createdAt: Date | null;
  };
  tickets: Array<{
    id: string;
    referenceNumber: string;
    type: TypeOfTickets;
    status: string;
    issuedAt: Date;
    ticketTypeName: string | null;
  }>;
}

const paymentView = async (
  transaction: Prisma.TransactionClient,
  bookingId: string,
): Promise<PaymentView> => {
  const booking = await transaction.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: {
      reference: true,
      status: true,
      paymentStatus: true,
      quantity: true,
      totalAmount: true,
      event: { select: { title: true, startTime: true } },
      eventTicketType: { select: { id: true, name: true, price: true } },
      bookingItems: {
        select: {
          ticketTypeName: true,
          quantity: true,
          unitPrice: true,
        },
        orderBy: { createdAt: 'asc' },
      },
      payment: {
        select: { status: true, amount: true, currency: true, provider: true, createdAt: true },
      },
      tickets: {
        select: {
          id: true,
          referenceNumber: true,
          type: true,
          status: true,
          issuedAt: true,
          bookingItem: { select: { ticketTypeName: true } },
        },
        orderBy: [{ issuedAt: 'asc' }, { id: 'asc' }],
      },
    },
  });

  return {
    booking: {
      reference: booking.reference,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      quantity: booking.quantity,
      totalAmount: Number(booking.totalAmount),
      event: booking.event,
      ticketType: booking.eventTicketType ? { name: booking.eventTicketType.name } : null,
      items: booking.bookingItems.length > 0
        ? booking.bookingItems.map(item => ({
          ticketTypeName: item.ticketTypeName,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          total: Number(item.unitPrice) * item.quantity,
        }))
        : booking.eventTicketType
          ? [{
            ticketTypeName: booking.eventTicketType.name,
            quantity: booking.quantity,
            unitPrice: Number(booking.eventTicketType.price),
            total: Number(booking.eventTicketType.price) * booking.quantity,
          }]
          : [],
    },
    payment: booking.payment
      ? {
        status: booking.payment.status,
        amount: Number(booking.payment.amount),
        currency: booking.payment.currency,
        simulated: booking.payment.provider === 'SIMULATED',
        createdAt: booking.payment.createdAt,
      }
      : {
        status: PaymentStatus.NOT_REQUIRED,
        amount: 0,
        currency: 'ZAR',
        simulated: false,
        createdAt: null,
      },
    tickets: booking.tickets.map(({ bookingItem, ...ticket }) => ({
      ...ticket,
      ticketTypeName: bookingItem?.ticketTypeName ?? booking.eventTicketType?.name ?? null,
    })),
  };
};

const setFailed = async (
  transaction: Prisma.TransactionClient,
  bookingId: string,
  paymentId: string,
  providerReference: string,
): Promise<void> => {
  const paymentUpdate = await transaction.payment.updateMany({
    where: { id: paymentId, bookingId, status: PaymentStatus.PENDING },
    data: {
      status: PaymentStatus.FAILED,
      provider: 'SIMULATED',
      providerReference,
    },
  });
  const bookingUpdate = await transaction.booking.updateMany({
    where: {
      id: bookingId,
      status: BookingStatus.PENDING,
      paymentStatus: PaymentStatus.PENDING,
    },
    data: { paymentStatus: PaymentStatus.FAILED },
  });
  if (paymentUpdate.count !== 1 || bookingUpdate.count !== 1) {
    throw new Error('Booking payment state changed during simulated processing');
  }
};

const processPaymentTransaction = async (
  bookingId: string,
  attendeeId: string,
  outcome: SimulatedOutcome,
): Promise<PaymentProcessResult> => prisma.$transaction(async transaction => {
  await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "bookings" WHERE "id" = ${bookingId} FOR UPDATE
  `;
  const booking = await transaction.booking.findFirst({
    where: { id: bookingId, attendeeId },
    select: {
      id: true,
      reference: true,
      eventId: true,
      eventTicketTypeId: true,
      eventTicketType: { select: { id: true, name: true, price: true } },
      bookingItems: {
        select: {
          id: true,
          ticketTypeId: true,
          ticketTypeName: true,
          quantity: true,
          unitPrice: true,
        },
        orderBy: { createdAt: 'asc' },
      },
      waitlistEntryId: true,
      attendeeId: true,
      quantity: true,
      totalAmount: true,
      status: true,
      paymentStatus: true,
      payment: {
        select: { id: true, amount: true, status: true, provider: true, providerReference: true },
      },
      tickets: { select: { id: true } },
    },
  });
  if (!booking) return { kind: 'not_found' };
  if (booking.status === BookingStatus.CANCELLED) return { kind: 'cancelled_booking' };
  if (booking.paymentStatus === PaymentStatus.NOT_REQUIRED) return { kind: 'free_booking' };
  if (!booking.payment) return { kind: 'not_pending' };

  await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "payments" WHERE "booking_id" = ${bookingId} FOR UPDATE
  `;
  const payment = await transaction.payment.findUnique({
    where: { id: booking.payment.id },
    select: { id: true, amount: true, status: true, provider: true, providerReference: true },
  });
  if (!payment) return { kind: 'free_booking' };

  if (payment.status === PaymentStatus.PAID &&
    booking.paymentStatus === PaymentStatus.PAID &&
    booking.status === BookingStatus.CONFIRMED) {
    if (outcome !== 'SUCCESS') return { kind: 'not_pending' };
    if (booking.tickets.length !== booking.quantity) return { kind: 'ticket_conflict' };
    return {
      kind: 'success',
      data: await paymentView(transaction, bookingId),
      repeated: true,
    };
  }
  if (payment.status === PaymentStatus.FAILED && booking.paymentStatus === PaymentStatus.FAILED) {
    const previousOutcome = payment.providerReference?.startsWith('SIMULATED-SUCCESS-')
      ? 'SUCCESS'
      : payment.providerReference?.startsWith('SIMULATED-FAILED')
        ? 'FAILED'
        : null;
    if (outcome !== previousOutcome) return { kind: 'not_pending' };
    const data = await paymentView(transaction, bookingId);
    if (payment.providerReference?.includes('CAPACITY-UNAVAILABLE')) {
      return { kind: 'capacity_unavailable', data, repeated: true };
    }
    if (payment.providerReference?.includes('EVENT-UNAVAILABLE')) {
      return { kind: 'event_unavailable', data, repeated: true };
    }
    return { kind: 'payment_failed', data, repeated: true };
  }
  if (booking.status !== BookingStatus.PENDING ||
    booking.paymentStatus !== PaymentStatus.PENDING ||
    payment.status !== PaymentStatus.PENDING ||
    payment.provider !== 'SIMULATED') {
    return { kind: 'not_pending' };
  }

  if (booking.waitlistEntryId) {
    const offer = await transaction.waitlistEntry.findUnique({ where: { id: booking.waitlistEntryId }, select: { status: true, expiresAt: true } });
    if (!offer || offer.status !== 'OFFERED' || !offer.expiresAt || offer.expiresAt <= new Date()) {
      return { kind: 'waitlist_offer_expired' };
    }
  }

  await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "events" WHERE "id" = ${booking.eventId} FOR UPDATE
  `;
  const event = await transaction.event.findUnique({
    where: { id: booking.eventId },
    select: { title: true, status: true, startTime: true, availableCapacity: true },
  });
  if (!event || event.status !== EventStatus.PUBLISHED || event.startTime <= new Date()) {
    await setFailed(transaction, bookingId, payment.id, `SIMULATED-${outcome}-EVENT-UNAVAILABLE`);
    return {
      kind: 'event_unavailable',
      data: await paymentView(transaction, bookingId),
      repeated: false,
    };
  }

  const requestedItems = booking.bookingItems.length > 0
    ? booking.bookingItems
    : booking.eventTicketType
      ? [{
        id: null,
        ticketTypeId: booking.eventTicketTypeId,
        ticketTypeName: booking.eventTicketType.name,
        quantity: booking.quantity,
        unitPrice: booking.eventTicketType.price,
      }]
      : [];
  const ticketTypeIds = requestedItems
    .map(item => item.ticketTypeId)
    .filter((id): id is string => Boolean(id));
  if (requestedItems.length === 0 || ticketTypeIds.length !== requestedItems.length) {
    await setFailed(transaction, bookingId, payment.id, `SIMULATED-${outcome}-TICKET-TYPE-UNAVAILABLE`);
    return {
      kind: 'payment_failed',
      data: await paymentView(transaction, bookingId),
      repeated: false,
    };
  }
  await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "event_ticket_types"
    WHERE "id" IN (${Prisma.join(ticketTypeIds)})
    ORDER BY "id"
    FOR UPDATE
  `;
  const currentTicketTypes = await transaction.eventTicketType.findMany({
    where: { id: { in: ticketTypeIds } },
    select: { id: true, eventId: true, price: true, availableQuantity: true },
  });
  const currentTicketTypesById = new Map(currentTicketTypes.map(ticketType => [ticketType.id, ticketType]));
  const lineItems = requestedItems.map(item => ({
    ...item,
    ticketType: item.ticketTypeId ? currentTicketTypesById.get(item.ticketTypeId) : undefined,
  }));
  if (lineItems.some(item => !item.ticketType ||
    item.ticketType.eventId !== booking.eventId ||
    Number(item.ticketType.price) < 0 ||
    !item.ticketType.price.equals(item.unitPrice))) {
    await setFailed(transaction, bookingId, payment.id, `SIMULATED-${outcome}-TICKET-TYPE-UNAVAILABLE`);
    return {
      kind: 'payment_failed',
      data: await paymentView(transaction, bookingId),
      repeated: false,
    };
  }

  const storedAmount = new Prisma.Decimal(booking.totalAmount);
  const expectedAmount = lineItems.reduce(
    (sum, item) => sum.add(new Prisma.Decimal(item.unitPrice).mul(item.quantity)),
    new Prisma.Decimal(0),
  );
  if (
    storedAmount.lte(0) ||
    !payment.amount.equals(storedAmount) ||
    !expectedAmount.equals(storedAmount)
  ) {
    return { kind: 'amount_mismatch' };
  }
  if (booking.tickets.length > 0) return { kind: 'ticket_conflict' };

  if (outcome === 'FAILED') {
    await setFailed(transaction, bookingId, payment.id, 'SIMULATED-FAILED');
    return {
      kind: 'payment_failed',
      data: await paymentView(transaction, bookingId),
      repeated: false,
    };
  }

  if (!booking.waitlistEntryId && (event.availableCapacity < booking.quantity ||
    lineItems.some(item => item.ticketType!.availableQuantity < item.quantity))) {
    await setFailed(transaction, bookingId, payment.id, 'SIMULATED-SUCCESS-CAPACITY-UNAVAILABLE');
    return {
      kind: 'capacity_unavailable',
      data: await paymentView(transaction, bookingId),
      repeated: false,
    };
  }

  if (!booking.waitlistEntryId) {
    const eventClaim = await transaction.event.updateMany({
      where: { id: booking.eventId, status: EventStatus.PUBLISHED, availableCapacity: { gte: booking.quantity } },
      data: { availableCapacity: { decrement: booking.quantity } },
    });
    if (eventClaim.count !== 1) {
      await setFailed(transaction, bookingId, payment.id, 'SIMULATED-SUCCESS-CAPACITY-UNAVAILABLE');
      return { kind: 'capacity_unavailable', data: await paymentView(transaction, bookingId), repeated: false };
    }
    for (const item of lineItems) {
      const ticketTypeClaim = await transaction.eventTicketType.updateMany({
        where: {
          id: item.ticketType!.id,
          eventId: booking.eventId,
          price: item.unitPrice,
          availableQuantity: { gte: item.quantity },
        },
        data: { availableQuantity: { decrement: item.quantity } },
      });
      if (ticketTypeClaim.count !== 1) throw new InventoryClaimConflictError();
    }
  }

  const paymentUpdate = await transaction.payment.updateMany({
    where: { id: payment.id, bookingId, status: PaymentStatus.PENDING },
    data: {
      status: PaymentStatus.PAID,
      provider: 'SIMULATED',
      providerReference: 'SIMULATED-SUCCESS',
    },
  });
  const bookingUpdate = await transaction.booking.updateMany({
    where: {
      id: bookingId,
      attendeeId,
      status: BookingStatus.PENDING,
      paymentStatus: PaymentStatus.PENDING,
    },
    data: {
      status: BookingStatus.CONFIRMED,
      paymentStatus: PaymentStatus.PAID,
    },
  });
  if (paymentUpdate.count !== 1 || bookingUpdate.count !== 1) {
    throw new Error('Booking payment state changed during simulated processing');
  }
  if (booking.waitlistEntryId) {
    const claimed = await transaction.waitlistEntry.updateMany({
      where: { id: booking.waitlistEntryId, status: 'OFFERED', expiresAt: { gt: new Date() } },
      data: { status: 'CLAIMED', claimedAt: new Date() },
    });
    if (claimed.count !== 1) throw new Error('Waitlist offer expired while payment was being completed');
  }

  await issueTicketsForBooking(transaction, {
    id: bookingId,
    eventId: booking.eventId,
    holderId: attendeeId,
    quantity: booking.quantity,
    type: TypeOfTickets.PAID,
    ...(booking.bookingItems.length > 0
      ? { items: booking.bookingItems.map(item => ({ id: item.id, quantity: item.quantity })) }
      : {}),
  });
  await notifyAttendeeBookingConfirmed(
    transaction,
    attendeeId,
    event.title,
    booking.reference,
  );
  return {
    kind: 'success',
    data: await paymentView(transaction, bookingId),
    repeated: false,
  };
});

export const processSimulatedPayment = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const bookingId = getBookingId(req);
  if (!bookingId) {
    res.status(400).json({ success: false, message: 'A valid booking ID is required' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== 'outcome' ||
    (body.outcome !== 'SUCCESS' && body.outcome !== 'FAILED')) {
    res.status(400).json({
      success: false,
      message: 'Provide only a simulated outcome: SUCCESS or FAILED. Real payment credentials are not accepted.',
      errors: [{ field: 'outcome', message: 'Must be SUCCESS or FAILED' }],
    });
    return;
  }

  try {
    const result = await processPaymentTransaction(
      bookingId,
      req.user!.id,
      body.outcome as SimulatedOutcome,
    );
    if (result.kind === 'success') {
      try {
        await sendBookingConfirmationOnce(bookingId);
      } catch (emailError) {
        console.error('Attendee booking confirmation email processing failed:', bookingId, emailError);
      }
    }
    if (result.kind === 'not_found') {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }
    if (result.kind === 'free_booking') {
      res.status(409).json({ success: false, message: 'This booking does not require payment' });
      return;
    }
    if (result.kind === 'cancelled_booking') {
      res.status(409).json({ success: false, message: 'Cancelled bookings cannot be paid' });
      return;
    }
    if (result.kind === 'waitlist_offer_expired') {
      res.status(409).json({ success: false, message: 'The waitlist offer has expired; this booking can no longer be paid' });
      return;
    }
    if (result.kind === 'not_pending') {
      res.status(409).json({ success: false, message: 'This booking is not awaiting payment' });
      return;
    }
    if (result.kind === 'amount_mismatch') {
      res.status(409).json({ success: false, message: 'Stored payment amount does not match the booking total' });
      return;
    }
    if (result.kind === 'ticket_conflict') {
      res.status(409).json({ success: false, message: 'Ticket state conflicts with the pending payment' });
      return;
    }
    if (result.kind === 'capacity_unavailable') {
      res.status(409).json({
        success: false,
        message: 'Capacity is no longer available; simulated payment was marked failed',
        data: result.data,
      });
      return;
    }
    if (result.kind === 'event_unavailable') {
      res.status(409).json({
        success: false,
        message: 'The event is no longer published; simulated payment was marked failed',
        data: result.data,
      });
      return;
    }
    if (result.kind === 'payment_failed') {
      res.json({
        success: true,
        message: result.repeated ? 'Existing failed simulated payment returned.' : 'Simulated payment failed.',
        data: result.data,
      });
      return;
    }
    res.json({
      success: true,
      message: result.repeated
        ? 'Payment was already processed; existing result returned.'
        : 'Simulated payment succeeded.',
      data: result.data,
    });
  } catch (error) {
    if (error instanceof TicketsAlreadyIssuedError) {
      res.status(409).json({ success: false, message: 'Tickets have already been issued for this booking' });
      return;
    }
    if (error instanceof InventoryClaimConflictError) {
      res.status(409).json({ success: false, message: 'Availability changed while processing; retry to complete payment' });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      res.status(409).json({ success: false, message: 'Payment state changed; retry to retrieve the final result' });
      return;
    }
    next(error);
  }
};

export const getMyPayment = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const bookingId = getBookingId(req);
    if (!bookingId) {
      res.status(400).json({ success: false, message: 'A valid booking ID is required' });
      return;
    }
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, attendeeId: req.user!.id },
      select: { id: true },
    });
    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }

    res.json({
      success: true,
      data: await paymentView(prisma, booking.id),
    });
  } catch (error) {
    next(error);
  }
};

export const listMyPayments = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const where = { booking: { attendeeId: req.user!.id } };
    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        select: {
          amount: true,
          currency: true,
          status: true,
          provider: true,
          createdAt: true,
          booking: {
            select: {
              reference: true,
              status: true,
              paymentStatus: true,
              quantity: true,
              event: { select: { title: true, startTime: true } },
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.payment.count({ where }),
    ]);

    res.json({
      success: true,
      data: payments.map(payment => ({
        booking: payment.booking,
        payment: {
          status: payment.status,
          amount: Number(payment.amount),
          currency: payment.currency,
          simulated: payment.provider === 'SIMULATED',
          createdAt: payment.createdAt,
        },
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

type VendorSimulatedOutcome = 'SUCCESS' | 'FAILED' | 'CANCELLED';

const vendorInvoiceView = async (
  client: Prisma.TransactionClient | typeof prisma,
  invoiceId: string,
  vendorId: string,
) => {
  const invoice = await client.vendorInvoice.findFirst({
    where: {
      id: invoiceId,
      application: { is: { vendorId, status: 'APPROVED' } },
    },
    include: {
      application: {
        select: {
          id: true,
          status: true,
          assignedStand: true,
          requestedStandType: true,
          requestedStandSize: true,
          vendorId: true,
          vendor: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
              email: true,
              organizationName: true,
              vendorProfile: { select: { businessName: true, contactPerson: true, contactEmail: true, contactPhone: true } },
            },
          },
          event: { select: { id: true, title: true, venue: true, date: true, startTime: true, organizerId: true } },
        },
      },
      vendorPayment: true,
    },
  });
  if (!invoice?.application) return null;

  const overdue = invoice.status === VendorInvoiceStatus.ISSUED && invoice.dueAt <= new Date();
  return {
    invoice: {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      amount: Number(invoice.amount),
      taxRate: Number(invoice.taxRate),
      taxAmount: Number(invoice.taxAmount),
      currency: invoice.currency,
      status: overdue ? 'OVERDUE' : invoice.status,
      issuedAt: invoice.issuedAt,
      dueAt: invoice.dueAt,
    },
    event: invoice.application.event,
    application: {
      id: invoice.application.id,
      assignedStand: invoice.application.assignedStand,
      requestedStandType: invoice.application.requestedStandType,
      requestedStandSize: invoice.application.requestedStandSize,
    },
    vendor: invoice.application.vendor,
    payment: invoice.vendorPayment
      ? {
        id: invoice.vendorPayment.id,
        paymentReference: invoice.vendorPayment.paymentReference,
        amount: Number(invoice.vendorPayment.amount),
        currency: invoice.vendorPayment.currency,
        status: overdue && invoice.vendorPayment.status === 'UNPAID' ? 'OVERDUE' : invoice.vendorPayment.status,
        paymentType: invoice.vendorPayment.paymentType,
        transactionDate: invoice.vendorPayment.transactionDate,
        createdAt: invoice.vendorPayment.createdAt,
        updatedAt: invoice.vendorPayment.updatedAt,
      }
      : null,
    simulated: true,
  };
};

const getVendorInvoiceId = (req: Request): string =>
  typeof req.params.invoiceId === 'string' ? req.params.invoiceId.trim() : '';

export const getVendorInvoicePayment = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const invoiceId = getVendorInvoiceId(req);
  if (!invoiceId) {
    res.status(400).json({ success: false, message: 'A valid invoice ID is required' });
    return;
  }
  try {
    const data = await vendorInvoiceView(prisma, invoiceId, req.user!.id);
    if (!data) {
      res.status(404).json({ success: false, message: 'Invoice not found' });
      return;
    }
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const processVendorInvoicePayment = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const invoiceId = getVendorInvoiceId(req);
  const body = req.body as Record<string, unknown>;
  const keys = Object.keys(body ?? {});
  if (
    !invoiceId ||
    keys.length !== 2 ||
    body.confirmed !== true ||
    !['SUCCESS', 'FAILED', 'CANCELLED'].includes(String(body.outcome))
  ) {
    res.status(400).json({
      success: false,
      message: 'Confirm the simulated transaction and provide only outcome: SUCCESS, FAILED or CANCELLED.',
    });
    return;
  }
  const outcome = body.outcome as VendorSimulatedOutcome;

  try {
    const result = await prisma.$transaction(async transaction => {
      await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "vendor_invoices" WHERE "id" = ${invoiceId} FOR UPDATE
      `;
      const invoice = await transaction.vendorInvoice.findFirst({
        where: {
          id: invoiceId,
          application: { is: { vendorId: req.user!.id, status: 'APPROVED' } },
        },
        include: {
          application: { select: { id: true, vendorId: true, status: true } },
          vendorPayment: true,
        },
      });
      if (!invoice?.application) return { kind: 'not_found' as const };
      if (invoice.status === VendorInvoiceStatus.PAID ||
        invoice.vendorPayment?.status === 'PAID') {
        return { kind: 'already_paid' as const };
      }
      if (invoice.status === VendorInvoiceStatus.VOID) {
        return { kind: 'not_eligible' as const };
      }

      const existing = invoice.vendorPayment;
      if (
        existing &&
        ((outcome === 'SUCCESS' && existing.status === 'FAILED') ||
          (outcome === 'FAILED' && existing.status === 'FAILED') ||
          (outcome === 'CANCELLED' && existing.status === 'CANCELLED'))
      ) {
        if (outcome === 'FAILED' || outcome === 'CANCELLED') {
          return { kind: 'repeated' as const, payment: existing };
        }
      }

      const reference = existing?.paymentReference ?? `SIMULATED-VND-${randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`;
      const now = new Date();
      let payment;
      if (existing) {
        payment = await transaction.vendorPayment.update({
          where: { id: existing.id },
          data: {
            status: outcome === 'SUCCESS' ? 'PAID' : outcome === 'FAILED' ? 'FAILED' : 'CANCELLED',
            paymentReference: reference,
            amount: invoice.amount,
            currency: invoice.currency,
            transactionDate: now,
          },
        });
      } else {
        payment = await transaction.vendorPayment.create({
          data: {
            invoiceId: invoice.id,
            vendorId: req.user!.id,
            paymentReference: reference,
            amount: invoice.amount,
            currency: invoice.currency,
            status: outcome === 'SUCCESS' ? 'PAID' : outcome === 'FAILED' ? 'FAILED' : 'CANCELLED',
            paymentType: 'SIMULATED',
            transactionDate: now,
          },
        });
      }

      if (outcome === 'SUCCESS') {
        const invoiceUpdate = await transaction.vendorInvoice.updateMany({
          where: { id: invoice.id, status: { in: [VendorInvoiceStatus.ISSUED, VendorInvoiceStatus.OVERDUE] } },
          data: { status: VendorInvoiceStatus.PAID },
        });
        if (invoiceUpdate.count !== 1) throw new Error('Invoice state changed during simulated vendor payment');
      }
      return { kind: outcome === 'SUCCESS' ? 'success' as const : outcome === 'FAILED' ? 'failed' as const : 'cancelled' as const, payment };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (result.kind === 'not_found') {
      res.status(404).json({ success: false, message: 'Invoice not found or not owned by this vendor' });
      return;
    }
    if (result.kind === 'already_paid') {
      res.status(409).json({ success: false, message: 'This invoice has already been paid' });
      return;
    }
    if (result.kind === 'not_eligible') {
      res.status(409).json({ success: false, message: 'This invoice is not eligible for payment' });
      return;
    }
    if (result.kind === 'repeated') {
      const data = await vendorInvoiceView(prisma, invoiceId, req.user!.id);
      res.json({
        success: true,
        message: 'The existing simulated result was returned; no duplicate transaction was created.',
        data,
      });
      return;
    }
    const data = await vendorInvoiceView(prisma, invoiceId, req.user!.id);
    const message =
      result.kind === 'success' ? 'Simulated vendor payment succeeded.' :
      result.kind === 'failed' ? 'Simulated vendor payment failed.' :
      'Simulated vendor payment was cancelled.';
    res.json({ success: true, message, data });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      res.status(409).json({ success: false, message: 'Invoice changed concurrently; reload and try again' });
      return;
    }
    next(error);
  }
};

export const listMyVendorPayments = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const where = { vendorId: req.user!.id };
    const [payments, total] = await Promise.all([
      prisma.vendorPayment.findMany({
        where,
        include: {
          invoice: {
            include: {
              application: {
                select: {
                  id: true,
                  assignedStand: true,
                  event: { select: { id: true, title: true, venue: true, date: true } },
                },
              },
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.vendorPayment.count({ where }),
    ]);
    res.json({
      success: true,
      data: payments.map(payment => ({
        id: payment.id,
        paymentReference: payment.paymentReference,
        invoiceNumber: payment.invoice.invoiceNumber,
        eventName: payment.invoice.application?.event.title ?? 'Event',
        amount: Number(payment.amount),
        currency: payment.currency,
        status: payment.status,
        paymentType: payment.paymentType,
        transactionDate: payment.transactionDate,
        createdAt: payment.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

export const listOrganizerVendorPayments = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const eventId = typeof req.query.eventId === 'string' ? req.query.eventId : undefined;
    const where = {
      invoice: {
        application: {
          is: {
            event: {
              is: eventId
                ? { id: eventId, organizerId: req.user!.id }
                : { organizerId: req.user!.id },
            },
          },
        },
      },
    };
    const [payments, total] = await Promise.all([
      prisma.vendorPayment.findMany({
        where,
        include: {
          vendor: { select: { id: true, firstname: true, lastname: true, email: true } },
          invoice: {
            include: {
              application: {
                select: {
                  id: true,
                  assignedStand: true,
                  event: { select: { id: true, title: true, venue: true, date: true } },
                },
              },
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.vendorPayment.count({ where }),
    ]);
    res.json({
      success: true,
      data: payments.map(payment => ({
        id: payment.id,
        paymentReference: payment.paymentReference,
        invoiceNumber: payment.invoice.invoiceNumber,
        eventName: payment.invoice.application?.event.title ?? 'Event',
        vendor: payment.vendor,
        amount: Number(payment.amount),
        currency: payment.currency,
        status: payment.status,
        paymentType: payment.paymentType,
        transactionDate: payment.transactionDate,
        createdAt: payment.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};
