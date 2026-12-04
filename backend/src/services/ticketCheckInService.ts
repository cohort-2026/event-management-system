import {
  BookingStatus,
  EventStatus,
  PaymentStatus,
  TicketStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma';

export type TicketCheckInResult =
  | { kind: 'not_found' }
  | {
    kind: 'already_used';
    ticket: {
      id: string;
      referenceNumber: string;
      status: TicketStatus;
      checkedInAt: Date | null;
      ticketType: string;
      attendee: { firstname: string; lastname: string };
      event: { title: string };
    };
  }
  | { kind: 'invalid_ticket' }
  | { kind: 'invalid_booking' }
  | { kind: 'payment_not_completed' }
  | { kind: 'event_not_in_progress' }
  | {
    kind: 'checked_in';
    ticket: {
      id: string;
      referenceNumber: string;
      status: TicketStatus;
      checkedInAt: Date;
      ticketType: string;
      attendee: { firstname: string; lastname: string };
      event: { title: string };
    };
  };

type TicketLookup = { ticketId: string; qrPayload?: never } | { qrPayload: string; ticketId?: never };

export const checkInTicketForOrganizer = async (
  lookup: TicketLookup,
  organizerId: string,
  expectedEventId?: string,
): Promise<TicketCheckInResult> => prisma.$transaction(async transaction => {
  const rows = 'ticketId' in lookup
    ? await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "tickets" WHERE "id" = ${lookup.ticketId} FOR UPDATE
    `
    : await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "tickets"
      WHERE "qr_payload" = ${lookup.qrPayload} OR "reference_number" = ${lookup.qrPayload}
      FOR UPDATE
    `;
  const ticketId = rows[0]?.id;
  if (!ticketId) return { kind: 'not_found' };

  const identity = await transaction.ticket.findUnique({
    where: { id: ticketId },
    select: {
      bookingId: true,
      eventId: true,
      event: { select: { organizerId: true } },
    },
  });
  if (!identity || identity.event.organizerId !== organizerId) return { kind: 'not_found' };
  if (expectedEventId && identity.eventId !== expectedEventId) return { kind: 'not_found' };

  await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "bookings" WHERE "id" = ${identity.bookingId} FOR UPDATE
  `;
  await transaction.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "events" WHERE "id" = ${identity.eventId} FOR UPDATE
  `;

  const ticket = await transaction.ticket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      referenceNumber: true,
      eventId: true,
      holderId: true,
      status: true,
      checkedInAt: true,
      holder: { select: { firstname: true, lastname: true } },
      event: {
        select: {
          title: true,
          status: true,
          startTime: true,
          endTime: true,
          organizerId: true,
        },
      },
      booking: {
        select: {
          ticketType: true,
          eventTicketType: { select: { name: true } },
          eventId: true,
          attendeeId: true,
          status: true,
          paymentStatus: true,
          payment: { select: { status: true } },
        },
      },
    },
  });
  if (!ticket || ticket.event.organizerId !== organizerId) return { kind: 'not_found' };
  const checkInTicketDetails = {
    id: ticket.id,
    referenceNumber: ticket.referenceNumber,
    status: TicketStatus.USED,
    checkedInAt: ticket.checkedInAt,
    ticketType: ticket.booking.eventTicketType?.name ?? ticket.booking.ticketType,
    attendee: ticket.holder,
    event: { title: ticket.event.title },
  };
  if (ticket.status === TicketStatus.USED) {
    return { kind: 'already_used', ticket: checkInTicketDetails };
  }
  if (ticket.status !== TicketStatus.ACTIVE || ticket.checkedInAt !== null) {
    return { kind: 'invalid_ticket' };
  }
  if (
    ticket.booking.eventId !== ticket.eventId ||
    ticket.booking.attendeeId !== ticket.holderId ||
    ticket.booking.status !== BookingStatus.CONFIRMED
  ) {
    return { kind: 'invalid_booking' };
  }
  if (
    ticket.booking.paymentStatus !== PaymentStatus.NOT_REQUIRED &&
    (ticket.booking.paymentStatus !== PaymentStatus.PAID ||
      ticket.booking.payment?.status !== PaymentStatus.PAID)
  ) return { kind: 'payment_not_completed' };
  const now = new Date();
  const checkInOpensAt = new Date(ticket.event.startTime.getTime() - 30 * 60 * 1000);
  if (
    ticket.event.status !== EventStatus.PUBLISHED ||
    checkInOpensAt > now ||
    ticket.event.endTime < now
  ) {
    return { kind: 'event_not_in_progress' };
  }

  const updated = await transaction.ticket.updateMany({
    where: {
      id: ticket.id,
      status: TicketStatus.ACTIVE,
      checkedInAt: null,
    },
    data: {
      status: TicketStatus.USED,
      checkedInAt: now,
      checkedInById: organizerId,
    },
  });
  if (updated.count !== 1) {
    const alreadyCheckedIn = await transaction.ticket.findUnique({
      where: { id: ticket.id },
      select: { checkedInAt: true },
    });
    return {
      kind: 'already_used',
      ticket: { ...checkInTicketDetails, checkedInAt: alreadyCheckedIn?.checkedInAt ?? ticket.checkedInAt },
    };
  }

  return {
    kind: 'checked_in',
    ticket: {
      ...checkInTicketDetails,
      checkedInAt: now,
    },
  };
});

export const isValidQrPayload = (value: string): boolean =>
  value.length <= 128 && /^[A-Za-z0-9_-]+$/.test(value);
