import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  ArrowRight, BadgeCheck, BarChart3, CalendarCheck, CalendarDays, Check, ChevronLeft, ChevronRight,
  ClipboardCheck, Compass, CreditCard, LayoutDashboard, Search, Store, Ticket, Users, type LucideIcon,
} from "lucide-react";

type AudienceContent = {
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  actionTo: string;
  image: string;
  imageAlt: string;
  imageLabel: string;
  imageNote: string;
  imageIcon: LucideIcon;
  theme: "rose" | "blue" | "amber";
  benefits: { title: string; description: string; icon: LucideIcon; image: string }[];
};

const audiences: Record<string, AudienceContent> = {
  attendees: {
    eyebrow: "For attendees",
    title: "Find your next event and make it a day to remember.",
    description: "Explore workshops, training sessions, and networking events. Book your place and keep your digital tickets together.",
    action: "Browse Events",
    actionTo: "/events?from=attendees",
    image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=85",
    imageAlt: "Audience gathered at a live conference",
    imageLabel: "Your next great day out",
    imageNote: "Discover events worth showing up for",
    imageIcon: Ticket,
    theme: "rose",
    benefits: [
      { title: "Discover published events", description: "Explore events currently available on EventMS.", icon: Compass, image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1600&q=85" },
      { title: "Browse event categories", description: "Find workshops, training, networking and more.", icon: Search, image: "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=1600&q=85" },
      { title: "Reserve tickets online", description: "Book your place through the event listing.", icon: CreditCard, image: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1600&q=85" },
      { title: "Keep digital tickets close", description: "Find your tickets together in your account.", icon: Ticket, image: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1600&q=85" },
      { title: "Stay ready for what's next", description: "Keep an eye on your upcoming event plans.", icon: CalendarCheck, image: "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?auto=format&fit=crop&w=1600&q=85" },
    ],
  },
  organisers: {
    eyebrow: "For organisers",
    title: "Bring your event together in one place.",
    description: "Publish events, manage attendee registrations, review vendor applications, and keep check-in organised.",
    action: "Create Events",
    actionTo: "/login",
    image: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1400&q=85",
    imageAlt: "Event team coordinating a conference",
    imageLabel: "Your event, at a glance",
    imageNote: "One place for the details that keep things moving",
    imageIcon: LayoutDashboard,
    theme: "rose",
    benefits: [
      { title: "Create and publish", description: "Build an event listing and make it available to guests.", icon: CalendarDays, image: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1600&q=85" },
      { title: "Track registrations", description: "Review attendee registrations and confirmations.", icon: Users, image: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1600&q=85" },
      { title: "Review applications", description: "Keep vendor applications connected to your events.", icon: ClipboardCheck, image: "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1600&q=85" },
      { title: "Organise check-in", description: "Use event check-in tools to welcome attendees.", icon: BadgeCheck, image: "https://images.unsplash.com/photo-1505236858219-8359eb29e329?auto=format&fit=crop&w=1600&q=85" },
      { title: "Monitor performance", description: "Review event activity from your organiser workspace.", icon: BarChart3, image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1600&q=85" },
    ],
  },
  vendors: {
    eyebrow: "For vendors",
    title: "Find the right events for your business.",
    description: "Browse published events with available vendor stands without an account. Create a vendor account when you are ready to apply.",
    action: "Browse Events",
    actionTo: "/events?stands=available",
    image: "https://media.timeout.com/images/106287344/image.jpg",
    imageAlt: "Vendors displaying products at an outdoor arts market",
    imageLabel: "Make your next connection",
    imageNote: "Find event opportunities that fit your business",
    imageIcon: Store,
    theme: "rose",
    benefits: [
      { title: "Find open opportunities", description: "Discover events accepting vendor applications.", icon: Compass, image: "https://media.timeout.com/images/106287344/image.jpg" },
      { title: "Compare event details", description: "Review opportunities and the stand rates listed.", icon: Search, image: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1600&q=85" },
      { title: "Apply for a stand", description: "Create an account when you are ready to apply.", icon: Store, image: "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1600&q=85" },
      { title: "Follow application status", description: "Keep track of your submitted applications.", icon: ClipboardCheck, image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1600&q=85" },
      { title: "Manage your profile", description: "Maintain your business details in one place.", icon: Users, image: "https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=1600&q=85" },
    ],
  },
};

const themeClasses = {
  rose: {
    eyebrow: "text-rose-700", glow: "bg-rose-200/70",
    button: "from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600", icon: "bg-rose-100 text-rose-700",
    bullet: "text-rose-600", panel: "from-rose-50 via-white to-orange-50", step: "bg-rose-600",
  },
  blue: {
    eyebrow: "text-blue-700", glow: "bg-sky-200/70",
    button: "from-blue-700 to-cyan-500 hover:from-blue-800 hover:to-cyan-600", icon: "bg-blue-100 text-blue-700",
    bullet: "text-blue-600", panel: "from-blue-50 via-white to-cyan-50", step: "bg-blue-700",
  },
  amber: {
    eyebrow: "text-amber-700", glow: "bg-amber-200/70",
    button: "from-amber-600 to-orange-500 hover:from-amber-700 hover:to-orange-600", icon: "bg-amber-100 text-amber-800",
    bullet: "text-amber-700", panel: "from-amber-50 via-white to-orange-50", step: "bg-amber-600",
  },
} as const;

export default function AudiencePage() {
  const { audience } = useParams();
  const content = audience ? audiences[audience] : undefined;
  const benefitsCount = content?.benefits.length ?? 0;
  const [activeSlide, setActiveSlide] = useState<{ audience?: string; index: number }>({ index: 0 });
  const activeBenefit = activeSlide.audience === audience ? activeSlide.index : 0;

  useEffect(() => {
    if (!audience || benefitsCount < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      setActiveSlide(current => {
        const currentIndex = current.audience === audience ? current.index : 0;
        return { audience, index: (currentIndex + 1) % benefitsCount };
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [audience, benefitsCount]);

  if (!content) return <Navigate to="/missing-page" replace />;

  const colors = themeClasses[content.theme];
  const ImageIcon = content.imageIcon;
  const showPreviousBenefit = () => setActiveSlide({
    audience,
    index: (activeBenefit - 1 + benefitsCount) % benefitsCount,
  });
  const showNextBenefit = () => setActiveSlide({
    audience,
    index: (activeBenefit + 1) % benefitsCount,
  });
  const selectBenefit = (index: number) => setActiveSlide({ audience, index });

  return (
    <div className="min-h-screen overflow-hidden bg-white text-neutral-950">
      <main>
        <section className={`page-container relative isolate overflow-hidden bg-gradient-to-br ${colors.panel}`}>
          <div aria-hidden="true" className={`absolute -right-24 -top-28 -z-10 size-96 rounded-full ${colors.glow} opacity-50 blur-3xl`} />
          <div className="grid min-h-[610px] items-center gap-10 py-12 sm:py-16 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 lg:py-20">
            <div className="relative z-10 max-w-2xl">
              <p className={`text-xs font-bold uppercase tracking-[0.16em] ${colors.eyebrow}`}>{content.eyebrow}</p>
              <h1 className="font-heading mt-6 text-4xl font-black leading-[1.06] tracking-[-0.045em] text-neutral-950 sm:text-5xl lg:text-[3.75rem]">{content.title}</h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-neutral-600 sm:text-lg sm:leading-8">{content.description}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to={content.actionTo} className={`group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r px-6 text-sm font-bold text-white shadow-lg shadow-neutral-900/10 transition hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${colors.button}`}>
                  {content.action}<ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2.5 text-sm font-medium text-neutral-600">
                {content.benefits.slice(0, 3).map(benefit => (
                  <li key={benefit.title} className="inline-flex items-center gap-1.5">
                    <Check aria-hidden="true" className={`size-4 ${colors.bullet}`} />
                    {benefit.title}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto w-full max-w-[650px] lg:ml-auto">
              <div aria-hidden="true" className={`absolute -inset-4 rounded-[2rem] ${colors.glow} opacity-50 blur-2xl`} />
              <div className="relative h-[350px] overflow-hidden rounded-[1.75rem] border-[6px] border-white shadow-2xl shadow-neutral-900/15 sm:h-[440px]">
                <img src={content.image} alt={content.imageAlt} className="absolute inset-0 size-full object-cover" />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-neutral-950/75 via-neutral-950/5 to-neutral-950/10" />
                <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/50 bg-white/90 px-3 py-2 text-xs font-bold text-neutral-800 shadow-lg backdrop-blur sm:left-7 sm:top-7">
                  <span className={`flex size-7 items-center justify-center rounded-full ${colors.icon}`}><ImageIcon aria-hidden="true" className="size-4" /></span>
                  EventMS · {content.eyebrow.replace("For ", "")}
                </div>
                <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-white/30 bg-white/95 p-4 shadow-xl backdrop-blur-md sm:inset-x-7 sm:bottom-7 sm:p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-neutral-500">{content.imageLabel}</p>
                  <p className="mt-1 text-lg font-extrabold tracking-tight text-neutral-900 sm:text-xl">{content.imageNote}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                      <CalendarDays aria-hidden="true" className={`size-4 ${colors.bullet}`} />
                      Everything connected
                    </span>
                    <span className={`flex size-8 items-center justify-center rounded-full ${colors.icon}`}><ArrowRight aria-hidden="true" className="size-4" /></span>
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-4 -right-2 hidden items-center gap-3 rounded-2xl border border-neutral-100 bg-white p-3.5 shadow-xl sm:flex sm:-right-5">
                <span className={`flex size-10 items-center justify-center rounded-xl ${colors.icon}`}><Check aria-hidden="true" className="size-5" /></span>
                <span>
                  <span className="block text-sm font-bold text-neutral-900">One connected platform</span>
                  <span className="block text-xs text-neutral-500">Tools for every event role</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="page-container py-16 sm:py-20" aria-labelledby="benefits-heading">
          <div className="mx-auto max-w-2xl text-center">
            <p className={`text-xs font-bold uppercase tracking-[0.16em] ${colors.eyebrow}`}>Made for your role</p>
            <h2 id="benefits-heading" className="mt-3 text-3xl font-black tracking-tight text-neutral-950 sm:text-4xl">Everything you need to move forward</h2>
            <p className="mt-4 text-base leading-7 text-neutral-600">EventMS brings the next steps for your events into one clear place.</p>
          </div>

          <div className="relative mt-10" role="region" aria-roledescription="carousel" aria-label={`${content.eyebrow} benefits`}>
            <div className="relative h-[330px] overflow-hidden rounded-[1.75rem] bg-neutral-950 shadow-xl sm:h-[390px] lg:h-[430px]">
              <img
                key={content.benefits[activeBenefit].image}
                src={content.benefits[activeBenefit].image}
                alt=""
                aria-hidden="true"
                onError={event => {
                  if (event.currentTarget.src !== content.image) event.currentTarget.src = content.image;
                }}
                className="absolute inset-0 size-full object-cover"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-neutral-950/90 via-neutral-950/65 to-neutral-950/20" />
              <div className="absolute inset-0 flex transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translateX(-${activeBenefit * 100}%)` }}>
                {content.benefits.map(({ title, description, icon: Icon }, index) => (
                  <article
                    key={title}
                    aria-hidden={index !== activeBenefit}
                    aria-roledescription="slide"
                    aria-label={`${index + 1} of ${content.benefits.length}`}
                    className="flex w-full shrink-0 items-center px-7 py-12 text-white sm:px-14 lg:px-20"
                  >
                    <div className="max-w-xl">
                      <div className="flex items-center gap-3">
                        <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm"><Icon aria-hidden="true" className="size-5" /></span>
                        <span className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">Benefit {String(index + 1).padStart(2, "0")}</span>
                      </div>
                      <h3 className="mt-6 text-2xl font-black tracking-tight text-white sm:text-4xl">{title}</h3>
                      <p className="mt-3 max-w-lg text-sm leading-6 text-white/80 sm:text-base sm:leading-7">{description}</p>
                    </div>
                  </article>
                ))}
              </div>

              <button type="button" onClick={showPreviousBenefit} aria-label="Previous benefit" className="absolute left-3 top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-950/55 text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-neutral-950/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:left-5 sm:size-12">
                <ChevronLeft aria-hidden="true" className="size-6" />
              </button>
              <button type="button" onClick={showNextBenefit} aria-label="Next benefit" className="absolute right-3 top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-950/55 text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-neutral-950/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:right-5 sm:size-12">
                <ChevronRight aria-hidden="true" className="size-6" />
              </button>

              <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center gap-2 px-4 pb-5" aria-label="Choose a benefit">
                {content.benefits.map((benefit, index) => (
                  <button
                    key={benefit.title}
                    type="button"
                    onClick={() => selectBenefit(index)}
                    aria-label={`Show benefit ${index + 1}: ${benefit.title}`}
                    aria-current={index === activeBenefit ? "true" : undefined}
                    className={`h-2.5 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${index === activeBenefit ? "w-8 bg-white" : "w-2.5 bg-white/55 hover:bg-white/80"}`}
                  />
                ))}
              </div>
            </div>
            <p className="sr-only" aria-live="polite">
              {content.benefits[activeBenefit].title}: {content.benefits[activeBenefit].description}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
