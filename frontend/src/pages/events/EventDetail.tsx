import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Store } from 'lucide-react';
import axios from 'axios';
import AttendeeLayout from '@/components/attendee/AttendeeLayout';
import PublicEventCover from '@/components/app/PublicEventCover';
import GuestEventDetail from '@/pages/events/GuestEventDetail';
import Button from '@/components/legacy/Button';
import Spinner from '@/components/legacy/Spinner';
import PageWrapper from '@/components/layout/PageWrapper';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import VendorSidebar from '@/components/layout/VendorSidebar';
import VendorSearchField from '@/components/layout/VendorSearchField';
import NotificationBell from '@/components/layout/NotificationBell';
import { useAuth } from '@/context/useAuth';
import { getEventById } from '@/services/eventService';
import { createBooking, getMyBookings } from '@/services/bookingService';
import { downloadEventCalendar } from '@/utils/downloadEventCalendar';
import type { Booking } from '@/types/booking';
import type { Event } from '@/types/event';
import { getMyWaitlists, joinWaitlist } from '@/services/waitlistService';
import type { WaitlistEntry } from '@/types/waitlist';

interface BookingConfirmation {
  reference: string;
  amount: number;
  paymentStatus: string;
  items: Array<{ ticketTypeName: string; quantity: number; unitPrice: number }>;
  tickets: Array<{ id: string; referenceNumber: string; type?: string; ticketTypeName?: string | null }>;
}

export default function EventDetail() {
  const { id = '' } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isAttendeeView = user?.role === 'ATTENDEE';
  const vendorBrowse = user?.role === 'VENDOR' || (!isAttendeeView && searchParams.get('vendor') === 'true');
  const showUpcomingVendorApply = !isAttendeeView && searchParams.get('from') === 'upcoming' && !vendorBrowse;
  const fromAttendeeLanding = searchParams.get('from') === 'attendees';
  const navigate = useNavigate();
  const location = useLocation();
  const EventPageLayout = isAttendeeView ? AttendeeLayout : PageWrapper;
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [ticketQuantities, setTicketQuantities] = useState<Record<string, number>>({});
  const [bookingLoading, setBookingLoading] = useState(false);
  const [existingBooking, setExistingBooking] = useState<Booking | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [bookingError, setBookingError] = useState('');
  const [myWaitlists, setMyWaitlists] = useState<WaitlistEntry[]>([]);
  const [waitlistLoading, setWaitlistLoading] = useState(false);
  const [waitlistMessage, setWaitlistMessage] = useState('');
  const [showJoinWaitlistDialog, setShowJoinWaitlistDialog] = useState(false);

  useEffect(() => {
    let active = true;
    getEventById(id)
      .then(response => {
        if (active) setEvent(response.data.data);
      })
      .catch(loadError => {
        if (active) {
          setError(axios.isAxiosError(loadError)
            ? (loadError.response?.data?.message ?? 'This event could not be loaded.')
            : 'This event could not be loaded.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!event || user?.role !== 'ATTENDEE') return;

    let active = true;
    getMyBookings()
      .then(response => {
        if (!active) return;
        const booking = response.data.data.find(item =>
          item.eventId === event.id && item.status !== 'CANCELLED');
        setExistingBooking(booking ?? null);
      })
      .catch(lookupError => {
        if (active) setBookingError(getErrorMessage(lookupError, 'Your existing booking could not be checked.'));
      });
    getMyWaitlists().then(response => {
      if (active) setMyWaitlists(response.data.data);
    }).catch(() => undefined);

    return () => { active = false; };
  }, [event, user?.role]);

  if (user?.role === 'VENDOR') {
    if (loading) {
      return <VendorEventLayout><div className="flex justify-center py-16"><Spinner /></div></VendorEventLayout>;
    }
    if (!event) {
      return (
        <VendorEventLayout>
          <div role="alert" className="rounded-lg border border-[#e5e5e5] bg-white p-5 text-center">
            <p className="text-xs font-semibold text-[#333]">{error || 'Event not found.'}</p>
            <p className="mt-1 text-xs text-[#777]">Vendor applications are unavailable for this event.</p>
            <Link to="/vendor/events" className="vendor-button mt-3 inline-flex rounded-md bg-[#111] px-2.5 py-1.5 text-xs font-bold text-white">Back to find events</Link>
          </div>
        </VendorEventLayout>
      );
    }

    const fillPercent = event.capacity > 0
      ? Math.round(((event.capacity - event.availableCapacity) / event.capacity) * 100)
      : 0;
    const start = new Date(event.startTime);
    const end = new Date(event.endTime);
    const now = new Date();
    const registrationOpensAt = new Date(event.registrationOpensAt ?? event.createdAt);
    const registrationClosesAt = new Date(event.registrationClosesAt ?? event.startTime);
    const applicationsOpen = event.status === 'PUBLISHED' && start > now && registrationOpensAt <= now && registrationClosesAt > now;
    const vendorApproved = user.vendorProfileStatus === 'APPROVED';
    const vendorApprovalMessage = user.vendorProfileStatus === 'PENDING_REVIEW'
      ? 'Your business profile is awaiting administrator approval.'
      : user.vendorProfileStatus === 'REJECTED'
        ? 'Update and resubmit your business profile to apply.'
        : 'Submit your business profile for administrator approval to apply.';

    return (
      <VendorEventLayout eventTitle={event.title}>
        <VendorEventContent
          event={event}
          start={start}
          end={end}
          fillPercent={fillPercent}
          applicationsOpen={applicationsOpen}
          vendorApproved={vendorApproved}
          vendorApprovalMessage={vendorApprovalMessage}
        />
      </VendorEventLayout>
    );
  }

  if (loading) return <EventPageLayout><div className="flex justify-center py-20"><Spinner /></div></EventPageLayout>;
  if (!event) {
    return (
      <EventPageLayout>
        <div role="alert" className="rounded-xl border border-neutral-200 bg-white p-8 text-center">
          <p className="font-semibold text-neutral-800">{error || 'Event not found.'}</p>
          {vendorBrowse && <p className="mt-2 text-sm text-neutral-500">Vendor applications are unavailable for this event.</p>}
          <Link to={isAttendeeView ? '/attendee/events' : '/events'} className="mt-4 inline-block text-sm font-semibold text-brand-700">Browse approved events</Link>
        </div>
      </EventPageLayout>
    );
  }

  if (!isAttendeeView) {
    return (
      <GuestEventDetail
        event={event}
        returnLocation={location}
        isAuthenticated={Boolean(user)}
        fromAttendees={fromAttendeeLanding}
      />
    );
  }

  const fillPercent = event.capacity > 0
    ? Math.round(((event.capacity - event.availableCapacity) / event.capacity) * 100)
    : 0;
  const start = new Date(event.startTime);
  const end = new Date(event.endTime);
  const now = new Date();
  const registrationOpensAt = new Date(event.registrationOpensAt ?? event.createdAt);
  const registrationClosesAt = new Date(event.registrationClosesAt ?? event.startTime);
  const applicationsOpen = event.status === 'PUBLISHED' && start > now && registrationOpensAt <= now && registrationClosesAt > now;
  const selectedTicket = event.ticketTypes.find(ticket => ticket.id === selectedTicketId);
  const cartItems = event.ticketTypes
    .filter(ticket => (ticketQuantities[ticket.id] ?? 0) > 0)
    .map(ticket => ({ ...ticket, quantity: ticketQuantities[ticket.id] }));
  const cartQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const canRegister = applicationsOpen && cartItems.length > 0 && cartQuantity <= event.availableCapacity && cartQuantity <= 100;
  const maxQuantityFor = (ticket: Event['ticketTypes'][number]): number => {
    const otherQuantity = cartQuantity - (ticketQuantities[ticket.id] ?? 0);
    return Math.max(0, Math.min(
      ticket.availableQuantity,
      event.availableCapacity - otherQuantity,
      100 - otherQuantity,
    ));
  };
  const eventSoldOut = event.availableCapacity <= 0;
  const eventBooking = existingBooking?.eventId === event.id ? existingBooking : null;

  const updateTicketQuantity = (ticketId: string, requestedQuantity: number) => {
    const ticket = event.ticketTypes.find(item => item.id === ticketId);
    if (!ticket) return;
    const currentQuantity = ticketQuantities[ticketId] ?? 0;
    const otherQuantity = cartQuantity - currentQuantity;
    const maxQuantity = Math.max(0, Math.min(
      ticket.availableQuantity,
      event.availableCapacity - otherQuantity,
      100 - otherQuantity,
    ));
    const nextQuantity = Math.max(0, Math.min(maxQuantity, Math.floor(requestedQuantity)));
    setTicketQuantities(current => ({ ...current, [ticketId]: nextQuantity }));
  };

  const reserveTickets = (items: Array<{ ticketTypeId: string; quantity: number }>) => {
    const ticketCounts = new Map<string, number>();
    items.forEach(item => ticketCounts.set(item.ticketTypeId, (ticketCounts.get(item.ticketTypeId) ?? 0) + item.quantity));
    const reservedQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    setEvent(current => current ? {
      ...current,
      availableCapacity: Math.max(0, current.availableCapacity - reservedQuantity),
      ticketTypes: current.ticketTypes.map(ticket => ticketCounts.has(ticket.id)
        ? { ...ticket, availableQuantity: Math.max(0, ticket.availableQuantity - (ticketCounts.get(ticket.id) ?? 0)) }
        : ticket),
    } : current);
  };

  const handleRegister = async () => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (user.role !== 'ATTENDEE' || !canRegister) return;

    setBookingError('');
    setBookingLoading(true);
    const orderItems = cartItems.map(item => ({
      ticketTypeId: item.id,
      ticketTypeName: item.name,
      quantity: item.quantity,
      unitPrice: item.price,
    }));
    try {
      const response = await createBooking({
        eventId: event.id,
        items: orderItems.map(({ ticketTypeId, quantity }) => ({ ticketTypeId, quantity })),
      });
      const booking = response.data.data;
      if (booking.paymentStatus === 'NOT_REQUIRED') {
        reserveTickets(orderItems.map(item => ({ ticketTypeId: item.ticketTypeId, quantity: item.quantity })));
        setTicketQuantities({});
        setConfirmation({
          reference: booking.reference,
          amount: booking.totalAmount,
          paymentStatus: booking.paymentStatus,
          items: booking.items.map(({ ticketTypeName, quantity, unitPrice }) => ({ ticketTypeName, quantity, unitPrice })),
          tickets: booking.tickets.map(ticket => ({
            id: ticket.id,
            referenceNumber: ticket.referenceNumber,
            type: ticket.type,
            ticketTypeName: ticket.ticketTypeName,
          })),
        });
      } else {
        navigate(`/attendee/payment/simulate?bookingId=${encodeURIComponent(booking.id)}`);
      }
    } catch (bookingRequestError) {
      setBookingError(getErrorMessage(bookingRequestError, 'Your booking could not be created.'));
    } finally {
      setBookingLoading(false);
    }
  };

  const joinSelectedWaitlist = (ticket: Event['ticketTypes'][number]) => {
    if (!user) { navigate('/login', { state: { from: location } }); return; }
    if (user.role !== 'ATTENDEE' || !applicationsOpen) return;
    setSelectedTicketId(ticket.id);
    setBookingError('');
    setShowJoinWaitlistDialog(true);
  };

  const confirmJoinWaitlist = async () => {
    if (!selectedTicket) return;
    setWaitlistLoading(true);
    setBookingError('');
    try {
      const response = await joinWaitlist(event.id, selectedTicket.id);
      setMyWaitlists(current => [response.data.data, ...current]);
      setWaitlistMessage(`You have successfully joined the ${selectedTicket.name} waitlist. Your current position is #${response.data.data.position}.`);
      setShowJoinWaitlistDialog(false);
    } catch (requestError) {
      setBookingError(getErrorMessage(requestError, 'You could not join this waitlist.'));
    } finally { setWaitlistLoading(false); }
  };

  return (
    <EventPageLayout>
      <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/attendee/events" className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-neutral-700 transition hover:bg-white hover:text-neutral-950">
          <ArrowRight aria-hidden="true" className="size-4 rotate-180" />
          Browse events
        </Link>
        <span className="rounded-full border border-rose-100 bg-rose-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-rose-700">
          Attendee event details
        </span>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[242px_minmax(250px,1fr)_238px]">
        <PublicEventCover
          title={event.title}
          category={event.category}
          imageUrl={event.bannerImageUrl}
          showTitle={false}
          className="col-span-full h-48 rounded-2xl shadow-sm sm:h-64 lg:h-72"
        /> 
        <aside className="space-y-4">
          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <p className="text-xs text-neutral-500">Hosted by</p>
            <p className="mt-1 text-sm font-bold text-neutral-950">
              {event.organizer ? `${event.organizer.firstname} ${event.organizer.lastname}` : 'Event organizer'}
            </p>
            {event.organizer?.email && (
              <a href={`mailto:${event.organizer.email}`} className="mt-3 inline-flex w-full justify-center rounded-md border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50">
                Contact organizer
              </a>
            )}
          </section>
          <section className="rounded-xl border border-neutral-200 bg-white p-4">
            <p className="text-xs font-semibold text-neutral-900">{vendorBrowse ? 'Vendor spaces' : 'Availability'}</p>
            <p className="mt-1 text-xs text-neutral-600">
              {vendorBrowse
                ? `${event.availableVendorStands} of ${event.vendorStandsAvailable} stands available`
                : `${event.availableCapacity} of ${event.capacity} places left`}
            </p>
          </section>
        </aside>

        <section className="space-y-5">
          <div>
            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700">
              {event.category} · {event.eventType === 'IN_PERSON' ? 'In person' : event.eventType === 'HYBRID' ? 'Hybrid' : 'Online'}
            </span>
            <h1 className="font-heading mt-3 text-3xl font-extrabold leading-tight tracking-tight text-[#0c0a09] sm:text-4xl">{event.title}</h1>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3">
              <DateTile date={start} />
              <div>
                <p className="text-xs font-semibold text-neutral-950">
                  {start.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {start.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                  {' – '}
                  {end.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700" aria-hidden="true">⌖</span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-neutral-950">{event.venue || 'Online event'}</p>
                {event.venue && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-rose-700 hover:text-rose-800"
                  >
                    View map
                  </a>
                )}
              </div>
            </div>
          </div>

          {event.meetingDetails && (
            <div className="rounded-lg bg-neutral-50 p-3">
              <p className="text-xs font-semibold text-neutral-700">Online meeting details</p>
              <p className="mt-1 break-words text-xs text-neutral-600">{event.meetingDetails}</p>
            </div>
          )}

          <section>
            <h2 className="text-sm font-bold text-neutral-950">About</h2>
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-neutral-600">{event.description}</p>
          </section>

          <section className="rounded-lg border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-bold text-neutral-950">{vendorBrowse ? 'Vendor application window' : 'Registration window'}</h2>
            <p className={`mt-1 text-xs font-semibold ${applicationsOpen ? 'text-emerald-700' : 'text-neutral-600'}`}>
              {applicationsOpen
                ? vendorBrowse ? 'Vendor applications are open' : 'Registration is open'
                : now < registrationOpensAt
                  ? vendorBrowse ? 'Vendor applications have not opened yet' : 'Registration has not opened yet'
                  : vendorBrowse ? 'Vendor applications are closed' : 'Registration is closed'}
            </p>
            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div><dt className="text-neutral-500">Opens</dt><dd className="mt-0.5 font-medium text-neutral-800">{registrationOpensAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
              <div><dt className="text-neutral-500">Closes</dt><dd className="mt-0.5 font-medium text-neutral-800">{registrationClosesAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
            </dl>
          </section>

          <section className="rounded-lg border border-neutral-200 bg-white p-4">
            <div className="mb-1 flex justify-between text-xs text-neutral-500">
              <span>{vendorBrowse ? `${event.vendorStandsAvailable - event.availableVendorStands} stands allocated` : `${event.capacity - event.availableCapacity} registered`}</span>
              <span>{vendorBrowse ? `${event.vendorStandsAvailable > 0 ? Math.round(((event.vendorStandsAvailable - event.availableVendorStands) / event.vendorStandsAvailable) * 100) : 0}% allocated` : `${fillPercent}% full`}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
              <div className={`h-full rounded-full ${vendorBrowse ? 'bg-amber-500' : fillPercent > 80 ? 'bg-rose-500' : fillPercent > 50 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${vendorBrowse ? (event.vendorStandsAvailable > 0 ? Math.round(((event.vendorStandsAvailable - event.availableVendorStands) / event.vendorStandsAvailable) * 100) : 0) : fillPercent}%` }} />
            </div>
          </section>

          {!vendorBrowse && !showUpcomingVendorApply && <section className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-neutral-900">Ticket options</h2>
            <ul className="mt-4 divide-y divide-neutral-100">
              {event.ticketTypes.map(ticket => (
                <li key={ticket.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold text-neutral-800">{ticket.name}</p>
                    {ticket.description && <p className="mt-1 text-sm text-neutral-500">{ticket.description}</p>}
                    <p className={`mt-1 text-xs ${ticket.availableQuantity <= 0 || eventSoldOut ? 'font-semibold text-rose-700' : 'text-neutral-400'}`}>
                      {ticket.availableQuantity <= 0 || eventSoldOut ? 'Sold out' : `${ticket.availableQuantity} available`}
                    </p>
                  </div>
                  <p className="font-bold text-neutral-900">{ticket.price === 0 ? 'Free' : `R${ticket.price.toFixed(2)}`}</p>
                </li>
              ))}
            </ul>
          </section>}
        </section>

        <aside>
          <section className={`${showUpcomingVendorApply ? '' : 'sticky top-20'} flex flex-col gap-4 ${vendorBrowse ? '' : 'rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6'}`}>
            {!vendorBrowse && <div>
              <p className="text-2xl font-bold text-neutral-900">
                {event.isFree ? 'Free' : `From R${Math.min(...event.ticketTypes.filter(ticket => ticket.price > 0).map(ticket => ticket.price)).toFixed(2)}`}
              </p>
              <p className="text-sm text-neutral-400">per ticket</p>
            </div>}

            {vendorBrowse ? (
              <div className="overflow-hidden rounded-xl border border-neutral-200">
                <div className="bg-gradient-to-r from-rose-700 via-rose-600 to-orange-500 p-4 text-white">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                      <Store aria-hidden="true" className="size-5" />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/80">Vendor opportunity</p>
                      <h2 className="mt-0.5 text-lg font-extrabold">Apply to exhibit</h2>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-white/90">Apply for a vendor stand and present your business at this event.</p>
                </div>
                <div className="space-y-3 p-4">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-rose-50 px-3 py-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Stands available</p>
                      <p className="mt-1 text-base font-extrabold text-neutral-950">{event.availableVendorStands} <span className="text-xs font-semibold text-neutral-500">of {event.vendorStandsAvailable}</span></p>
                    </div>
                    <div className="rounded-lg bg-orange-50 px-3 py-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Stand rate</p>
                      <p className="mt-1 text-base font-extrabold text-neutral-950">R{event.vendorStandRatePerSqm.toLocaleString('en-ZA')}<span className="text-xs font-semibold text-neutral-500">/m²</span></p>
                    </div>
                  </div>
                  {applicationsOpen && event.availableVendorStands > 0 ? !user ? (
                    <Link to={`/vendor/events/${event.id}/apply`} className="group flex min-h-12 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-rose-700 via-rose-600 to-orange-500 px-4 py-3 text-sm font-extrabold text-white shadow-md shadow-rose-700/20 transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700">
                      Apply for a stand <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  ) : (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">A vendor account is required to apply for a stand.</div>
                  ) : (
                    <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-center text-xs font-semibold text-neutral-600">
                      {event.availableVendorStands <= 0 ? 'All vendor stands have been allocated.' : 'Vendor applications are closed.'}
                    </div>
                  )}
                  <p className="text-center text-xs text-neutral-500">
                    {applicationsOpen
                      ? `Applications close ${registrationClosesAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}`
                      : `Applications ${now < registrationOpensAt ? 'open' : 'closed'} ${registrationOpensAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}`}
                  </p>
                </div>
              </div>
            ) : user?.role === 'ATTENDEE' && eventBooking ? (
              <div>
                <p className="text-sm font-bold text-emerald-800">You&apos;re going!</p>
                <p className="mt-1 text-xs text-neutral-700">
                  {eventBooking.items.map(item => `${item.ticketTypeName} × ${item.quantity}`).join(', ') || eventBooking.eventTicketType?.name || eventBooking.ticketType}
                  {' · '}
                  {new Date(eventBooking.event.startTime).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}
                </p>
                <p className="mt-2 text-xs text-neutral-500">
                  Booking reference <span className="font-mono font-semibold text-neutral-800">{eventBooking.reference}</span>
                </p>
                {bookingError && <p role="alert" className="mt-2 text-xs text-rose-700">{bookingError}</p>}
                {eventBooking.tickets.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {eventBooking.tickets.map(ticket => (
                      <Link key={ticket.id} to={`/attendee/tickets/${ticket.id}`} className="block rounded-lg bg-gradient-to-r from-rose-600 to-orange-500 px-3 py-2.5 text-center text-xs font-bold text-white transition hover:from-rose-700 hover:to-orange-600">
                        View Ticket
                      </Link>
                    ))}
                    {eventBooking.tickets.length > 1 && (
                      <Link to="/attendee/tickets" className="block text-center text-xs font-semibold text-rose-700 hover:text-rose-800">
                        View all {eventBooking.tickets.length} tickets
                      </Link>
                    )}
                  </div>
                ) : eventBooking.paymentStatus === 'PENDING' ? (
                  <Link to="/attendee/bookings" className="mt-4 block rounded-md bg-gradient-to-r from-rose-600 to-orange-500 px-3 py-2.5 text-center text-xs font-bold text-white">
                    Complete payment
                  </Link>
                ) : null}
                <Link to="/attendee/bookings" className="mt-3 block text-center text-xs font-semibold text-neutral-600 hover:text-neutral-950">
                  Manage or cancel booking
                </Link>
              </div>
            ) : (
              <>
                <h2 className="text-sm font-bold text-neutral-950">Ticket categories</h2>
                <p className="mb-3 mt-1 text-[10px] text-neutral-500">Choose tickets for {event.title}.</p>
                <ul className="space-y-2">
                  {event.ticketTypes.map(ticket => (
                    <li key={ticket.id} className="rounded-lg border border-neutral-200 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-neutral-900">{ticket.name}</p>
                          {ticket.description && <p className="mt-0.5 text-[10px] text-neutral-500">{ticket.description}</p>}
                          <p className={`mt-1 text-[9px] font-medium ${ticket.availableQuantity <= 0 || eventSoldOut ? 'text-rose-700' : 'text-neutral-500'}`}>
                            {ticket.availableQuantity <= 0 || eventSoldOut
                              ? 'Sold out'
                              : `${ticket.availableQuantity} available`}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-neutral-900">
                          {ticket.price === 0 ? 'Free' : formatPrice(ticket.price)}
                        </span>
                      </div>
                      {ticket.availableQuantity > 0 && !eventSoldOut ? (
                        <div className="mt-2 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            aria-label={`Decrease ${ticket.name} quantity`}
                            disabled={(ticketQuantities[ticket.id] ?? 0) <= 0 || bookingLoading}
                            onClick={() => updateTicketQuantity(ticket.id, (ticketQuantities[ticket.id] ?? 0) - 1)}
                            className="flex size-8 items-center justify-center rounded-md border border-neutral-300 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                          >−</button>
                          <span aria-live="polite" className="min-w-6 text-center text-xs font-semibold">{ticketQuantities[ticket.id] ?? 0}</span>
                          <button
                            type="button"
                            aria-label={`Increase ${ticket.name} quantity`}
                            disabled={!applicationsOpen || bookingLoading || (ticketQuantities[ticket.id] ?? 0) >= maxQuantityFor(ticket)}
                            onClick={() => updateTicketQuantity(ticket.id, (ticketQuantities[ticket.id] ?? 0) + 1)}
                            className="flex size-8 items-center justify-center rounded-md border border-neutral-300 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                          >+</button>
                        </div>
                      ) : ticket.availableQuantity <= 0 && applicationsOpen ? (
                        user?.role === 'ATTENDEE'
                          ? myWaitlists.some(entry => entry.ticketTypeId === ticket.id && ['WAITING', 'OFFERED'].includes(entry.status))
                            ? <Link to="/attendee" className="mt-2 block text-right text-[10px] font-semibold text-rose-700">View waitlist status</Link>
                            : <button type="button" disabled={waitlistLoading} onClick={() => joinSelectedWaitlist(ticket)} className="mt-2 block w-full text-right text-[10px] font-semibold text-rose-700 disabled:opacity-50">Join waitlist</button>
                          : <p className="mt-2 text-right text-[10px] text-neutral-500">Waitlists are available to attendees.</p>
                      ) : null}
                    </li>
                  ))}
                </ul>

                {bookingError && <p role="alert" className="mt-3 text-xs text-rose-700">{bookingError}</p>}
                {waitlistMessage && <p role="status" className="mt-2 text-xs text-emerald-700">{waitlistMessage}</p>}

                <section aria-label="Shopping cart" className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-neutral-900">Your cart</h3>
                    <span className="text-[10px] text-neutral-500">{cartQuantity} {cartQuantity === 1 ? 'ticket' : 'tickets'}</span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-neutral-500">{event.title}</p>
                  {cartItems.length > 0 ? (
                    <>
                      <ul className="mt-3 divide-y divide-neutral-200">
                        {cartItems.map(item => (
                          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-[10px] font-semibold text-neutral-800">{item.name}</p>
                              <p className="mt-0.5 text-[9px] text-neutral-500">{formatPrice(item.price)} each</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button type="button" aria-label={`Decrease ${item.name} quantity in cart`} onClick={() => updateTicketQuantity(item.id, item.quantity - 1)} className="flex size-7 items-center justify-center rounded border border-neutral-300 text-sm disabled:opacity-40">−</button>
                              <span aria-live="polite" className="min-w-5 text-center text-[10px] font-semibold">{item.quantity}</span>
                              <button type="button" aria-label={`Increase ${item.name} quantity in cart`} disabled={!applicationsOpen || bookingLoading || item.quantity >= maxQuantityFor(item)} onClick={() => updateTicketQuantity(item.id, item.quantity + 1)} className="flex size-7 items-center justify-center rounded border border-neutral-300 text-sm disabled:cursor-not-allowed disabled:opacity-40">+</button>
                              <span className="text-[10px] font-bold text-neutral-900">{formatPrice(item.price * item.quantity)}</span>
                              <button type="button" aria-label={`Remove ${item.name} from cart`} onClick={() => updateTicketQuantity(item.id, 0)} className="ml-1 rounded px-1 text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900">×</button>
                            </div>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 flex justify-between border-t border-neutral-200 pt-2 text-xs">
                        <span className="font-semibold text-neutral-700">Total</span>
                        <span className="font-extrabold text-neutral-950">{formatPrice(cartTotal)}</span>
                      </div>
                      {!user ? (
                        <Button variant="brand" className="mt-3 w-full bg-gradient-to-r from-rose-700 via-rose-600 to-orange-500" loading={bookingLoading} disabled={!canRegister} onClick={handleRegister}>
                          Sign in to checkout
                        </Button>
                      ) : user.role === 'ATTENDEE' ? (
                        <Button variant="brand" className="mt-3 w-full bg-gradient-to-r from-rose-700 via-rose-600 to-orange-500" loading={bookingLoading} disabled={!canRegister} onClick={handleRegister}>
                          Book my place
                        </Button>
                      ) : (
                        <p className="mt-3 rounded-lg bg-white px-3 py-2 text-center text-[10px] text-neutral-600">Booking requires an attendee account.</p>
                      )}
                    </>
                  ) : (
                    <p className="mt-2 text-[10px] text-neutral-500">Choose one or more available ticket types to start your order.</p>
                  )}
                  {!applicationsOpen && (
                    <p className="mt-2 text-center text-[10px] text-neutral-600">
                      {now < registrationOpensAt
                        ? `Registration opens ${registrationOpensAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}.`
                        : now >= registrationClosesAt
                          ? `Registration closed ${registrationClosesAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}.`
                          : 'Registration is closed.'}
                    </p>
                  )}
                </section>
                <p className="mt-2 text-center text-[9px] text-neutral-500">Cancel at least 7 days before the event starts. Simulated payments are not refunded.</p>
              </>
            )}
          </section>
          {showUpcomingVendorApply && event.vendorStandsAvailable > 0 && (
              <section className="mt-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-rose-700">Vendor opportunity</p>
                <h3 className="mt-1 text-sm font-extrabold text-neutral-950">Apply to exhibit</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-neutral-600">Apply for a vendor stand and present your business at this event.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-rose-50 px-3 py-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Stands available</p>
                    <p className="mt-0.5 text-sm font-extrabold text-neutral-950">{event.availableVendorStands} <span className="text-xs font-semibold text-neutral-500">of {event.vendorStandsAvailable}</span></p>
                  </div>
                  <div className="rounded-lg bg-orange-50 px-3 py-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Stand rate</p>
                    <p className="mt-0.5 text-sm font-extrabold text-neutral-950">R{event.vendorStandRatePerSqm.toLocaleString('en-ZA')}<span className="text-xs font-semibold text-neutral-500">/m²</span></p>
                  </div>
                </div>
                {applicationsOpen && event.availableVendorStands > 0 ? (
                  <Link
                    to={`/vendor/events/${event.id}/apply`}
                    className="group mt-3 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-rose-700 via-rose-600 to-orange-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-rose-700/20 transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                  >
                    Apply for a stand <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                ) : (
                  <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2.5 text-center text-[11px] font-medium text-neutral-600">
                    {event.availableVendorStands <= 0 ? 'All vendor stands have been allocated.' : 'Vendor applications are closed.'}
                  </p>
                )}
                <p className="mt-2 text-center text-xs text-neutral-500">
                  {applicationsOpen
                    ? `Applications close ${registrationClosesAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}`
                    : now < registrationOpensAt
                      ? `Applications open ${registrationOpensAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}`
                      : `Applications closed ${registrationClosesAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}`}
                </p>
              </section>
          )}
        </aside>
      </div>

      {confirmation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6"
          onMouseDown={event => { if (event.target === event.currentTarget) setConfirmation(null); }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="booking-confirmed-title" className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="relative h-16 bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400">
              <div className="absolute -left-5 -top-8 h-24 w-24 rounded-full bg-white/25" />
              <div className="absolute -right-4 -top-8 h-24 w-24 rounded-full bg-black/15" />
            </div>
            <span className="absolute left-1/2 top-10 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border-4 border-white bg-emerald-500 text-xl font-bold text-white" aria-hidden="true">✓</span>
            <button type="button" onClick={() => setConfirmation(null)} aria-label="Close booking confirmation" className="absolute right-3 top-3 rounded-full bg-black/10 px-2 py-1 text-sm text-white hover:bg-black/20">×</button>
            <div className="px-5 pb-5 pt-8 text-center sm:px-6">
              <h2 id="booking-confirmed-title" className="text-lg font-extrabold text-neutral-950">
                You&apos;re going, {user?.firstname || 'attendee'}!
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                {`${confirmation.tickets.length} ${confirmation.tickets.length === 1 ? 'ticket is' : 'tickets are'} ready${user?.email ? ` for ${user.email}` : ''}.`}
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-neutral-50 p-3 text-left">
                <div>
                  <p className="text-[9px] text-neutral-500">Ticket types</p>
                  <p className="mt-0.5 line-clamp-2 text-[10px] font-semibold text-neutral-900">
                    {confirmation.items.map(item => `${item.ticketTypeName} × ${item.quantity}`).join(', ')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Quantity</p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-neutral-900">{confirmation.tickets.length}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">When</p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-neutral-900">
                    {start.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}
                    {' · '}
                    {start.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-xs text-neutral-500">Booking {confirmation.reference} · {formatPrice(confirmation.amount)}</p>
              {confirmation.tickets.length > 0 && (
                <ul className="mt-3 max-h-36 space-y-1.5 overflow-y-auto text-left">
                  {confirmation.tickets.map((ticket, index) => (
                    <li key={ticket.id} className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 px-3 py-2">
                      <div className="min-w-0">
                        <p className="text-[9px] font-semibold text-neutral-500">Ticket {index + 1} · {ticket.ticketTypeName ?? ticket.type ?? 'Ticket'}</p>
                        <p className="truncate font-mono text-[10px] font-bold text-neutral-900">{ticket.referenceNumber}</p>
                      </div>
                      <Link to={`/attendee/tickets/${ticket.id}`} className="shrink-0 text-xs font-semibold text-rose-700 hover:text-rose-800">View ticket</Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link to="/attendee/tickets" className="rounded-lg bg-gradient-to-r from-rose-600 to-orange-500 px-3 py-2.5 text-xs font-bold text-white">
                  View all tickets
                </Link>
                <button
                  type="button"
                  onClick={() => downloadEventCalendar({
                    id: event.id,
                    title: event.title,
                    description: event.description,
                    startTime: start,
                    endTime: end,
                    venue: event.venue,
                    meetingDetails: event.meetingDetails,
                  })}
                  className="rounded-lg border border-neutral-300 px-3 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Add to calendar
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {showJoinWaitlistDialog && selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/55 p-4 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget && !waitlistLoading) setShowJoinWaitlistDialog(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="join-waitlist-title" className="w-full max-w-md overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-rose-700 via-rose-600 to-orange-500 px-6 py-5 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/80">Waitlist registration</p>
              <h2 id="join-waitlist-title" className="mt-1 text-xl font-bold">Join the {selectedTicket.name} waitlist?</h2>
            </div>
            <div className="p-6">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-semibold text-amber-950">A place on the waitlist is not a ticket.</p>
                <p className="mt-1 text-xs leading-relaxed text-amber-900">If a ticket becomes available, you may receive an opportunity to book it. Joining does not guarantee availability.</p>
              </div>
              <p className="mt-4 text-xs text-neutral-600"><span className="font-semibold text-neutral-900">Event:</span> {event.title}</p>
              <p className="mt-1 text-xs text-neutral-600"><span className="font-semibold text-neutral-900">Pass:</span> {selectedTicket.name}</p>
              {bookingError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{bookingError}</p>}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" disabled={waitlistLoading} onClick={() => setShowJoinWaitlistDialog(false)} className="rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50">Cancel</button>
                <button type="button" disabled={waitlistLoading} onClick={() => void confirmJoinWaitlist()} className="rounded-lg bg-gradient-to-r from-rose-700 to-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-105 disabled:cursor-wait disabled:opacity-60">{waitlistLoading ? 'Joining waitlist…' : 'Confirm and join'}</button>
              </div>
            </div>
          </section>
        </div>
      )}
      </div>
    </EventPageLayout>
  );
}

function DateTile({ date }: { date: Date }) {
  return (
    <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-neutral-200 bg-white text-center">
      <span className="text-xs font-bold uppercase text-rose-600">{date.toLocaleDateString('en-ZA', { month: 'short' })}</span>
      <span className="text-sm font-extrabold leading-tight">{date.toLocaleDateString('en-ZA', { day: 'numeric' })}</span>
    </span>
  );
}

function formatPrice(amount: number): string {
  return amount === 0 ? 'Free' : `R${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}`;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return axios.isAxiosError(error)
    ? error.response?.data?.message ?? fallback
    : fallback;
}

function VendorEventLayout({ children, eventTitle }: { children: ReactNode; eventTitle?: string }) {
  return (
    <PageWrapper>
      <div className="vendor-events-page min-h-screen bg-[#fafafa] text-[#171717]">
        <div className="flex min-h-screen">
          <VendorSidebar />
          <div className="min-w-0 flex-1">
            <DashboardNavbar
              title={<nav className="flex min-w-0 items-center gap-1 text-xs font-semibold text-[#333]" aria-label="Breadcrumb">
                <Link to="/vendor/events" className="shrink-0 hover:text-[#171717]">Find events</Link>
                {eventTitle && (
                  <>
                    <span className="text-[#aaa]">/</span>
                    <span className="truncate">{eventTitle}</span>
                  </>
                )}
              </nav>}
              actions={<><VendorSearchField /><NotificationBell appearance="header" /></>}
            />
            <main className="px-3.5 pb-4 pt-4">{children}</main>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}

function VendorEventContent({
  event,
  start,
  end,
  fillPercent,
  applicationsOpen,
  vendorApproved,
  vendorApprovalMessage,
}: {
  event: Event;
  start: Date;
  end: Date;
  fillPercent: number;
  applicationsOpen: boolean;
  vendorApproved: boolean;
  vendorApprovalMessage: string;
}) {
  const registrationOpensAt = new Date(event.registrationOpensAt ?? event.createdAt);
  const registrationClosesAt = new Date(event.registrationClosesAt ?? event.startTime);
  const now = new Date();
  return (
    <>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-extrabold leading-5 tracking-tight text-[#151515]">{event.title}</h1>
          <p className="mt-0.5 truncate text-xs text-[#777]">{event.venue} · {start.toLocaleDateString('en-ZA', { dateStyle: 'medium' })}</p>
        </div>
        <Link
          to="/vendor/events"
          className="vendor-button inline-flex min-h-9 shrink-0 items-center rounded-md border border-[#dedede] bg-white px-2 text-xs font-semibold text-[#444] hover:bg-[#f5f5f5]"
        >
          All events
        </Link>
      </div>

      <div className="grid gap-3 lg:grid-cols-3 lg:gap-4">
        <div className="min-w-0 space-y-3 lg:col-span-2">
          <article className="min-w-0 overflow-hidden rounded-lg border border-[#e5e5e5] bg-white">
            <div className="relative h-[68px] overflow-hidden bg-gradient-to-br from-[#ff8c63] via-[#f14b2d] to-[#f97316]">
              {event.bannerImageUrl ? (
                <img src={event.bannerImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <>
                  <span className="absolute -left-4 top-6 h-16 w-16 rounded-full bg-[#ffb45c]" />
                  <span className="absolute left-[27%] top-8 h-20 w-20 rounded-full bg-[#ad2c18]/75" />
                  <span className="absolute right-2 -top-5 h-12 w-12 rounded-full bg-[#ffb46b]/70" />
                </>
              )}
              <div className="absolute left-1 top-1 rounded-md bg-white/95 px-1.5 py-1 text-xs font-bold uppercase text-[#c54821]">
                {event.category} · {event.eventType.replace('_', ' ')}
              </div>
            </div>
            <div className="p-3">
              <h2 className="text-sm font-extrabold leading-5 text-[#202020]">Event details</h2>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <EventDetailTile label="Starts" value={start.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })} />
                <EventDetailTile label="Ends" value={end.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })} />
                <EventDetailTile label="Venue" value={event.venue} />
                <EventDetailTile label="Capacity" value={`${event.availableCapacity} of ${event.capacity} places left`} />
              </div>
              <div className="mt-2">
                <div className="mb-0.5 flex justify-between text-xs text-[#777]">
                  <span>{event.capacity - event.availableCapacity} registered</span>
                  <span>{fillPercent}% full</span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-[#eee]">
                  <div className="h-full rounded-full bg-[#f15a2a]" style={{ width: `${fillPercent}%` }} />
                </div>
              </div>
            </div>
          </article>

          <section className="rounded-lg border border-[#e5e5e5] bg-white p-3">
            <h2 className="text-sm font-extrabold leading-5 text-[#171717]">About this event</h2>
            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-[#666]">{event.description}</p>
          </section>
        </div>

        <aside className="min-w-0">
          <section className="rounded-lg border border-[#e5e5e5] bg-white p-3">
            <h2 className="text-sm font-extrabold leading-5 text-[#171717]">Vendor spaces</h2>
            <div className="mt-2 rounded-md bg-[#f7f7f7] px-3 py-2">
              <p className="text-xs leading-4 text-[#777]">Stands left</p>
              <p className="text-sm font-bold leading-5 text-[#333]">
                {event.availableVendorStands} of {event.vendorStandsAvailable}
              </p>
            </div>
            <div className="mt-2 rounded-md bg-[#f7f7f7] px-3 py-2">
              <p className="text-xs leading-4 text-[#777]">Rate</p>
              <p className="text-sm font-bold leading-5 text-[#333]">
                R{event.vendorStandRatePerSqm.toLocaleString('en-ZA')}/m²
              </p>
            </div>

            <div className="mt-2">
              {!applicationsOpen ? (
                <div className="flex min-h-[21px] items-center justify-center rounded-md bg-[#f1f1f1] px-2 text-center text-xs font-semibold text-[#888]">
                  {now < registrationOpensAt
                    ? `Applications open ${registrationOpensAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}`
                    : `Applications closed ${registrationClosesAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}`}
                </div>
              ) : event.availableVendorStands <= 0 ? (
                <div className="flex min-h-[21px] items-center justify-center rounded-md bg-[#f1f1f1] px-2 text-center text-xs font-semibold text-[#888]">
                  All stands taken
                </div>
              ) : vendorApproved ? (
                <Link
                  to={`/vendor/events/${event.id}/apply`}
                  className="vendor-button flex min-h-10 items-center justify-center rounded-md bg-[#111] px-2 py-1 text-xs font-bold text-white transition hover:bg-[#333]"
                >
                  Apply for a stand
                </Link>
              ) : (
                <div className="rounded-md border border-[#ffe3a2] bg-[#fff9e8] p-2 text-xs leading-relaxed text-[#8a5a00]">
                  <p>{vendorApprovalMessage}</p>
                  <Link to="/vendor/profile" className="mt-1 inline-block font-bold underline">Business profile</Link>
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

function EventDetailTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md bg-[#f7f7f7] px-3 py-2">
      <p className="text-xs leading-4 text-[#777]">{label}</p>
      <p className="mt-0.5 text-sm font-semibold leading-5 text-[#333]">{value}</p>
    </div>
  );
}
