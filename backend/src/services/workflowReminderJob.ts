import { VendorInvoiceStatus, WaitlistStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';

const DAY_MS = 24 * 60 * 60 * 1000;
const POLL_INTERVAL_MS = 5 * 60 * 1000;

export async function sendWorkflowReminders(now = new Date()): Promise<number> {
  const invoiceCutoff = new Date(now.getTime() + 3 * DAY_MS);
  const offerCutoff = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const [invoices, offers] = await Promise.all([
    prisma.vendorInvoice.findMany({
      where: { status: VendorInvoiceStatus.ISSUED, dueAt: { gt: now, lte: invoiceCutoff } },
      select: { id: true },
    }),
    prisma.waitlistEntry.findMany({
      where: { status: WaitlistStatus.OFFERED, expiresAt: { gt: now, lte: offerCutoff } },
      select: { id: true },
    }),
  ]);

  let created = 0;
  for (const candidate of invoices) {
    created += await prisma.$transaction(async transaction => {
      await transaction.$queryRaw`SELECT "id" FROM "vendor_invoices" WHERE "id" = ${candidate.id} FOR UPDATE`;
      const invoice = await transaction.vendorInvoice.findFirst({
        where: {
          id: candidate.id,
          status: VendorInvoiceStatus.ISSUED,
          dueAt: { gt: now, lte: invoiceCutoff },
          application: { is: { status: 'APPROVED' } },
        },
        select: {
          id: true,
          invoiceNumber: true,
          dueAt: true,
          application: { select: { vendorId: true, event: { select: { title: true } } } },
        },
      });
      if (!invoice?.application) return 0;
      const result = await transaction.notification.createMany({
        data: [{
          recipientId: invoice.application.vendorId,
          title: 'Vendor invoice due soon',
          message: `Invoice ${invoice.invoiceNumber} for ${invoice.application.event.title} is due by ${invoice.dueAt.toISOString()}.`,
          link: '/vendor/applications',
          dedupeKey: `invoice-due:${invoice.id}`,
        }],
        skipDuplicates: true,
      });
      return result.count;
    });
  }
  for (const candidate of offers) {
    created += await prisma.$transaction(async transaction => {
      await transaction.$queryRaw`SELECT "id" FROM "waitlist_entries" WHERE "id" = ${candidate.id} FOR UPDATE`;
      const offer = await transaction.waitlistEntry.findFirst({
        where: { id: candidate.id, status: WaitlistStatus.OFFERED, expiresAt: { gt: now, lte: offerCutoff } },
        select: { id: true, attendeeId: true, expiresAt: true, event: { select: { title: true } } },
      });
      if (!offer?.expiresAt) return 0;
      const result = await transaction.notification.createMany({
        data: [{
          recipientId: offer.attendeeId,
          title: 'Waitlist offer expiring',
          message: `Your waitlist offer for ${offer.event.title} expires at ${offer.expiresAt.toISOString()}.`,
          link: '/attendee',
          dedupeKey: `waitlist-expiring:${offer.id}`,
        }],
        skipDuplicates: true,
      });
      return result.count;
    });
  }
  return created;
}

export function startWorkflowReminderJob(): NodeJS.Timeout {
  let running = false;
  const run = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      await sendWorkflowReminders();
    } catch (error) {
      console.error('Workflow reminder job failed:', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      running = false;
    }
  };
  void run();
  const timer = setInterval(() => void run(), POLL_INTERVAL_MS);
  timer.unref();
  return timer;
}
