import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import type { Event } from '@/types/event';
import PublicEventCover from '@/components/app/PublicEventCover';

export default function EventCard({ event, vendorView = false, vendorApproved = false, vendorPublicView = false, fromUpcoming = false, fromAttendees = false, attendeeDashboard = false }: { event: Event; vendorView?: boolean; vendorApproved?: boolean; vendorPublicView?: boolean; fromUpcoming?: boolean; fromAttendees?: boolean; attendeeDashboard?: boolean }) {
  const date = new Date(event.startTime ?? event.date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
  const time = new Date(event.startTime).toLocaleTimeString('en-ZA', { hour: 'numeric', minute: '2-digit' });
  const now = new Date();
  const registrationOpensAt = new Date(event.registrationOpensAt ?? event.createdAt);
  const registrationClosesAt = new Date(event.registrationClosesAt ?? event.startTime);
  const applicationsOpen = event.status === 'PUBLISHED' && now >= registrationOpensAt && now < registrationClosesAt && new Date(event.startTime) > now;
  const registrationWindowLabel = now < registrationOpensAt
    ? `Registration opens ${registrationOpensAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}`
    : now < registrationClosesAt
      ? `Registration closes ${registrationClosesAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}`
      : `Registration closed ${registrationClosesAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}`;
  const filled = event.capacity - event.availableCapacity;
  const ticketFillPct = event.capacity > 0
    ? Math.max(0, Math.min(100, Math.round((filled / event.capacity) * 100)))
    : 0;
  const vendorFillPct = event.vendorStandsAvailable > 0
    ? Math.max(0, Math.min(100, Math.round(((event.vendorStandsAvailable - event.availableVendorStands) / event.vendorStandsAvailable) * 100)))
    : 0;
  const canApplyForStand = vendorView && vendorApproved && applicationsOpen && event.availableVendorStands > 0;
  const eventDetailPath = attendeeDashboard ? `/attendee/events/${event.id}` : `/events/${event.id}`;
  const actionLabel = canApplyForStand
    ? 'Apply for a stand'
    : vendorView
      ? 'View event'
      : fromAttendees
        ? 'Book tickets'
        : fromUpcoming
          ? 'View event'
          : 'Explore event';

  return (
    <Link
      to={eventDetailPath}
      aria-label={`${actionLabel}: ${event.title}`}
      className="group block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e11d48] focus-visible:ring-offset-2"
    >
      <article className="flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-all duration-200 group-hover:-translate-y-1 group-hover:border-brand-200 group-hover:shadow-md">
        <div className="relative h-44 overflow-hidden sm:h-48">
          <PublicEventCover title={event.title} category={event.category} imageUrl={event.bannerImageUrl} showTitle={false} className="h-full" />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-[#0c0a09]/90 to-transparent px-4 pb-3 pt-8 text-xs font-semibold text-white">
            <span>{date} · {time}</span>
            {vendorView && <span className="rounded-full bg-[#fff1f2] px-2.5 py-1 text-[10px] font-bold text-[#9f1239]">Vendor event</span>}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-3 p-5">
          <h3 className="font-heading line-clamp-2 text-lg font-bold leading-snug text-neutral-950 transition-colors group-hover:text-brand-800">
            {event.title}
          </h3>

          <p className="flex-1 line-clamp-2 text-sm leading-relaxed text-neutral-600">{event.description}</p>

          <div className="flex flex-col gap-1.5 border-t border-neutral-200 pt-3">
            <div className="flex items-center gap-1.5 text-xs text-neutral-700">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
              <span className="truncate">{event.venue}</span>
            </div>
            <p className="text-xs text-neutral-600">{registrationWindowLabel}</p>
          </div>

          {vendorView && (
            <p className={`rounded-lg px-3 py-2 text-xs font-bold ${applicationsOpen && event.availableVendorStands > 0 ? 'bg-rose-50 text-rose-900' : 'bg-neutral-100 text-neutral-700'}`}>
              {!applicationsOpen
                ? now < registrationOpensAt
                  ? `Vendor applications open ${registrationOpensAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}`
                  : `Vendor applications closed ${registrationClosesAt.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}`
                : event.availableVendorStands === 0
                  ? 'No vendor stands available'
                  : vendorApproved
                    ? `${event.availableVendorStands} vendor stand${event.availableVendorStands === 1 ? '' : 's'} available`
                    : vendorPublicView
                      ? `${event.availableVendorStands} vendor stand${event.availableVendorStands === 1 ? '' : 's'} available`
                      : 'Approval required to apply'}
            </p>
          )}

          <div className="flex items-center justify-between gap-3">
            {!vendorView && (
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${event.isFree ? 'bg-rose-50 text-rose-800' : 'bg-orange-50 text-orange-900'}`}>
                {event.isFree ? 'Free' : `From R${event.price ?? '—'}`}
              </span>
            )}
            <div className="flex items-center gap-2">
              <div className="h-2 w-20 overflow-hidden rounded-full bg-neutral-200">
                <div
                  className={`h-full rounded-full bg-gradient-to-r from-[#e11d48] to-[#f97316] transition-[width]`}
                  style={{ width: `${vendorView ? vendorFillPct : ticketFillPct}%` }}
                />
              </div>
              <span className="text-xs font-semibold text-neutral-700">{vendorView ? `${event.availableVendorStands} stands left` : `${event.availableCapacity} tickets left`}</span>
            </div>
          </div>

          <div className="mt-auto flex justify-end border-t border-neutral-100 pt-3">
            <span className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white transition group-hover:brightness-95 ${vendorView ? 'bg-neutral-950 group-hover:bg-neutral-800' : 'bg-gradient-to-r from-rose-600 to-orange-500'}`}>
              {actionLabel}
              <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
}
