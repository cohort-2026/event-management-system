import { ArrowLeft, ArrowRight, CalendarDays, Clock3, MapPin, Store, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import PublicEventCover from '@/components/app/PublicEventCover';
import PageWrapper from '@/components/layout/PageWrapper';
import StatusBadge from '@/components/ui/StatusBadge';
import type { Event } from '@/types/event';

interface GuestEventDetailProps {
  event: Event;
  returnLocation: unknown;
  isAuthenticated: boolean;
  fromAttendees: boolean;
}

export default function GuestEventDetail({
  event,
  returnLocation,
  isAuthenticated,
  fromAttendees,
}: GuestEventDetailProps) {
  const now = new Date();
  const start = new Date(event.startTime);
  const end = new Date(event.endTime);
  const registrationOpensAt = new Date(event.registrationOpensAt ?? event.createdAt);
  const registrationClosesAt = new Date(event.registrationClosesAt ?? event.startTime);
  const vendorApplicationsOpen = event.status === 'PUBLISHED' &&
    start > now && registrationOpensAt <= now && registrationClosesAt > now;
  const totalVendorStands = Math.max(0, event.vendorStandsAvailable);
  const availableVendorStands = Math.min(totalVendorStands, Math.max(0, event.availableVendorStands));
  const registrationOpen = event.status === 'PUBLISHED' &&
    start > now && registrationOpensAt <= now && registrationClosesAt > now;
  const ticketAvailable = event.availableCapacity > 0 &&
    event.ticketTypes.some(ticket => ticket.availableQuantity > 0);
  const canBook = registrationOpen && ticketAvailable;
  const prices = event.ticketTypes.map(ticket => ticket.price).filter(price => price > 0);
  const startingPrice = event.isFree
    ? 'Free'
    : prices.length
      ? `From R${Math.min(...prices).toFixed(2)}`
      : 'Price unavailable';
  const signInState = { from: returnLocation };

  const registrationMessage = !registrationOpen
    ? now < registrationOpensAt
      ? `Registration opens ${registrationOpensAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}.`
      : 'Registration for this event is closed.'
    : !ticketAvailable
      ? 'Tickets are currently sold out.'
      : 'Registration is open.';
  const vendorApplicationMessage = totalVendorStands === 0
    ? 'Vendor spaces are not offered for this event.'
    : event.status !== 'PUBLISHED'
      ? 'Vendor applications are unavailable for this event.'
      : availableVendorStands === 0
        ? 'All vendor spaces have been allocated.'
        : vendorApplicationsOpen
          ? 'Applications are open.'
          : now < registrationOpensAt
            ? `Applications open ${formatDateTime(registrationOpensAt)}.`
            : 'Applications are closed.';

  return (
    <PageWrapper appearance="light">
      <div className="min-h-full bg-neutral-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Link
              to={fromAttendees ? '/for/attendees' : '/events'}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-neutral-700 transition hover:bg-white hover:text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {fromAttendees ? 'For attendees' : 'Browse events'}
            </Link>
            <span className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-semibold text-neutral-600">
              Guest event details
            </span>
          </div>

          <article className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm sm:rounded-3xl">
            <PublicEventCover
              title={event.title}
              category={event.category}
              imageUrl={event.bannerImageUrl}
              showTitle={false}
              className="h-52 sm:h-64 lg:h-80"
            />

            <div className="grid gap-8 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10 lg:p-9">
              <div className="min-w-0 space-y-8">
                <header>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={event.status} context="event" />
                    <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800">
                      {event.category}
                    </span>
                    <span className="text-xs text-neutral-500">
                      {event.eventType === 'IN_PERSON' ? 'In person' : event.eventType === 'HYBRID' ? 'Hybrid' : 'Online'}
                    </span>
                  </div>
                  <h1 className="font-heading mt-4 text-3xl font-bold leading-tight tracking-tight text-neutral-950 sm:text-4xl">
                    {event.title}
                  </h1>
                  <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-7 text-neutral-600 sm:text-base">
                    {event.description}
                  </p>
                </header>

                <section aria-label="Event information" className="grid gap-3 sm:grid-cols-2">
                  <div className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                    <CalendarDays size={18} className="mt-0.5 shrink-0 text-brand-700" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-neutral-950">
                        {start.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-600">
                        <Clock3 size={13} aria-hidden="true" />
                        {start.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                        {' – '}
                        {end.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                    <MapPin size={18} className="mt-0.5 shrink-0 text-brand-700" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-neutral-950">{event.venue || 'Online event'}</p>
                      {event.venue && (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block text-xs font-semibold text-rose-700 hover:text-rose-800"
                        >
                          View location
                        </a>
                      )}
                    </div>
                  </div>
                </section>

                {(event.directions || event.parkingInformation) && (
                  <section className="grid gap-4 sm:grid-cols-2">
                    {event.directions && (
                      <div>
                        <h2 className="text-sm font-bold text-neutral-950">Getting there</h2>
                        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-neutral-600">{event.directions}</p>
                      </div>
                    )}
                    {event.parkingInformation && (
                      <div>
                        <h2 className="text-sm font-bold text-neutral-950">Parking</h2>
                        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-neutral-600">{event.parkingInformation}</p>
                      </div>
                    )}
                  </section>
                )}

                {event.meetingDetails && (
                  <p className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-600">
                    Online joining details are shared with attendees after their booking is confirmed.
                  </p>
                )}

                <section aria-labelledby="guest-ticket-options">
                  <div className="mb-3 flex items-end justify-between gap-3">
                    <div>
                      <h2 id="guest-ticket-options" className="font-heading text-xl font-bold text-neutral-950">Ticket options</h2>
                      <p className="mt-1 text-sm text-neutral-500">Choose a ticket after signing in with an attendee account.</p>
                    </div>
                    <Ticket size={20} className="shrink-0 text-brand-700" aria-hidden="true" />
                  </div>
                  {event.ticketTypes.length ? (
                    <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200">
                      {event.ticketTypes.map(ticket => {
                        const available = ticket.availableQuantity > 0 && event.availableCapacity > 0;
                        return (
                          <li key={ticket.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                            <div>
                              <p className="text-sm font-semibold text-neutral-900">{ticket.name}</p>
                              {ticket.description && <p className="mt-1 text-sm text-neutral-600">{ticket.description}</p>}
                              <p className={`mt-1 text-xs font-medium ${available ? 'text-neutral-500' : 'text-rose-700'}`}>
                                {available ? `${ticket.availableQuantity} available` : 'Sold out'}
                              </p>
                            </div>
                            <p className="text-sm font-bold text-neutral-950">
                              {ticket.price === 0 ? 'Free' : formatPrice(ticket.price)}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-600">
                      Ticket information is not available yet.
                    </p>
                  )}
                </section>
              </div>

              <aside className="space-y-4">
                <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
                  <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Admission</p>
                  <p className="font-heading mt-2 text-3xl font-bold text-neutral-950">{startingPrice}</p>
                  <p className="mt-1 text-xs text-neutral-500">per ticket</p>

                  <div className="mt-5 flex items-center justify-between border-t border-neutral-100 pt-4 text-sm">
                    <span className="text-neutral-600">Places remaining</span>
                    <span className="font-semibold text-neutral-950">{Math.max(0, event.availableCapacity)}</span>
                  </div>
                  <p className={`mt-3 rounded-lg px-3 py-2.5 text-sm ${canBook ? 'bg-emerald-50 text-emerald-800' : 'bg-neutral-100 text-neutral-700'}`}>
                    {registrationMessage}
                  </p>

                  {canBook && !isAuthenticated ? (
                    <div className="mt-4 space-y-2">
                      <Link
                        to="/login"
                        state={signInState}
                        className="group flex min-h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-rose-600 to-orange-500 px-4 py-3 text-sm font-bold text-white transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                      >
                        Sign in to book
                        <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </Link>
                      <Link to="/register" state={signInState} className="block rounded-lg border border-neutral-200 px-4 py-2.5 text-center text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50">
                        Create an attendee account
                      </Link>
                    </div>
                  ) : canBook ? (
                    <p className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-600">
                      Ticket booking is available to attendee accounts.
                    </p>
                  ) : !isAuthenticated && registrationOpen && !ticketAvailable ? (
                    <Link to="/login" state={signInState} className="mt-4 block rounded-lg border border-neutral-200 px-4 py-2.5 text-center text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50">
                      Sign in to check waitlist options
                    </Link>
                  ) : null}
                </section>

                <section aria-labelledby="guest-vendor-opportunity" className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-2 text-brand-700">
                    <Store size={17} aria-hidden="true" />
                    <h2 id="guest-vendor-opportunity" className="text-sm font-bold text-neutral-950">Vendor information</h2>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-neutral-600">
                    Explore space, pricing, and application timing for showcasing your business at this event.
                  </p>

                  <dl className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-neutral-50 p-3">
                      <dt className="text-xs font-medium text-neutral-500">Stands available</dt>
                      <dd className="mt-1 text-lg font-bold text-neutral-950">
                        {availableVendorStands}<span className="text-sm font-medium text-neutral-500"> / {totalVendorStands}</span>
                      </dd>
                    </div>
                    <div className="rounded-xl bg-neutral-50 p-3">
                      <dt className="text-xs font-medium text-neutral-500">Base space rate</dt>
                      <dd className="mt-1 text-lg font-bold text-neutral-950">{formatPrice(event.vendorStandRatePerSqm)}<span className="text-xs font-semibold text-neutral-500"> / m²</span></dd>
                    </div>
                    <div className="rounded-xl bg-neutral-50 p-3">
                      <dt className="text-xs font-medium text-neutral-500">Event capacity</dt>
                      <dd className="mt-1 text-lg font-bold text-neutral-950">{Math.max(0, event.capacity).toLocaleString('en-ZA')}<span className="text-xs font-semibold text-neutral-500"> attendees</span></dd>
                    </div>
                    <div className="rounded-xl bg-neutral-50 p-3">
                      <dt className="text-xs font-medium text-neutral-500">Application window</dt>
                      <dd className="mt-1 text-xs font-semibold leading-5 text-neutral-800">
                        {formatDateTime(registrationOpensAt)} – {formatDateTime(registrationClosesAt)}
                      </dd>
                    </div>
                  </dl>

                  <p className={`mt-4 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    vendorApplicationsOpen && availableVendorStands > 0
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-neutral-100 text-neutral-700'
                  }`}>
                    {vendorApplicationMessage}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-neutral-500">
                    The rate is charged per square metre. Your final quote is confirmed during the application and may include selected add-ons and applicable tax.
                  </p>

                  {totalVendorStands > 0 && (
                    <Link
                      to={`/vendor/events/${event.id}/apply`}
                      state={signInState}
                      className="mt-4 flex min-h-10 items-center justify-center gap-2 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                    >
                      View vendor application
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                </section>

                <section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
                  <p className="text-xs font-semibold text-neutral-500">Hosted by</p>
                  <p className="mt-1 text-sm font-bold text-neutral-950">
                    {event.organizer ? `${event.organizer.firstname} ${event.organizer.lastname}` : 'Event organizer'}
                  </p>
                  {event.organizer?.email && (
                    <a href={`mailto:${event.organizer.email}`} className="mt-3 inline-flex text-sm font-semibold text-brand-700 hover:text-brand-800">
                      Contact organizer
                    </a>
                  )}
                </section>
              </aside>
            </div>
          </article>
        </div>
      </div>
    </PageWrapper>
  );
}

function formatPrice(amount: number): string {
  return `R${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2 })}`;
}

function formatDateTime(date: Date): string {
  return date.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });
}
