import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import axios from "axios";
import { ArrowRight, CalendarDays, MapPin, Ticket } from "lucide-react";
import { useAuth } from "@/context/useAuth";
import { getEvents } from "@/services/eventService";
import type { Event } from "@/types/event";

const eventArtwork: Record<string, string> = {
  Technology: "from-rose-500 via-red-500 to-orange-400",
  Training: "from-emerald-500 via-teal-500 to-cyan-400",
  Networking: "from-fuchsia-600 via-pink-500 to-orange-300",
  "Company Activity": "from-orange-500 via-amber-400 to-rose-400",
};

const categoryImages: Record<string, string> = {
  Networking: "https://images.unsplash.com/photo-1769798643237-8642a3fbe5bc?auto=format&fit=crop&w=1200&q=80",
  Workshop: "https://images.unsplash.com/photo-1655337690962-01ff848c057a?auto=format&fit=crop&w=1200&q=80",
  Training: "https://images.unsplash.com/photo-1571645163064-77faa9676a46?auto=format&fit=crop&w=1200&q=80",
  "Company Activities": "https://images.unsplash.com/photo-1774599661166-ae302f07dd37?auto=format&fit=crop&w=1200&q=80",
  "Company Activity": "https://images.unsplash.com/photo-1774599661166-ae302f07dd37?auto=format&fit=crop&w=1200&q=80",
};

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

  const categoryCards = Array.from(new Map(upcomingEvents.map(event => [event.category, event])).entries())
    .map(([category, event]) => ({ category, event, count: upcomingEvents.filter(item => item.category === category).length }));

  if (user) return <Navigate to="/" replace />;

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col bg-white dark:bg-neutral-950">
      <a
        href="#main-content"
        className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:m-0 focus:h-auto focus:w-auto focus:overflow-visible focus:whitespace-normal focus:[clip:auto] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-neutral-900 focus:shadow-lg"
      >
        Skip to main content
      </a>
      <main id="main-content" className="flex-1">
        <section className="flex min-h-[calc(100dvh-9rem)] items-center overflow-hidden bg-white dark:bg-neutral-950">
          <div className="page-container grid items-center gap-5 py-5 sm:gap-8 sm:py-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:py-8">
            <div className="flex flex-col items-start">
              <p className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-semibold !text-rose-700 ring-1 ring-rose-100 dark:bg-rose-950/40 dark:!text-rose-200 dark:ring-rose-900">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-rose-500" />
                {eventCountLabel}
              </p>
              <h1 className="font-heading mt-6 max-w-2xl text-5xl font-extrabold leading-[.98] tracking-[-.045em] text-white sm:text-6xl lg:text-7xl">
                Make plans.<br />Make <span className="text-[#fb7185]">memories.</span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-stone-300 sm:text-lg">
                Workshops, training days and networking evenings in one place. Find your people, book a place, and show up for something good.
              </p>
              <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link to="/upcoming" className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-gradient-to-r from-rose-600 to-orange-500 px-5 text-sm font-bold !text-white shadow-sm transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600">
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
        <section aria-label="Upcoming event categories" className="border-t border-neutral-100 bg-gradient-to-r from-rose-50 via-orange-50 to-sky-50 py-8 sm:py-10 dark:border-neutral-800 dark:from-neutral-900 dark:via-neutral-950 dark:to-neutral-900">
          <div className="page-container">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-700 dark:text-rose-300">Find your kind of event</p>
              </div>
              <Link to="/events" className="shrink-0 text-sm font-bold text-rose-700 hover:text-rose-800 dark:text-rose-300">All events <ArrowRight aria-hidden="true" className="ml-1 inline size-4" /></Link>
            </div>
            {categoryCards.length ? (
              <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3 sm:gap-4" aria-label="Event categories">
                {categoryCards.map(({ category, event, count }) => (
                  <Link key={category} to={`/events?category=${encodeURIComponent(category)}`} className={`group relative h-44 w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-br ${eventArtwork[category] ?? 'from-indigo-600 via-blue-600 to-cyan-500'} shadow-md transition hover:-translate-y-1 hover:shadow-xl sm:h-52 sm:w-[42%] lg:w-[30%]`}>
                    <img src={event.bannerImageUrl || categoryImages[category] || categoryImages.Networking} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/90 via-neutral-950/20 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                      <p className="text-lg font-extrabold">{category}</p>
                      <p className="mt-1 text-sm text-white/85">{count} upcoming event{count === 1 ? '' : 's'}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-white/80 bg-white/70 px-4 py-5 text-sm text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900/70 dark:text-neutral-300">New events by category will appear here. <Link to="/events" className="font-bold text-rose-700 underline dark:text-rose-300">Browse all events</Link></p>
            )}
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
  const artwork = eventArtwork[event.category] ?? "from-orange-500 via-rose-500 to-fuchsia-500";
  const image = event.bannerImageUrl || categoryImages[event.category] || categoryImages.Networking;

  return (
    <Link to={`/events/${event.id}`} aria-label={`View ${event.title}`} className={`absolute block overflow-hidden rounded-2xl border border-white/70 bg-gradient-to-br ${artwork} p-4 !text-white shadow-xl transition-transform hover:scale-[1.02] ${className}`}>
      <img src={image} alt={`${event.title} event`} className="absolute inset-0 size-full object-cover" />
      {!event.bannerImageUrl && !categoryImages[event.category] && (
        <div aria-hidden="true" className="absolute inset-0 opacity-35 [background-image:repeating-radial-gradient(circle_at_85%_12%,transparent_0_12px,rgba(255,255,255,.65)_13px_15px,transparent_16px_25px)]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/75 via-neutral-950/10 to-neutral-950/5" />
      <div className="relative flex h-full flex-col justify-between">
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
