import { TicketStatus } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import {
  checkInTicketForOrganizer,
  checkInStaffPassForOrganizer,
  isValidQrPayload,
} from '../services/ticketCheckInService';
import { isUuid } from '../middleware/requestValidation';
import type { TicketCheckInResult } from '../services/ticketCheckInService';

const getPagination = (req: Request) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  return { page, limit, skip: (page - 1) * limit };
};

const checkInResponse = (result: TicketCheckInResult, res: Response): void => {
  if (result.kind === 'not_found') {
    res.status(404).json({
      success: false,
      status: 'invalid',
      message: 'Invalid code',
    });
    return;
  }
  if (result.kind === 'already_used') {
    res.status(409).json({
      success: false,
      status: 'already_checked_in',
      attendee: result.ticket.attendee,
      ticketType: result.ticket.ticketType,
      checkedInAt: result.ticket.checkedInAt,
      data: result.ticket,
      message: 'Already checked-in',
    });
    return;
  }
  if (result.kind === 'invalid_ticket') {
    res.status(409).json({ success: false, message: 'This ticket is cancelled or invalid' });
    return;
  }
  if (result.kind === 'invalid_booking') {
    res.status(409).json({
      success: false,
      message: 'The ticket booking is not confirmed or its payment is not successful',
    });
    return;
  }
  if (result.kind === 'payment_not_completed') {
    res.status(409).json({ success: false, message: 'Payment has not been completed for this ticket' });
    return;
  }
  if (result.kind === 'event_not_in_progress') {
    res.status(409).json({ success: false, message: 'Ticket check-in opens 30 minutes before the published event start time and closes when the event ends' });
    return;
  }
  res.status(201).json({
    success: true,
    status: 'checked_in',
    attendee: result.ticket.attendee,
    ticketType: result.ticket.ticketType,
    checkedInAt: result.ticket.checkedInAt,
    message: 'Checked-in',
    data: result.ticket,
  });
};

const getCheckInEventId = (req: Request, res: Response): string | undefined | null => {
  const eventId = req.query.eventId;
  if (eventId === undefined) return undefined;
  if (typeof eventId !== 'string' || !isUuid(eventId)) {
    res.status(400).json({ success: false, message: 'A valid event ID is required' });
    return null;
  }
  return eventId;
};

export const searchEventStaffPasses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const eventId = typeof req.params.id === 'string' ? req.params.id : '';
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!isUuid(eventId) || !query || query.length > 120) {
    res.status(400).json({ success: false, message: 'A valid event ID and search term of 1 to 120 characters are required' });
    return;
  }
  try {
    const event = await prisma.event.findFirst({
      where: { id: eventId, organizerId: req.user!.id },
      select: { id: true },
    });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }
    const staff = await prisma.vendorStaffMember.findMany({
      where: {
        application: {
          is: {
            eventId,
            status: 'APPROVED',
            invoice: { is: { status: 'PAID' } },
            event: { is: { organizerId: req.user!.id } },
          },
        },
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { entryPassId: { contains: query, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, entryPassId: true, checkedInAt: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 10,
    });
    res.json({ success: true, data: staff });
  } catch (error) {
    next(error);
  }
};

export const listMyTickets = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const pagination = getPagination(req);
    const where = { holderId: req.user!.id };
    const [tickets, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        select: {
          id: true,
          referenceNumber: true,
          bookingId: true,
          holderId: true,
          type: true,
          status: true,
          eventId: true,
          issuedAt: true,
          checkedInAt: true,
          bookingItem: { select: { ticketTypeName: true } },
          event: {
            select: { id: true, title: true, date: true, startTime: true, endTime: true, venue: true, bannerImageUrl: true },
          },
          booking: {
            select: {
              reference: true,
              status: true,
              paymentStatus: true,
              eventTicketType: { select: { name: true } },
            },
          },
        },
        orderBy: [{ issuedAt: 'desc' }, { id: 'asc' }],
        skip: pagination.skip,
        take: pagination.limit,
      }),
      prisma.ticket.count({ where }),
    ]);

    res.json({
      success: true,
      data: tickets.map(ticket => ({
        ...ticket,
        ticketType: ticket.bookingItem?.ticketTypeName ?? ticket.booking.eventTicketType?.name ?? ticket.type,
        ticketTypeName: ticket.bookingItem?.ticketTypeName ?? ticket.booking.eventTicketType?.name ?? null,
        bookingReference: ticket.booking.reference,
        checkedIn: ticket.status === TicketStatus.USED,
        checkInStatus: ticket.status === TicketStatus.USED
          ? 'CHECKED_IN'
          : ticket.status === TicketStatus.CANCELLED
            ? 'CANCELLED'
            : 'NOT_CHECKED_IN',
      })),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getTicket = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(400).json({ success: false, message: 'A valid ticket ID is required' });
      return;
    }
    const ticket = await prisma.ticket.findUnique({
      where: { id },
      select: {
        id: true,
        referenceNumber: true,
        qrPayload: true,
        bookingId: true,
        holderId: true,
        type: true,
        status: true,
        eventId: true,
        issuedAt: true,
        checkedInAt: true,
        bookingItem: { select: { ticketTypeName: true } },
        event: {
          select: {
            id: true,
            title: true,
            description: true,
            date: true,
            startTime: true,
            endTime: true,
            venue: true,
            meetingDetails: true,
            bannerImageUrl: true,
            organizerId: true,
          },
        },
        booking: {
          select: {
            reference: true,
            status: true,
            paymentStatus: true,
            eventTicketType: { select: { name: true } },
          },
        },
      },
    });
    const isAttendeeOwner = req.user!.role === 'ATTENDEE' && ticket?.holderId === req.user!.id;
    const isOrganizerOwner = req.user!.role === 'ORGANIZER' &&
      ticket?.event.organizerId === req.user!.id;
    if (!ticket || (!isAttendeeOwner && !isOrganizerOwner)) {
      res.status(404).json({ success: false, message: 'Ticket not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        id: ticket.id,
        referenceNumber: ticket.referenceNumber,
        ...(isAttendeeOwner ? { qrPayload: ticket.qrPayload, holderId: ticket.holderId } : {}),
        bookingId: ticket.bookingId,
        bookingReference: ticket.booking.reference,
        bookingStatus: ticket.booking.status,
        paymentStatus: ticket.booking.paymentStatus,
        type: ticket.type,
        ticketType: ticket.bookingItem?.ticketTypeName ?? ticket.booking.eventTicketType?.name ?? ticket.type,
        ticketTypeName: ticket.bookingItem?.ticketTypeName ?? ticket.booking.eventTicketType?.name ?? null,
        status: ticket.status,
        issuedAt: ticket.issuedAt,
        checkedInAt: ticket.checkedInAt,
        checkedIn: ticket.status === TicketStatus.USED,
        eventId: ticket.eventId,
        event: {
          id: ticket.event.id,
          title: ticket.event.title,
          description: ticket.event.description,
          date: ticket.event.date,
          startTime: ticket.event.startTime,
          endTime: ticket.event.endTime,
          venue: ticket.event.venue,
          meetingDetails: ticket.event.meetingDetails,
          bannerImageUrl: ticket.event.bannerImageUrl,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getTicketsByAccessToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const token = typeof req.params.token === 'string' ? req.params.token.trim() : '';
    if (!/^[0-9a-f-]{36}$/i.test(token)) {
      res.status(404).json({ success: false, message: 'Ticket link not found' });
      return;
    }

    const booking = await prisma.booking.findUnique({
      where: { ticketAccessToken: token },
      select: {
        reference: true,
        status: true,
        paymentStatus: true,
        event: { select: { title: true, startTime: true, endTime: true, venue: true } },
        eventTicketType: { select: { name: true } },
        tickets: {
          select: {
            id: true,
            referenceNumber: true,
            qrPayload: true,
            type: true,
            status: true,
            bookingItem: { select: { ticketTypeName: true } },
          },
          orderBy: [{ issuedAt: 'asc' }, { id: 'asc' }],
        },
      },
    });

    if (!booking || booking.status !== 'CONFIRMED' ||
      !['PAID', 'NOT_REQUIRED'].includes(booking.paymentStatus) || booking.tickets.length === 0) {
      res.status(404).json({ success: false, message: 'Ticket link not found' });
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        ...booking,
        tickets: booking.tickets.map(({ bookingItem, ...ticket }) => ({
          ...ticket,
          ticketTypeName: bookingItem?.ticketTypeName ?? booking.eventTicketType?.name ?? null,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const checkInTicket = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(400).json({ success: false, message: 'A valid ticket ID is required' });
      return;
    }
    const eventId = getCheckInEventId(req, res);
    if (eventId === null) return;
    checkInResponse(
      await checkInTicketForOrganizer({ ticketId: id }, req.user!.id, eventId),
      res,
    );
  } catch (error) {
    next(error);
  }
};

export const scanTicketQr = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const body = req.body as Record<string, unknown>;
  const keys = Object.keys(body);
  const qrPayload = typeof body.qrPayload === 'string' ? body.qrPayload.trim() : '';
  if (
    keys.length !== 1 ||
    keys[0] !== 'qrPayload' ||
    !isValidQrPayload(qrPayload)
  ) {
    res.status(400).json({
      success: false,
      status: 'invalid',
      message: 'Provide only a valid QR payload',
      errors: [{ field: 'qrPayload', message: 'Must contain 1 to 128 alphanumeric, underscore, or hyphen characters' }],
    });
    return;
  }

  try {
    const eventId = getCheckInEventId(req, res);
    if (eventId === null) return;
    const ticketResult = await checkInTicketForOrganizer({ qrPayload }, req.user!.id, eventId);
    const result = ticketResult.kind === 'not_found'
      ? await checkInStaffPassForOrganizer(qrPayload, req.user!.id, eventId)
      : ticketResult;
    checkInResponse(result, res);
  } catch (error) {
    next(error);
  }
};
