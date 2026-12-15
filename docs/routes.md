# Frontend Routes

All routes are defined in `frontend/src/App.tsx` using React Router v7 (`react-router-dom`).

Protected routes wait for cookie session restoration. Unauthenticated users are
sent to `/login` and returned to their requested path after signing in; users
without the required role are redirected to `/`. A session service error offers
a retry instead of treating the user as logged out.

## Vercel deployment

Set the frontend project's root directory to `frontend` and framework preset to
Vite. The frontend `vercel.json` rewrites client routes to `index.html`, except
`/api` and `/api/*`; the repository-root configuration provides the same rule
if the project is configured to build the frontend from the repository root.
The backend is a separate deployment: set `VITE_API_URL` at frontend build time
to its absolute HTTPS API URL ending in `/api`. Set the backend `CLIENT_URL` to
the frontend origin and use production cookie settings. A request to `/api` on
the frontend host is not a backend proxy; API clients must use the configured
backend URL. Redeploy after changing project settings or environment variables.

Unknown frontend paths render the client-side 404 page after the SPA loads.
The SPA fallback returns the HTML shell with HTTP 200; it does not produce an
HTTP 404 for unknown client routes. Unknown backend API routes return JSON 404.

---

## Public Routes

| Path | Page file | Notes |
|---|---|---|
| `/` | `pages/LandingPage.tsx` | Landing page |
| `/login` | `pages/auth/Login.tsx` | |
| `/register` | `pages/auth/Register.tsx` | |
| `/forgot-password` | `pages/auth/ForgotPassword.tsx` | |
| `/events` | `pages/events/EventList.tsx` | Browse & search published events |
| `/events/:id` | `pages/events/EventDetail.tsx` | Public guest details and ticket information; attendee sign-in is required to book |

---

## Organizer Routes

Required role: `ORGANIZER`

| Path | Page file | Notes |
|---|---|---|
| `/organizer` | `pages/organizer/OrganizerDashboard.tsx` | Overview of own events |
| `/organizer/notifications` | `pages/organizer/OrganizerDashboard.tsx` | In-app inbox and current organization activity |
| `/organizer/events/new` | `pages/organizer/CreateEvent.tsx` | Create event details and ticket tiers; save a draft or submit for approval |
| `/organizer/events/:id` | `pages/organizer/OrganizerEventHub.tsx` | Event overview, guest list, stand requests, and final report |
| `/organizer/events/:id/edit` | `pages/organizer/EditEvent.tsx` | Edit an existing draft or published event |
| `/organizer/events/:id/registrations` | `pages/organizer/EventRegistrations.tsx` | View attendee registrations |
| `/organizer/events/:id/vendors` | `pages/organizer/VendorApplications.tsx` | Review stand requests, assign stands, and approve/reject with feedback |
| `/organizer/events/:id/check-in` | `pages/organizer/CheckIn.tsx` | Scan attendee tickets or paid, approved vendor staff passes, or search for either by name or reference. Full-screen results are green for check-in, red for duplicates, and grey for invalid codes. Staff check-in opens 30 minutes before the event and closes at its end. |
| `/organizer/reports` | `pages/organizer/OrganizerReports.tsx` | Reports including links to completed events |
| `/organizer/reports/events/:id` | `pages/organizer/OrganizerEventFinalReportDashboard.tsx` | Final report for an organizer's completed event |
| `/organizer/events/:id/registrations` | `pages/organizer/EventRegistrations.tsx` | Redirects to the guest list in the event hub |
| `/organizer/events/:id/vendors` | `pages/organizer/VendorApplications.tsx` | Redirects to stand requests in the event hub |
| `/organizer/reports` | `pages/organizer/OrganizerReports.tsx` | Organizer-wide reports |
| `/organizer/reports/events/:id` | `pages/organizer/OrganizerEventFinalReportDashboard.tsx` | Redirects to the final report in the event hub |

The organizer's `POST /api/tickets/scan` accepts a ticket or staff pass QR
payload and optional `eventId`. Its result statuses are `checked_in`,
`already_checked_in`, and `invalid`; other eligibility and server errors are
reported separately. Successful and duplicate staff scans include the original
`checkedInAt` timestamp and a `data.passType` of `staff`.
Organizers can search their event's eligible staff passes using
`GET /api/events/:id/staff-passes?q=...`; selecting a result does not check it in.

Final reports are generated from current data when opened, not stored as fixed
snapshots. Published events are completed after their end time by the server
job, or when the organizer opens their event list or final report if the job is
not running (for example on a serverless deployment). The weekly chart counts
attendees in currently confirmed bookings by booking creation date; weeks run
Monday through Sunday in South Africa time. Revenue includes simulated paid
ticket transactions and paid vendor invoices. Use **Download PDF** on a completed
event's final report to download a blue-and-white report containing the event
details, summary cards, attendance charts, weekly counts, vendors, revenue, and
payment limitations.

After an event is created, continuing to edit it uses its existing event ID.
Published events remain published when edited. Once an event has started, its
original start time may be retained, but a changed start time must be in the future.

Organizers with approved profiles can save one unfinished event-creation form to
their account and restore it from `/organizer/events/new` or the unfinished
draft in My events. The incomplete form appears in the All and Draft filters,
but cannot be published until event creation is completed. In-app navigation and
sign-out offer **Continue editing** or **Save draft and exit**. Use **Save
draft** before refreshing or closing the browser: a browser warning cannot
save changes during unload. A selected banner is uploaded when progress is
saved. **Discard saved progress** removes the saved form and resets the current
form; creating an event clears that organizer's saved progress atomically.
Apply the event creation progress database migration before using this feature.

Camera lookup requires browser camera permission and a secure context (HTTPS or
localhost). The scanner prefers the rear camera and falls back to the default
camera if that camera is unavailable. Scanning does not admit a guest or change
ticket status. The decoded QR content is displayed as text; only an exact ticket
reference in the event's guest list matches a guest.

Organizer event creation uses `POST /api/events` and requires title,
description, category, event format, start/end date and time, capacity, venue
or meeting information, and ticket types whose quantities sum to the event
capacity. An optional HTTPS/HTTP banner image URL is supported. Draft and
published events can be edited from the event hub. Admin rejection returns
the event to `DRAFT`, records required feedback, and emails that feedback to the
organizer; the organizer can correct the draft and resubmit it through
`PATCH /api/events/:id/submit`. `PUBLISHED` is the project status for an
approved event; only `PUBLISHED` events are returned by public event routes.
Minor edits to published events take effect immediately, while changes to the
date, time, venue, capacity, or ticket prices return the event to
`PENDING_APPROVAL`. Published-event changes notify registered attendees and
approved vendors. Organizers can cancel their own published events through
`PATCH /api/events/:id/cancel`, which also notifies registered attendees and
approved vendors. Admins review events through
`GET /api/events/admin/approval-queue`, then use the approve/reject endpoints.
Approval and rejection decisions trigger organizer email notifications.

The organizer inbox records event publications, profile approvals, and vendor stand submissions.
Notifications are scoped to their recipient and can be marked read individually
or all at once. The organizer inbox supports All, Read, and Unread filters with
pagination. The bell shows the five latest notifications and a link to the inbox;
the unread count refreshes every 30 seconds and immediately after publishing.

---

## Attendee Routes

Required role: `ATTENDEE`

| Path | Page file | Notes |
|---|---|---|
| `/attendee/events` | `pages/events/EventList.tsx` | Browse published events from the attendee dashboard |
| `/attendee/events/:id` | `pages/events/EventDetail.tsx` | Attendee event view with booking, waitlist, and personal booking status |

The public and attendee event detail routes share event data, but render separate
views. Guest pages do not expose online meeting details or personal booking data;
attendees can view their booking and attendee-only event information.

---

## Vendor Routes

Required role: `VENDOR`

| Path | Page file | Notes |
|---|---|---|
| `/vendor` | `pages/vendor/VendorDashboard.tsx` | Overview of own applications and stands |
| `/vendor/events/:id/apply` | `pages/vendor/ApplyForStand.tsx` | Submit or revise a stand request for an event |
| `/vendor/applications` | `pages/vendor/MyApplications.tsx` | View requests, decisions, assigned stands, and rejection feedback |
| `/vendor/applications/:id/staff` | `pages/vendor/StaffManagement.tsx` | View staff passes and add staff when the stand invoice is paid |

Stand requests are submitted through `POST /api/vendors/apply` with the requested
stand type, size, setup details, and optional supporting information. Organizers
with an approved profile can review requests for their own events through
`GET /api/events/:id/vendors`, then use `PATCH /api/vendors/:id/approve` with an
assigned stand identifier or `PATCH /api/vendors/:id/reject` with a required
reason. Approved stand identifiers are unique per event; decisions and vendor
notifications are recorded together. Rejected requests can be corrected and
resubmitted from the vendor's applications list.

Approving a stand creates an invoice and sends its details to the vendor.
Organizers and vendors can download the invoice from their application views.
Vendors complete invoice payment from the Pay Now flow on their dashboard or
applications page. Successful simulated payment updates the invoice and unlocks
staff passes; organizers can review transaction activity in stand payment history.
Vendors may add up to 20 staff members to an approved stand before the event starts.

---

## Admin Routes

Required role: `ADMIN`

| Path | Page file | Notes |
|---|---|---|
| `/admin` | `pages/admin/AdminDashboard.tsx` | Overview of pending events and system activity |
| `/admin/approvals` | `pages/admin/ApprovalQueue.tsx` | Review and approve/reject `PENDING_APPROVAL` events |
| `/admin/users` | `pages/admin/UserManagement.tsx` | Create and list organizer accounts |

---

## Platform Admin Routes

Required role: `PLATFORM_ADMIN`

| Path | Page file | Notes |
|---|---|---|
| `/platform-admin/settings` | `pages/platform-admin/PlatformSettings.tsx` | Platform-level configuration |
| `/platform-admin/account-recovery` | `pages/platform-admin/AccountRecovery.tsx` | Reset locked-out accounts |

---

## Management Routes

Required role: `MANAGEMENT`

| Path | Page file | Notes |
|---|---|---|
| `/management/reports` | `pages/management/ReportsDashboard.tsx` | Aggregate view across all events |
| `/management/reports/:id` | `pages/management/EventReport.tsx` | Per-event registrations, check-in rate, vendor fill-rate |

---

## Catch-all

| Path | Page file |
|---|---|
| `*` | `pages/NotFound.tsx` |

---

## Route Guard

`ProtectedRoute` (`components/layout/ProtectedRoute.tsx`) wraps role-restricted route groups.

- No token → redirect to `/login`
- Wrong role → redirect to `/` landing page

It reads the authenticated user from `AuthContext` and accepts an optional `roles` array.
