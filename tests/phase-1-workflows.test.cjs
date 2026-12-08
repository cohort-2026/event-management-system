const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');
const schema = read('backend', 'prisma', 'schema.prisma');
const roleMigration = read(
  'backend',
  'prisma',
  'migrations',
  '20261109000000_simplify_roles_and_event_statuses',
  'migration.sql',
);
const bookingMigration = read(
  'backend',
  'prisma',
  'migrations',
  '20261112100000_link_bookings_to_event_ticket_types',
  'migration.sql',
);
const bookingCapacityMigration = read(
  'backend',
  'prisma',
  'migrations',
  '20261113130000_booking_quantities_and_ticket_qr',
  'migration.sql',
);
const vendorProfileMigration = read(
  'backend',
  'prisma',
  'migrations',
  '20261113152000_add_vendor_profile_and_document_review_fields',
  'migration.sql',
);
const authController = read('backend', 'src', 'controllers', 'authController.ts');
const authRoutes = read('backend', 'src', 'routes', 'authRoutes.ts');
const authMiddleware = read('backend', 'src', 'middleware', 'auth.ts');
const eventRoutes = read('backend', 'src', 'routes', 'eventRoutes.ts');
const eventController = read('backend', 'src', 'controllers', 'eventController.ts');
const ticketRoutes = read('backend', 'src', 'routes', 'ticketRoutes.ts');
const ticketController = read('backend', 'src', 'controllers', 'ticketController.ts');
const ticketCheckInService = read('backend', 'src', 'services', 'ticketCheckInService.ts');
const paymentRoutes = read('backend', 'src', 'routes', 'paymentRoutes.ts');
const paymentController = read('backend', 'src', 'controllers', 'paymentController.ts');
const ticketService = read('backend', 'src', 'services', 'ticketService.ts');
const organizerRoutes = read('backend', 'src', 'routes', 'userRoutes.ts');
const userController = read('backend', 'src', 'controllers', 'userController.ts');
const organizerController = read('backend', 'src', 'controllers', 'organizerController.ts');
const reportRoutes = read('backend', 'src', 'routes', 'reportRoutes.ts');
const reportController = read('backend', 'src', 'controllers', 'reportController.ts');
const notificationRoutes = read('backend', 'src', 'routes', 'notificationRoutes.ts');
const notificationBell = read('frontend', 'src', 'components', 'layout', 'NotificationBell.tsx');
const organizerNotificationsLink = read('frontend', 'src', 'components', 'layout', 'OrganizerNotificationsLink.tsx');
const adminNotificationsPage = read('frontend', 'src', 'pages', 'admin', 'AdminNotifications.tsx');
const vendorRoutes = read('backend', 'src', 'routes', 'vendorRoutes.ts');
const frontendRoles = read('frontend', 'src', 'types', 'user.ts');
const frontendRegistration = read('frontend', 'src', 'pages', 'auth', 'Register.tsx');
const frontendApp = read('frontend', 'src', 'App.tsx');
const adminDashboard = read('frontend', 'src', 'pages', 'admin', 'AdminDashboard.tsx');
const adminUserAccounts = read('frontend', 'src', 'pages', 'admin', 'UserAccounts.tsx');
const adminLayout = read('frontend', 'src', 'components', 'layout', 'AdminLayout.tsx');
const adminUserService = read('frontend', 'src', 'services', 'userService.ts');
const adminVendorQueue = read('frontend', 'src', 'pages', 'admin', 'VendorProfileApprovalQueue.tsx');
const protectedRoute = read('frontend', 'src', 'components', 'layout', 'ProtectedRoute.tsx');
const organizerCheckInPage = read('frontend', 'src', 'pages', 'organizer', 'CheckIn.tsx');
const frontendTicketService = read('frontend', 'src', 'services', 'ticketService.ts');
const attendeeTicketsPage = read('frontend', 'src', 'pages', 'attendee', 'AttendeeTickets.tsx');
const attendeeTicketPage = read('frontend', 'src', 'pages', 'attendee', 'AttendeeTicket.tsx');
const frontendEventService = read('frontend', 'src', 'services', 'eventService.ts');

function enumValues(source, name) {
  const match = source.match(new RegExp(`enum ${name}\\s*\\{([^}]*)\\}`));
  assert.ok(match, `Prisma enum ${name} is present`);
  return match[1].trim().split(/\s+/);
}

test('Prisma schema defines exactly four roles and four event lifecycle states', () => {
  assert.deepEqual(enumValues(schema, 'Role'), ['ATTENDEE', 'VENDOR', 'ORGANIZER', 'ADMIN']);
  assert.deepEqual(enumValues(schema, 'EventStatus'), ['DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED']);
});

test('legacy-role migration remaps values and rebuilds enums without deleting records', () => {
  assert.match(roleMigration, /SET "role" = 'ADMIN'::"Role"[\s\S]*'PLATFORM_ADMIN'::"Role"[\s\S]*'MANAGEMENT'::"Role"/);
  assert.match(roleMigration, /SET "status" = 'DRAFT'::"EventStatus"[\s\S]*'PENDING_APPROVAL'::"EventStatus"[\s\S]*'REJECTED'::"EventStatus"/);
  assert.match(roleMigration, /ALTER TABLE "users"\s+ALTER COLUMN "role" TYPE "Role"/);
  assert.match(roleMigration, /ALTER TABLE "events"\s+ALTER COLUMN "status" TYPE "EventStatus"/);
  assert.doesNotMatch(roleMigration, /\b(DELETE\s+FROM|TRUNCATE|DROP\s+TABLE)\b/i);
});

test('ticket-type link migration is additive and preserves existing bookings', () => {
  assert.match(bookingMigration, /ADD COLUMN "event_ticket_type_id" TEXT/);
  assert.match(bookingMigration, /FOREIGN KEY \("event_ticket_type_id"\) REFERENCES "event_ticket_types"\("id"\)/);
  assert.match(bookingMigration, /ON DELETE SET NULL/);
  assert.doesNotMatch(bookingMigration, /\b(DELETE\s+FROM|TRUNCATE|DROP\s+TABLE)\b/i);
  assert.match(schema, /eventTicketTypeId\s+String\?\s+@map\("event_ticket_type_id"\)/);
});

test('booking capacity migration backfills records and permits multiple tickets per booking', () => {
  assert.match(schema, /reference\s+String\s+@unique/);
  assert.match(schema, /quantity\s+Int\s+@default\(1\)/);
  assert.match(schema, /totalAmount\s+Decimal[\s\S]*@map\("total_amount"\)/);
  assert.match(schema, /tickets\s+Ticket\[\]/);
  assert.match(schema, /qrPayload\s+String\s+@unique/);
  assert.match(bookingCapacityMigration, /UPDATE "bookings"[\s\S]*"quantity" = GREATEST/);
  assert.match(bookingCapacityMigration, /"total_amount" = COALESCE/);
  assert.match(bookingCapacityMigration, /UPDATE "tickets"[\s\S]*"qr_payload" = 'QR-' \|\| "reference_number"/);
  assert.match(bookingCapacityMigration, /DROP INDEX "tickets_booking_id_key"/);
  assert.doesNotMatch(bookingCapacityMigration, /\b(DELETE\s+FROM|TRUNCATE|DROP\s+TABLE)\b/i);
});

test('simulated payment routes enforce attendee ownership and use transactional ticket issuance', () => {
  assert.match(paymentRoutes, /router\.post\([\s\S]*requireAuth[\s\S]*requireRole\('ATTENDEE'\)[\s\S]*processSimulatedPayment/);
  assert.match(paymentRoutes, /router\.get\('\/:bookingId'/);
  assert.match(paymentController, /body\.outcome !== 'SUCCESS' && body\.outcome !== 'FAILED'/);
  assert.match(paymentController, /Object\.keys\(body\)/);
  assert.match(paymentController, /FOR UPDATE/);
  assert.match(paymentController, /availableCapacity:\s*\{\s*gte:\s*booking\.quantity\s*\}/);
  assert.match(paymentController, /availableQuantity:\s*\{\s*gte:\s*booking\.quantity\s*\}/);
  assert.match(paymentController, /issueTicketsForBooking/);
  assert.match(ticketService, /existingCount > 0/);
  assert.match(ticketService, /transaction\.ticket\.createMany/);
  assert.match(paymentController, /providerReference:\s*'SIMULATED-SUCCESS'/);
  assert.doesNotMatch(paymentController, /cardNumber|cvv|bankingPassword/i);
});

test('public registration excludes Admin in both backend validation and frontend types', () => {
  const roles = authController.match(/REGISTRATION_ROLES\s*=\s*\[([^\]]+)\]/)?.[1] ?? '';
  assert.match(roles, /ATTENDEE[\s\S]*VENDOR[\s\S]*ORGANIZER/);
  assert.doesNotMatch(roles, /ADMIN/);
  assert.match(frontendRoles, /RegistrationRole\s*=\s*Extract<UserRole,\s*'ATTENDEE'\s*\|\s*'VENDOR'\s*\|\s*'ORGANIZER'>/);
  assert.match(frontendRoles, /role:\s*RegistrationRole/);
  assert.match(frontendRegistration, /role:\s*'' as RegistrationRole/);
  assert.match(authRoutes, /router\.post\('\/register',\s*(?:\w+,\s*)*register\)/);
});

test('login and protected requests use cookie JWT authentication and active database roles', () => {
  assert.match(authRoutes, /router\.post\('\/login',\s*(?:\w+,\s*)*login\)/);
  assert.match(authController, /bcrypt\.compare\(password,\s*passwordHash\)/);
  assert.match(authController, /jwt\.sign\([\s\S]*user\.role/);
  assert.match(authMiddleware, /if \(!token\)[\s\S]*res\.status\(401\)/);
  assert.match(authMiddleware, /jwt\.verify\(token,\s*config\.jwtSecret(?:,\s*\{[^}]*\})?\)/);
  assert.match(authMiddleware, /role:\s*user\.role/);
});

test('admin profile decisions are admin-only and unapproved profiles are restricted', () => {
  assert.match(organizerRoutes, /\/organizers\/:id\/approve-profile',\s+requireAuth,\s+requireRole\('ADMIN'\)/);
  assert.match(organizerRoutes, /\/organizers\/:id\/reject-profile',\s+requireAuth,\s+requireRole\('ADMIN'\)/);
  assert.match(vendorRoutes, /\/admin\/profiles\/:id\/approve',\s*requireAuth,\s*requireRole\('ADMIN'\)/);
  assert.match(vendorRoutes, /\/admin\/profiles\/:id\/reject',\s*requireAuth,\s*requireRole\('ADMIN'\)/);
  assert.match(authMiddleware, /profile\?\.status !== VendorProfileStatus\.APPROVED/);
  assert.match(authMiddleware, /Vendor profile approval is required/);
  assert.match(authMiddleware, /ProfileApprovalStatus\.APPROVED/);
});

test('vendor profiles, documents and applications use separate admin and organizer review workflows', () => {
  assert.match(schema, /enum VendorDocumentStatus\s*\{\s*PENDING_REVIEW\s+APPROVED\s+REJECTED/s);
  assert.match(vendorProfileMigration, /ADD COLUMN "business_type"/);
  assert.match(vendorProfileMigration, /ADD COLUMN "business_address"/);
  assert.doesNotMatch(vendorProfileMigration, /\b(DELETE\s+FROM|TRUNCATE|DROP\s+TABLE)\b/i);
  assert.match(vendorRoutes, /router\.get\('\/me', requireAuth, requireRole\('VENDOR'\), getVendorProfile\)/);
  assert.match(vendorRoutes, /router\.get\('\/applications\/me'/);
  assert.match(vendorRoutes, /router\.get\('\/events'/);
  assert.match(vendorRoutes, /router\.get\('\/invoices'/);
  assert.match(vendorRoutes, /router\.patch\('\/staff\/:id'/);
  assert.match(vendorRoutes, /router\.delete\('\/staff\/:id'/);
  assert.match(vendorRoutes, /SELECT "id" FROM "events" WHERE "id" = \$\{application\.event\.id\} FOR UPDATE/);
  assert.match(vendorRoutes, /vendorProfile\?\.status !== VendorProfileStatus\.APPROVED/);
  assert.match(vendorRoutes, /data: \{ isActive: false \}/);
  assert.match(vendorRoutes, /Vendor access deactivated; profile and related records were preserved/);
  assert.match(eventController, /paginationMeta\(pagination, total\)/);
});

test('admin user management protects active administrator access and preserves user history', () => {
  assert.match(organizerRoutes, /router\.get\('\/',\s+requireAuth,\s+requireRole\('ADMIN'\),\s+listUsers\)/);
  assert.match(organizerRoutes, /router\.get\('\/:id',\s+requireAuth,\s+requireRole\('ADMIN'\),\s+getUser\)/);
  assert.match(organizerRoutes, /router\.patch\('\/:id\/role',\s+requireAuth,\s+requireRole\('ADMIN'\),\s+updateUserRole\)/);
  assert.match(organizerRoutes, /router\.patch\('\/:id\/deactivate',\s+requireAuth,\s+requireRole\('ADMIN'\),\s+deactivateUser\)/);
  assert.match(organizerRoutes, /router\.patch\('\/:id\/activate',\s+requireAuth,\s+requireRole\('ADMIN'\),\s+activateUser\)/);
  assert.match(userController, /Object\.values\(Role\)/);
  assert.match(userController, /lockActiveAdmins/);
  assert.match(userController, /The last active administrator cannot be (?:demoted|deactivated)/);
  assert.match(userController, /USER_ROLE_UPDATED/);
  assert.match(userController, /USER_ACCOUNT_(?:ACTIVATED|DEACTIVATED)/);
  assert.doesNotMatch(userController.match(/const USER_SAFE_SELECT = \{([\s\S]*?)\} as const/)?.[1] ?? '', /passwordHash|token/i);
  assert.match(authMiddleware, /!user\.isActive/);
  const softDelete = organizerController.slice(
    organizerController.indexOf('export const deleteOrganizerAccount'),
    organizerController.indexOf('export const createOrganizer'),
  );
  assert.match(softDelete, /data: \{ isActive: false \}/);
  assert.doesNotMatch(softDelete, /transaction\.(?:user|booking|ticket|payment|event)\.delete/);
});

test('reports aggregate simulated payment, attendance and booking data behind Admin authorization', () => {
  assert.match(reportRoutes, /router\.get\('\/events',\s+requireAuth,\s+requireRole\('ADMIN'\),\s+getEventReport\)/);
  assert.match(reportRoutes, /router\.get\('\/events\/:id',\s+requireAuth,\s+requireRole\('ADMIN'\),\s+getEventReportById\)/);
  assert.match(reportController, /simulatedPaidAmount/);
  assert.match(reportController, /simulatedPendingAmount/);
  assert.match(reportController, /PaymentStatus\.NOT_REQUIRED/);
  assert.match(reportController, /attendancePercentage/);
  assert.match(reportController, /bookingPaymentStatusCounts/);
  assert.match(reportController, /Payment figures represent simulated payments only/);
});

test('notifications are authenticated and always scoped to the recipient', () => {
  assert.match(notificationRoutes, /router\.get\('\/',\s*requireAuth,\s*async/);
  assert.match(notificationRoutes, /router\.patch\('\/read-all',\s*requireAuth,\s*async/);
  assert.match(notificationRoutes, /router\.patch\('\/:id\/read',\s*requireAuth,\s*async/);
  assert.match(notificationRoutes, /const where = \{\s*recipientId,/);
  assert.match(notificationRoutes, /where: \{ id, recipientId: req\.user!\.id/);
  assert.match(notificationRoutes, /pagination:/);
});

test('notification bell shows recent notifications and links to every role inbox', () => {
  assert.match(notificationBell, /useNotifications\('all',\s*recentNotificationLimit\)/);
  assert.match(notificationBell, /const recentNotificationLimit = 5/);
  assert.match(notificationBell, /View all notifications/);
  assert.match(notificationBell, /ADMIN:\s*'\/admin\/notifications'/);
  assert.match(notificationBell, /ORGANIZER:\s*'\/organizer\/notifications'/);
  assert.match(notificationBell, /VENDOR:\s*'\/vendor\/notifications'/);
  assert.match(notificationBell, /ATTENDEE:\s*'\/attendee\/notifications'/);
  assert.match(organizerNotificationsLink, /<NotificationBell/);
  assert.match(frontendApp, /path="\/admin\/notifications"\s+element={<AdminNotifications \/>}/);
  assert.match(adminLayout, /to: '\/admin\/notifications'/);
  assert.match(adminNotificationsPage, /getNotifications\(page,\s*pageSize,\s*status\)/);
  assert.match(adminNotificationsPage, /markAllNotificationsRead/);
});

test('organizer event write routes require approved organizer role and ownership', () => {
  for (const route of [
    "router.post('/',",
    "router.put('/:id',",
    "router.patch('/:id/publish',",
    "router.patch('/:id/cancel',",
    "router.delete('/:id',",
  ]) {
    const line = eventRoutes.split('\n').find(entry => entry.includes(route));
    assert.ok(line, `Organizer route ${route} exists`);
    assert.match(line, /requireRole\('ORGANIZER'\),\s*requireApprovedOrganizerProfile/);
  }
  assert.match(eventController, /organizerId:\s*req\.user!\.id/);
  assert.match(eventController, /PUBLISHABLE_EVENT_STATUSES[\s\S]*EventStatus\.DRAFT/);
  assert.doesNotMatch(eventRoutes, /events\/:id\/(?:approve|reject)/);
});

test('public event list and detail queries expose published events only', () => {
  const list = eventController.slice(
    eventController.indexOf('export const listPublicEvents'),
    eventController.indexOf('export const getPublicEvent'),
  );
  const detail = eventController.slice(
    eventController.indexOf('export const getPublicEvent'),
    eventController.indexOf('export const getManagedEvent'),
  );
  assert.match(list, /const where: Prisma\.EventWhereInput\s*=\s*\{\s*status:\s*EventStatus\.PUBLISHED\s*\}/);
  assert.match(detail, /where:\s*\{\s*id:\s*eventId,\s*status:\s*EventStatus\.PUBLISHED\s*\}/);
  assert.match(list, /search/);
  assert.match(list, /paginationMeta/);
  assert.match(eventController, /meetingDetails:\s*_meetingDetails/);
});

test('ticket access, QR check-in and attendance routes enforce ownership and booking validity', () => {
  assert.match(ticketRoutes, /router\.get\('\/me',\s*requireAuth,\s*requireRole\('ATTENDEE'\)/);
  assert.match(ticketRoutes, /router\.get\('\/:id',\s*requireAuth,\s*requireRole\('ATTENDEE',\s*'ORGANIZER'\)/);
  assert.match(ticketRoutes, /router\.post\('\/scan',\s*requireAuth,\s*requireRole\('ORGANIZER'\),\s*requireApprovedOrganizerProfile,\s*validateBodyShape,\s*scanTicketQr\)/);
  assert.match(ticketRoutes, /router\.patch\('\/:id\/checkin',\s*requireAuth,\s*requireRole\('ORGANIZER'\),\s*requireApprovedOrganizerProfile,\s*checkInTicket\)/);
  assert.match(ticketController, /where\s*=\s*\{\s*holderId:\s*req\.user!\.id\s*\}/);
  assert.match(ticketController, /ticket\?\.event\.organizerId\s*===\s*req\.user!\.id/);
  assert.match(ticketController, /isValidQrPayload/);
  const ticketListHandler = ticketController.slice(
    ticketController.indexOf('export const listMyTickets'),
    ticketController.indexOf('export const getTicket'),
  );
  assert.doesNotMatch(ticketListHandler, /qrPayload/, 'ticket list does not expose QR payloads');
  assert.match(attendeeTicketsPage, /getMyTickets\(requestedPage, PAGE_SIZE\)/);
  assert.match(attendeeTicketsPage, /visibleTickets\.map\(ticket/);
  assert.match(attendeeTicketsPage, /bookingStatus === 'CONFIRMED'/);
  assert.match(attendeeTicketPage, /const canShowQr =/);
  assert.match(ticketCheckInService, /FOR UPDATE/);
  assert.match(ticketCheckInService, /BookingStatus\.CONFIRMED/);
  assert.match(ticketCheckInService, /PaymentStatus\.NOT_REQUIRED/);
  assert.match(ticketCheckInService, /PaymentStatus\.PAID/);
  assert.match(ticketCheckInService, /TicketStatus\.ACTIVE/);
  assert.match(ticketCheckInService, /checkedInById:\s*organizerId/);
  assert.match(ticketCheckInService, /checkedInAt:\s*ticket\.checkedInAt/);
  assert.match(ticketCheckInService, /"reference_number"\s*=\s*\$\{lookup\.qrPayload\}/);
  assert.match(ticketController, /body\.qrPayload\.trim\(\)/);
  assert.match(ticketController, /status:\s*'already_checked_in'/);
  assert.match(ticketController, /status:\s*'invalid'/);
  assert.match(ticketController, /getCheckInEventId\(req,\s*res\)/);
  assert.match(ticketCheckInService, /identity\.eventId !== expectedEventId/);
  assert.match(ticketController, /res\.status\(201\)\.json/);
  assert.match(eventRoutes, /router\.get\('\/:id\/attendance',\s*requireAuth,\s*requireRole\('ORGANIZER'\),\s*requireApprovedOrganizerProfile,\s*getEventAttendance\)/);
  assert.match(eventController, /totalConfirmedTickets[\s\S]*totalCheckedInTickets[\s\S]*totalNotYetCheckedInTickets/);
  assert.match(eventController, /payment:\s*\{\s*is:\s*\{\s*status:\s*PaymentStatus\.PAID\s*\}\s*\}/);
});

test('organizer QR scanner delegates validation and check-in to the backend', () => {
  assert.match(frontendTicketService, /api\.post[\s\S]*'\/tickets\/scan',[\s\S]*qrPayload/);
  assert.match(organizerCheckInPage, /scanTicketQr\(decodedText\.trim\(\),\s*id\)/);
  assert.match(organizerCheckInPage, /title:\s*'Invalid code or ticket'/);
  assert.match(organizerCheckInPage, /status === 409 && message\.includes\('event'\)[\s\S]*kind: 'invalid'/);
  assert.doesNotMatch(organizerCheckInPage, /registration\.ticket\?\.referenceNumber\.toLowerCase\(\)\s*===/);
  assert.match(organizerCheckInPage, /checkInTicket\(ticket\.id,\s*id\)/);
  assert.match(organizerCheckInPage, /getEventAttendance/);
  assert.match(frontendEventService, /\/attendance/);
  assert.match(organizerCheckInPage, /title:\s*'Checked in'/);
  assert.match(organizerCheckInPage, /Already checked in/);
  assert.match(organizerCheckInPage, /bg-emerald-600/);
  assert.match(organizerCheckInPage, /bg-rose-600/);
  assert.match(organizerCheckInPage, /if \(status === 400\) \{\s*return \{ kind: 'invalid'/);
  assert.match(organizerCheckInPage, /feedback\.title\}/);
  assert.match(organizerCheckInPage, /text-4xl font-black leading-tight text-white/);
  assert.doesNotMatch(organizerCheckInPage, /window\.setTimeout/);
  assert.match(organizerCheckInPage, /Tap to scan next/);
  assert.match(organizerCheckInPage, /ticketsFor\(selected\)\.map/);
});

test('organizer booking screens display every ticket and support attendee and status filtering', () => {
  const eventRegistrationPage = read('frontend', 'src', 'pages', 'organizer', 'EventRegistrations.tsx');
  const eventService = read('frontend', 'src', 'services', 'eventService.ts');
  assert.match(eventRegistrationPage, /filteredRegistrations\.map/);
  assert.match(eventRegistrationPage, /registration\.tickets/);
  assert.match(eventRegistrationPage, /Search bookings/);
  assert.match(eventRegistrationPage, /All statuses/);
  assert.match(eventService, /tickets: Array</);
});

test('admin, organizer, vendor and attendee frontend routes are role-protected', () => {
  for (const role of ['ATTENDEE', 'VENDOR', 'ORGANIZER', 'ADMIN']) {
    assert.match(frontendApp, new RegExp(`roles=\\{\\['${role}'\\]\\}`));
    assert.match(frontendApp, new RegExp(`${role}:`));
    assert.match(protectedRoute, new RegExp(`${role}:`));
  }
  for (const dashboard of ['AdminDashboard', 'OrganizerDashboard', 'VendorDashboard', 'AttendeeDashboard']) {
    assert.match(frontendApp, new RegExp(`import ${dashboard}`));
  }
});

test('admin dashboard uses live API data and has no event approval or sample records', () => {
  assert.match(adminDashboard, /getAdminEventReportSummary/);
  assert.match(adminDashboard, /getUsers\(\{ page: 1, limit: 1, role \}\)/);
  assert.match(adminDashboard, /getOrganizers\(\)/);
  assert.match(adminDashboard, /getPendingVendorProfiles\(\)/);
  assert.match(adminDashboard, /getAdminAuditHistory\(\)/);
  assert.doesNotMatch(adminDashboard, /Events to review|Good morning, Johan|value: '612'|value: '79%'/);
  assert.match(adminUserAccounts, /getUsers\(\{/);
  assert.match(adminUserAccounts, /getUserById\(id\)/);
  assert.match(adminUserAccounts, /deactivateUser\(actionUser\.id\)/);
  assert.match(adminUserAccounts, /activateUser\(actionUser\.id\)/);
  assert.match(adminUserAccounts, /pagination\.totalPages/);
  assert.match(adminUserService, /role\?: UserRole/);
  assert.doesNotMatch(adminVendorQueue, /demoVendorProfile|Frontend demo|Moya Handmade Market/);
  assert.match(adminVendorQueue, /getVendorProfilesByStatus\('REJECTED'\)/);
  assert.doesNotMatch(frontendApp, /EventApprovals|\/admin\/approvals/);
  assert.doesNotMatch(frontendApp, /AdminAccounts|\/admin\/accounts/);
  assert.doesNotMatch(adminLayout, /Administrator accounts|\/admin\/accounts/);
  assert.doesNotMatch(adminLayout, /count: [0-9]+/);
});

test('all route files have implemented handlers rather than 501 stubs', () => {
  const routeDirectory = path.join(root, 'backend', 'src', 'routes');
  for (const filename of fs.readdirSync(routeDirectory).filter(name => name.endsWith('.ts'))) {
    assert.doesNotMatch(read('backend', 'src', 'routes', filename), /sendStatus\(501\)/, `${filename} has no 501 handler`);
  }
});
