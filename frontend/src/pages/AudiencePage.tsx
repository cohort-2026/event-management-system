import { Link, Navigate, useParams } from "react-router-dom";
import {
  ArrowRight, BadgeCheck, BarChart3, CalendarCheck, CalendarDays, ClipboardCheck, Compass, CreditCard,
  LayoutDashboard, Search, Store, Ticket, Users, type LucideIcon,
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
  if (!content) return <Navigate to="/missing-page" replace />;

  const colors = themeClasses[content.theme];
  const ImageIcon = content.imageIcon;
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-950">
      <main className="page-container py-8 sm:py-14">
        <section className="relative isolate mx-auto flex min-h-[24rem] max-w-6xl items-end overflow-hidden rounded-2xl bg-neutral-950 px-6 py-8 text-white sm:min-h-[30rem] sm:px-10 sm:py-12 lg:px-14">
          <img src={content.image} alt={content.imageAlt} className="absolute inset-0 size-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-neutral-950/90 via-neutral-950/65 to-neutral-950/15" />
          <span aria-hidden="true" className={`absolute -right-10 -top-20 size-72 rotate-12 rounded-full blur-3xl sm:size-96 ${colors.glow}`} />
          <div className="relative z-10 grid w-full items-end gap-8 lg:grid-cols-[1fr_auto]">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-neutral-950/30 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
                <ImageIcon aria-hidden="true" className="size-4" />
                {content.imageLabel}
              </span>
              <h1 className="font-heading mt-5 text-4xl font-extrabold leading-[1.03] tracking-tight text-white sm:text-6xl">{content.title}</h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">{content.description}</p>
              <p className="mt-4 flex items-center gap-2 text-sm font-medium text-white/80">
                <span aria-hidden="true" className={`size-2 rounded-full ${colors.step}`} />
                {content.imageNote}
              </p>
            </div>
            <Link to={content.actionTo} className={`inline-flex h-12 items-center justify-center gap-2 self-start rounded-lg bg-gradient-to-r px-5 text-sm font-bold text-white shadow-md transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:self-end ${colors.button}`}>
              {content.action}<ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
        <section aria-labelledby="audience-benefits-heading" className={`mt-8 rounded-2xl bg-gradient-to-br p-4 sm:p-6 ${colors.panel}`}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className={`text-xs font-semibold ${colors.eyebrow}`}>{content.eyebrow}</p>
              <h2 id="audience-benefits-heading" className="font-heading mt-1 text-2xl font-bold text-neutral-950">Everything you need to get started</h2>
            </div>
            <Link to={content.actionTo} className={`inline-flex items-center gap-2 text-sm font-semibold ${colors.eyebrow}`}>
              {content.action}<ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {content.benefits.map((benefit, index) => {
              const BenefitIcon = benefit.icon;
              return (
                <article key={benefit.title} className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="relative h-40 overflow-hidden">
                    <img src={benefit.image} alt="" className="size-full object-cover" loading="lazy" />
                    <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/65 to-transparent" />
                    <span className={`absolute bottom-3 left-3 flex size-8 items-center justify-center rounded-lg text-xs font-bold text-white ${colors.step}`}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="p-5">
                    <span className={`flex size-10 items-center justify-center rounded-lg ${colors.icon}`}>
                      <BenefitIcon aria-hidden="true" className="size-5" />
                    </span>
                    <h3 className="font-heading mt-4 text-base font-bold text-neutral-950">{benefit.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-neutral-600">{benefit.description}</p>
                    <span aria-hidden="true" className={`mt-4 block h-0.5 w-10 rounded-full ${colors.step}`} />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
