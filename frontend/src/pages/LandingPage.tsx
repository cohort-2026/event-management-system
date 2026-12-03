import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import axios from "axios";
import { ArrowRight, CalendarDays, MapPin, Ticket } from "lucide-react";
import { useAuth } from "@/context/useAuth";
import { getEvents } from "@/services/eventService";
import type { Event } from "@/types/event";
import PublicEventCover from "@/components/app/PublicEventCover";

export default function LandingPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");

  useEffect(() => {
    let active = true;
    getEvents()
      .then(response => {
        if (active) setEvents(response.data.data);
      })
      .catch(error => {
        if (active) {
          setEventsError(axios.isAxiosError(error)
            ? error.response?.data?.message ?? "Events could not be loaded."
            : "Events could not be loaded.");
        }
      })
      .finally(() => {
        if (active) setEventsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const upcomingEvents = useMemo(() => events
    .filter(event => event.status === "PUBLISHED" && new Date(event.startTime) > new Date())
    .sort((first, second) => new Date(first.startTime).getTime() - new Date(second.startTime).getTime()), [events]);
  const eventCountLabel = eventsLoading
    ? "Find your next great day out"
    : eventsError
      ? "Explore upcoming events"
      : `${upcomingEvents.length} upcoming event${upcomingEvents.length === 1 ? "" : "s"}`;

  if (user) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-white text-[#0c0a09]">
      <a
        href="#main-content"
        className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:m-0 focus:h-auto focus:w-auto focus:overflow-visible focus:whitespace-normal focus:[clip:auto] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-neutral-900 focus:shadow-lg"
      >
        Skip to main content
      </a>
      <main id="main-content">
        <section className="relative isolate overflow-hidden bg-[#0c0a09] text-white">
          <div aria-hidden="true" className="absolute -right-32 -top-40 z-0 size-[34rem] rounded-full border-[70px] border-[#e11d48]/20" />
          <div className="page-container relative z-10 grid min-h-[calc(100svh-8rem)] items-center gap-10 py-12 sm:py-16 lg:grid-cols-[.95fr_1.05fr] lg:gap-14">
            <div className="relative z-10 flex flex-col items-start">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#fff1f2]">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[#f97316]" />
                {eventCountLabel}
              </p>
              <h1 className="font-heading mt-6 max-w-2xl text-5xl font-extrabold leading-[.98] tracking-[-.045em] text-white sm:text-6xl lg:text-7xl">
                Make plans.<br />Make <span className="text-[#fb7185]">memories.</span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-stone-300 sm:text-lg">
                Workshops, training days and networking evenings in one place. Find your people, book a place, and show up for something good.
              </p>
              <div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link to="/events" className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-[#e11d48] px-5 text-sm font-bold text-white shadow-lg shadow-rose-950/30 transition hover:bg-[#be123c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  Browse events <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <Link to="/for/organisers" className="inline-flex h-12 items-center justify-center rounded-md border border-white/35 px-5 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  Host an event
                </Link>
              </div>
              <div className="mt-7 flex items-center gap-2 text-sm text-stone-300">
                <Ticket aria-hidden="true" className="size-4 text-[#fb7185]" />
                <span>Tickets, vendor stands, and event tools together.</span>
              </div>
            </div>

            <div className="relative mx-auto h-[300px] w-full max-w-[620px] sm:h-[430px] lg:h-[500px]" aria-label="Featured upcoming events">
              <div aria-hidden="true" className="absolute inset-x-8 inset-y-6 rotate-3 border border-white/20 bg-[#f97316]/10" />
              {upcomingEvents.slice(1, 2).map(event => <SpotlightEvent key={event.id} event={event} className="right-1 top-4 h-[210px] w-[65%] rotate-[5deg] sm:right-2 sm:top-7 sm:h-[320px]" />)}
              {upcomingEvents.slice(0, 1).map(event => <SpotlightEvent key={event.id} event={event} className="left-1 top-16 z-10 h-[210px] w-[68%] -rotate-[4deg] sm:left-2 sm:top-20 sm:h-[330px]" />)}
              {!upcomingEvents.length && !eventsLoading && (
                <div className="absolute inset-x-4 inset-y-8 overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-br from-[#9f1239] to-[#f97316] p-5 text-white shadow-2xl sm:inset-x-8 sm:inset-y-12 sm:p-8">
                  <div aria-hidden="true" className="absolute inset-0 opacity-30 [background-image:repeating-radial-gradient(circle_at_80%_18%,transparent_0_13px,rgba(255,255,255,.5)_14px_16px,transparent_17px_27px)]" />
                  <div className="relative flex h-full flex-col justify-between">
                    <span className="flex size-11 items-center justify-center rounded-lg bg-white/20"><CalendarDays aria-hidden="true" className="size-5" /></span>
                    <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-white/80">Make room for</p><p className="font-heading mt-1 max-w-[280px] text-2xl font-extrabold leading-tight sm:text-4xl">something worth showing up for.</p></div>
                  </div>
                </div>
              )}
              {eventsLoading && <div className="absolute inset-x-8 inset-y-12 animate-pulse rounded-2xl bg-stone-800" />}
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-stone-200 bg-white py-5">
        <div className="page-container text-center text-xs text-stone-600">
          © {new Date().getFullYear()} EventMS. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

function SpotlightEvent({ event, className }: { event: Event; className: string }) {
  const date = new Date(event.startTime);
  const month = date.toLocaleDateString("en-ZA", { month: "short" }).toUpperCase();
  const day = date.toLocaleDateString("en-ZA", { day: "2-digit" });
  return (
    <Link to={`/events/${event.id}`} aria-label={`View ${event.title}`} className={`absolute block overflow-hidden rounded-2xl border border-white/70 !text-white shadow-2xl transition-transform hover:scale-[1.02] ${className}`}>
      <PublicEventCover title={event.title} category={event.category} imageUrl={event.bannerImageUrl} showTitle={false} className="h-full" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0c0a09]/80 via-transparent to-[#0c0a09]/15" />
      <div className="absolute inset-0 flex flex-col justify-between p-3 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-md bg-white px-2 py-1 text-center text-[9px] font-bold leading-tight text-[#0c0a09] shadow-sm">
            {month}<span className="block text-sm">{day}</span>
          </span>
          <span className="max-w-[65%] truncate rounded-full bg-[#0c0a09]/70 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">{event.category}</span>
        </div>
        <div className="relative z-10">
          <p className="font-heading line-clamp-2 text-xl font-extrabold leading-tight text-white sm:text-2xl">{event.title}</p>
          <p className="mt-1 flex items-center gap-1 text-[10px] font-medium text-white">
            <MapPin aria-hidden="true" className="size-3 shrink-0" /><span className="truncate">{event.venue}</span>
          </p>
        </div>
      </div>
    </Link>
  );
}
