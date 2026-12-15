import { randomUUID } from 'node:crypto';
import { BookingStatus, EventStatus, PaymentStatus, Prisma, TicketStatus, TicketTypes, TypeOfTickets } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';
import { canCancelBeforeEvent } from '../utils/cancellationDeadline';
import { prisma } from '../lib/prisma';
import { isUuid } from '../middleware/requestValidation';
import {
  notifyAttendeeBookingConfirmed,
  notifyOrganizerBookingCancelled,
} from '../services/notificationService';

import { issueTicketsForBooking } from '../services/ticketService';
import { sendBookingConfirmationOnce } from '../services/bookingConfirmationService';
import { offerNextWaitlist } from '../services/waitlistService';

const MAX_TICKETS_PER_BOOKING = 100;
const MAX_BOOKING_AMOUNT = new Prisma.Decimal('99999999.99');

const bookingInclude = {
  event: { select: { id: true, title: true, category: true, bannerImageUrl: true, startTime: true, endTime: true, venue: true } },
  eventTicketType: { select: { id: true, name: true, price: true } },
  bookingItems: {
    select: {
      id: true,
      ticketTypeId: true,
      ticketTypeName: true,
      quantity: true,
      unitPrice: true,
    },
    orderBy: { createdAt: 'asc' as const },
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
  },
  payment: { select: { amount: true, currency: true, status: true, provider: true, providerReference: true, createdAt: true } },
} satisfies Prisma.BookingInclude;

class CapacityUnavailableError extends Error {}
class EventUnavailableError extends Error {}
class TicketTypeUnavailableError extends Error {}
class BookingAmountLimitError extends Error {}


const ticketTypeEnum = (name: string): TicketTypes => {
  const normalized = name.trim().toUpperCase();
  return normalized === 'VIP' || normalized === 'STAFF' ? normalized : 'GENERAL';
};

const serializeBooking = (booking: Prisma.BookingGetPayload<{ include: typeof bookingInclude }>) => {
  const tickets = booking.tickets.map(({ bookingItem, ...ticket }) => ({
    ...ticket,
    ticketTypeName: bookingItem?.ticketTypeName ?? booking.eventTicketType?.name ?? null,
  }));
  const { bookingItems, ...bookingData } = booking;
  return {
    ...bookingData,
    totalAmount: Number(booking.totalAmount),
    eventTicketType: booking.eventTicketType
      ? { ...booking.eventTicketType, price: Number(booking.eventTicketType.price) }
      : null,
    items: bookingItems.length > 0
      ? bookingItems.map(item => ({
        ticketTypeId: item.ticketTypeId,
        ticketTypeName: item.ticketTypeName,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      }))
      : booking.eventTicketType
        ? [{
          ticketTypeId: booking.eventTicketType.id,
          ticketTypeName: booking.eventTicketType.name,
          quantity: booking.quantity,
          unitPrice: Number(booking.eventTicketType.price),
        }]
        : [],
    tickets,
    ticket: tickets[0] ?? null,
  };
};

const bookingReference = (): string => `BKG-${randomUUID().replace(/-/g, '').toUpperCase()}`;

export const createBooking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ success: false, message: 'A booking request object is required' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const unsupportedField = Object.keys(body).find(field =>
      !['eventId', 'items', 'ticketTypeId', 'ticketType', 'quantity'].includes(field),
    );
    if (unsupportedField) {
      res.status(400).json({
        success: false,
        message: 'The booking request contains unsupported fields',
        errors: [{ field: unsupportedField, message: 'This field cannot be submitted' }],
      });
      return;
    }
    const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
    const hasItems = body.items !== undefined;
    const hasLegacySelection = body.ticketTypeId !== undefined || body.ticketType !== undefined || body.quantity !== undefined;
    const eventItems: Array<{ ticketTypeId?: string; ticketChoice?: string; quantity: number }> = [];
    if (hasItems && hasLegacySelection) {
      res.status(400).json({ success: false, message: 'Use either items or a single ticket selection, not both' });
      return;
    }
    if (hasItems) {
      if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_TICKETS_PER_BOOKING) {
        res.status(400).json({
          success: false,
          message: `Choose between 1 and ${MAX_TICKETS_PER_BOOKING} ticket types`,
          errors: [{ field: 'items', message: 'Must contain at least one valid ticket type' }],
        });
        return;
      }
      for (const rawItem of body.items) {
        if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
          res.status(400).json({ success: false, message: 'Each item must include a ticket type and quantity' });
          return;
        }
        const item = rawItem as Record<string, unknown>;
        if (Object.keys(item).some(key => key !== 'ticketTypeId' && key !== 'quantity') ||
          typeof item.ticketTypeId !== 'string' ||
          !isUuid(item.ticketTypeId.trim()) ||
          !Number.isSafeInteger(item.quantity) ||
          (item.quantity as number) <= 0) {
          res.status(400).json({
            success: false,
            message: 'Each item must include a valid ticket type ID and positive integer quantity',
          });
          return;
        }
        eventItems.push({ ticketTypeId: item.ticketTypeId.trim(), quantity: item.quantity as number });
      }
      if (new Set(eventItems.map(item => item.ticketTypeId)).size !== eventItems.length) {
        res.status(400).json({ success: false, message: 'Each ticket type can only appear once in the order' });
        return;
      }
    } else {
      const explicitTicketTypeId = typeof body.ticketTypeId === 'string' ? body.ticketTypeId.trim() : '';
      const legacyTicketChoice = typeof body.ticketType === 'string' ? body.ticketType.trim() : '';
      const ticketChoice = explicitTicketTypeId || legacyTicketChoice;
      const quantity = body.quantity === undefined ? 1 : body.quantity;
      if (ticketChoice) eventItems.push({
        ...(explicitTicketTypeId ? { ticketTypeId: explicitTicketTypeId } : { ticketChoice }),
        quantity: quantity as number,
      });
    }

    if (!isUuid(eventId)) {
      res.status(400).json({
        success: false,
        message: 'A valid event ID is required',
        errors: [{ field: 'eventId', message: 'Must be a valid UUID' }],
      });
      return;
    }
    if (eventItems.length === 0 || eventItems.some(item => item.ticketTypeId && !isUuid(item.ticketTypeId))) {
      res.status(400).json({
        success: false,
        message: 'A ticket type is required',
        errors: [{ field: 'items', message: 'Include a valid ticket type' }],
      });
      return;
    }
    const totalQuantity = eventItems.reduce((sum, item) => sum + item.quantity, 0);
    if (eventItems.some(item => !Number.isSafeInteger(item.quantity) || item.quantity <= 0) ||
      totalQuantity > MAX_TICKETS_PER_BOOKING) {
      res.status(400).json({
        success: false,
        message: 'Invalid ticket quantity',
        errors: [{
          field: 'items',
          message: `Quantities must total no more than ${MAX_TICKETS_PER_BOOKING} tickets`,
        }],
      });
      return;
    }

    const booking = await prisma.$transaction(async transaction => {
      const now = new Date();
      const event = await transaction.event.findFirst({
        where: {
          id: eventId,
          status: EventStatus.PUBLISHED,
          startTime: { gt: now },
          AND: [
            { OR: [{ registrationOpensAt: null }, { registrationOpensAt: { lte: now } }] },
            { OR: [{ registrationClosesAt: null }, { registrationClosesAt: { gt: now } }] },
          ],
        },
        select: { id: true, title: true, availableCapacity: true },
      });
      if (!event) throw new EventUnavailableError();

      const ticketTypes = await Promise.all(eventItems.map(item => transaction.eventTicketType.findFirst({
        where: item.ticketTypeId
          ? { id: item.ticketTypeId, eventId }
          : {
            eventId,
            OR: [
              { id: item.ticketChoice },
              { name: { equals: item.ticketChoice, mode: 'insensitive' } },
            ],
          },
        select: { id: true, name: true, price: true, availableQuantity: true },
      })));
      if (ticketTypes.some(ticket => !ticket || Number(ticket.price) < 0)) throw new TicketTypeUnavailableError();
      const ticketItems = eventItems.map((item, index) => {
        const ticketType = ticketTypes[index]!;
        return {
          ticketType,
          quantity: item.quantity,
          lineTotal: new Prisma.Decimal(ticketType.price).mul(item.quantity),
        };
      });
      if (event.availableCapacity < totalQuantity ||
        ticketItems.some(item => item.ticketType.availableQuantity < item.quantity)) {
        throw new CapacityUnavailableError();
      }

      const totalAmount = ticketItems.reduce(
        (sum, item) => sum.add(item.lineTotal),
        new Prisma.Decimal(0),
      );
      if (totalAmount.greaterThan(MAX_BOOKING_AMOUNT)) {
        throw new BookingAmountLimitError();
      }
      const isFree = totalAmount.isZero();
      if (isFree) {
        const eventCapacity = await transaction.event.updateMany({
          where: {
            id: eventId,
            status: EventStatus.PUBLISHED,
            availableCapacity: { gte: totalQuantity },
          },
          data: { availableCapacity: { decrement: totalQuantity } },
        });
        if (eventCapacity.count !== 1) throw new CapacityUnavailableError();

        for (const item of ticketItems) {
          const ticketCapacity = await transaction.eventTicketType.updateMany({
            where: {
              id: item.ticketType.id,
              eventId,
              price: item.ticketType.price,
              availableQuantity: { gte: item.quantity },
            },
            data: { availableQuantity: { decrement: item.quantity } },
          });
          if (ticketCapacity.count !== 1) throw new CapacityUnavailableError();
        }
      }

      const createdBooking = await transaction.booking.create({
        data: {
          reference: bookingReference(),
          ticketAccessToken: randomUUID(),
          quantity: totalQuantity,
          totalAmount,
          eventId,
          eventTicketTypeId: ticketItems.length === 1 ? ticketItems[0].ticketType.id : null,
          attendeeId: req.user!.id,
          ticketType: ticketTypeEnum(ticketItems[0].ticketType.name),
          status: isFree ? BookingStatus.CONFIRMED : BookingStatus.PENDING,
          paymentStatus: isFree ? PaymentStatus.NOT_REQUIRED : PaymentStatus.PENDING,
          bookingItems: {
            create: ticketItems.map(item => ({
              ticketTypeId: item.ticketType.id,
              ticketTypeName: item.ticketType.name,
              quantity: item.quantity,
              unitPrice: item.ticketType.price,
            })),
          },
          ...(!isFree
            ? {
              payment: {
                create: {
                  amount: totalAmount,
                  status: PaymentStatus.PENDING,
                  provider: 'SIMULATED',
                },
              },
            }
            : {}),
        },
        include: { bookingItems: true },
      });
      if (isFree) {
        await issueTicketsForBooking(transaction, {
          id: createdBooking.id,
          eventId,
          holderId: req.user!.id,
          quantity: totalQuantity,
          type: TypeOfTickets.FREE,
          items: createdBooking.bookingItems.map(item => ({ id: item.id, quantity: item.quantity })),
        });
        await notifyAttendeeBookingConfirmed(
          transaction,
          req.user!.id,
          event.title,
          createdBooking.reference,
        );
      }

      return transaction.booking.findUniqueOrThrow({
        where: { id: createdBooking.id },
        include: bookingInclude,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (booking.status === BookingStatus.CONFIRMED) {
      try {
        await sendBookingConfirmationOnce(booking.id);
      } catch (emailError) {
        console.error('Attendee booking confirmation email processing failed:', booking.reference, emailError);
      }
    }

    res.status(201).json({
      success: true,
      data: serializeBooking(booking),
      message: booking.paymentStatus === PaymentStatus.PENDING
        ? 'Booking created; payment is pending and ticket capacity is not reserved until payment succeeds.'
        : 'Booking confirmed.',
    });
  } catch (error) {
    if (error instanceof CapacityUnavailableError) {
      res.status(409).json({ success: false, message: 'No tickets remain for this event or ticket type' });
      return;
    }
    if (error instanceof EventUnavailableError) {
      res.status(404).json({ success: false, message: 'Published upcoming event not found' });
      return;
    }
    if (error instanceof TicketTypeUnavailableError) {
      res.status(404).json({ success: false, message: 'Ticket type not found for this event' });
      return;
    }
    if (error instanceof BookingAmountLimitError) {
      res.status(400).json({
        success: false,
        message: 'The booking total exceeds the supported payment amount',
        errors: [{ field: 'quantity', message: 'Reduce the number of tickets' }],
      });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      res.status(409).json({ success: false, message: 'Availability changed; retry the booking' });
      return;
    }
    next(error);
  }
};

export const listMyBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const where = { attendeeId: req.user!.id };
    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.booking.count({ where }),
    ]);
    res.json({
      success: true,
      data: bookings.map(serializeBooking),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

export const cancelBooking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(400).json({ success: false, message: 'A valid booking ID is required' });
      return;
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!reason || reason.length > 500) {
      res.status(400).json({ success: false, message: 'A cancellation reason of up to 500 characters is required' });
      return;
    }

    const result = await prisma.$transaction(async transaction => {
      await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "tickets"
        WHERE "booking_id" = ${id}
        ORDER BY "id"
        FOR UPDATE
      `;
      await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "bookings" WHERE "id" = ${id} FOR UPDATE
      `;
      const booking = await transaction.booking.findFirst({
        where: { id, attendeeId: req.user!.id },
        select: {
          id: true,
          reference: true,
          eventId: true,
          eventTicketTypeId: true,
          quantity: true,
          bookingItems: { select: { ticketTypeId: true, quantity: true } },
          status: true,
          paymentStatus: true,
          cancelledAt: true,
          payment: { select: { provider: true } },
          tickets: { select: { status: true } },
          event: { select: { startTime: true, title: true, organizerId: true } },
        },
      });
      if (!booking) return 'not_found' as const;
      if (booking.status === BookingStatus.CANCELLED) return 'already_cancelled' as const;
      if (!canCancelBeforeEvent(booking.event.startTime, new Date())) return 'deadline_passed' as const;
      if (booking.tickets.some(ticket => ticket.status === TicketStatus.USED)) return 'checked_in' as const;

      const cancelledAt = new Date();

      const abandonedPayment = booking.paymentStatus === PaymentStatus.PENDING
        ? await transaction.payment.updateMany({
          where: {
            bookingId: id,
            status: PaymentStatus.PENDING,
            provider: booking.payment?.provider ?? 'SIMULATED',
          },
          data: {
            status: PaymentStatus.FAILED,
            providerReference: `${booking.payment?.provider ?? 'SIMULATED'}-CANCELLED`,
          },
        })
        : { count: 0 };
      const updated = await transaction.booking.updateMany({
        where: { id, attendeeId: req.user!.id, status: booking.status },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt,
          cancellationReason: reason,
          cancelledById: req.user!.id,
          ...(abandonedPayment.count > 0 ? { paymentStatus: PaymentStatus.FAILED } : {}),
        },
      });
      if (updated.count !== 1) return 'already_cancelled' as const;

      await transaction.ticket.updateMany({
        where: { bookingId: id, status: TicketStatus.ACTIVE },
        data: { status: TicketStatus.CANCELLED },
      });
      const inventoryRelease = booking.status !== BookingStatus.CONFIRMED
        ? []
        : booking.bookingItems.length > 0
          ? booking.bookingItems.map(item => ({ ticketTypeId: item.ticketTypeId, quantity: item.quantity }))
          : [{ ticketTypeId: booking.eventTicketTypeId, quantity: booking.quantity }];
      const releasedQuantity = inventoryRelease.reduce((sum, item) => sum + item.quantity, 0);
      if (releasedQuantity > 0) {
        await transaction.event.updateMany({
          where: { id: booking.eventId },
          data: { availableCapacity: { increment: releasedQuantity } },
        });
        for (const item of inventoryRelease) {
          if (!item.ticketTypeId) continue;
          await transaction.eventTicketType.updateMany({
            where: { id: item.ticketTypeId },
            data: { availableQuantity: { increment: item.quantity } },
          });
        }
      }
      await transaction.auditLog.create({
        data: {
          actorId: req.user!.id,
          affectedUserId: req.user!.id,
          action: 'BOOKING_CANCELLED',
          outcome: 'cancelled',
          metadata: {
            bookingId: booking.id,
            bookingReference: booking.reference,
            eventId: booking.eventId,
            ticketTypeId: booking.eventTicketTypeId,
            attendeeId: req.user!.id,
            previousStatus: booking.status,
            newStatus: BookingStatus.CANCELLED,
            cancellationReason: reason,
            cancelledAt: cancelledAt.toISOString(),
            releasedQuantity,
          },
        },
      });
      await notifyOrganizerBookingCancelled(
        transaction,
        booking.event.organizerId,
        booking.eventId,
        booking.event.title,
        booking.reference,
        reason,
      );
      return {
        kind: 'cancelled' as const,
        booking: await transaction.booking.findUniqueOrThrow({ where: { id }, include: bookingInclude }),
        inventoryRelease: inventoryRelease.map(item => ({
          eventId: booking.eventId,
          ticketTypeId: item.ticketTypeId,
          quantity: item.quantity,
        })),
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (typeof result !== 'string' && result.kind === 'cancelled') {
      for (const release of result.inventoryRelease) {
        if (release.ticketTypeId && release.quantity > 0) {
          await offerNextWaitlist(release.eventId, release.ticketTypeId, release.quantity);
        }
      }
    }

    if (result === 'not_found') {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }
    if (result === 'deadline_passed') {
      res.status(409).json({ success: false, message: 'Bookings must be cancelled at least 7 days before the event starts' });
      return;
    }
    if (result === 'already_cancelled') {
      res.status(409).json({ success: false, message: 'Booking is already cancelled' });
      return;
    }
    if (result === 'checked_in') {
      res.status(409).json({ success: false, message: 'Bookings with checked-in tickets cannot be cancelled' });
      return;
    }
    if (typeof result !== 'string' && result.kind === 'cancelled') {
      res.json({
        success: true,
        data: { ...serializeBooking(result.booking), inventoryRelease: result.inventoryRelease },
        message: 'Booking cancelled. Completed simulated payments are not refunded.',
      });
      return;
    }
    res.json({
      success: true,
      message: 'Booking cancelled.',
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      res.status(409).json({ success: false, message: 'Booking changed; reload and try again' });
      return;
    }
    next(error);
  }
};
