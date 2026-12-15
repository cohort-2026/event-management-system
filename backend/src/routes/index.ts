import { Router } from 'express';
import authRoutes         from './authRoutes';
import eventRoutes        from './eventRoutes';
import bookingRoutes      from './bookingRoutes';
import paymentRoutes      from './paymentRoutes';
import vendorRoutes       from './vendorRoutes';
import ticketRoutes       from './ticketRoutes';
import userRoutes         from './userRoutes';
import organizerRoutes    from './organizerRoutes';
import reportRoutes       from './reportRoutes';
import platformAdminRoutes from './platformAdminRoutes';
import notificationRoutes from './notificationRoutes';
import waitlistRoutes from './waitlistRoutes';
import eventCreationProgressRoutes from './eventCreationProgressRoutes';

const router = Router();

router.use('/auth',      authRoutes);
router.use('/events',    eventRoutes);
router.use('/event-creation-progress', eventCreationProgressRoutes);
router.use('/bookings',  bookingRoutes);
router.use('/payments',  paymentRoutes);
router.use('/vendors',   vendorRoutes);
router.use('/tickets',   ticketRoutes);
router.use('/users',     userRoutes);
router.use('/organizer', organizerRoutes);
router.use('/reports',   reportRoutes);
router.use('/platform-admin', platformAdminRoutes);
router.use('/notifications', notificationRoutes);
router.use('/waitlists', waitlistRoutes);

export default router;
