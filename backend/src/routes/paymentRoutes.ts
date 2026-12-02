import { Router } from 'express';
import {
  getMyPayment,
  getVendorInvoicePayment,
  listMyVendorPayments,
  listOrganizerVendorPayments,
  listMyPayments,
  processSimulatedPayment,
  processVendorInvoicePayment,
} from '../controllers/paymentController';
import { requireAuth, requireRole } from '../middleware/auth';
import {
  validateBodyShape,
  validatePaginationQuery,
  validateUuidParam,
} from '../middleware/requestValidation';

const router = Router();
router.param('bookingId', validateUuidParam);
router.param('invoiceId', validateUuidParam);

router.get('/', requireAuth, requireRole('ATTENDEE'), validatePaginationQuery, listMyPayments);
router.get('/me', requireAuth, requireRole('ATTENDEE'), validatePaginationQuery, listMyPayments);
router.get('/vendor/history', requireAuth, requireRole('VENDOR'), validatePaginationQuery, listMyVendorPayments);
router.get('/organizer/history', requireAuth, requireRole('ORGANIZER'), validatePaginationQuery, listOrganizerVendorPayments);
router.get('/vendor/invoices/:invoiceId', requireAuth, requireRole('VENDOR'), getVendorInvoicePayment);
router.post(
  '/vendor/invoices/:invoiceId/process',
  requireAuth,
  requireRole('VENDOR'),
  validateBodyShape,
  processVendorInvoicePayment,
);
router.get('/:bookingId', requireAuth, requireRole('ATTENDEE'), getMyPayment);
router.post(
  '/:bookingId/process',
  requireAuth,
  requireRole('ATTENDEE'),
  validateBodyShape,
  processSimulatedPayment,
);

export default router;
