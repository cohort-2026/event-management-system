import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, CalendarCheck, Store, Users } from "lucide-react";

const audiences = {
  attendees: {
    eyebrow: "For attendees",
    title: "Find your next event and make it a day to remember.",
    description: "Explore workshops, training sessions, and networking events. Book your place and keep your digital tickets together.",
    action: "Browse events",
    actionTo: "/events",
    icon: CalendarCheck,
    benefits: ["Discover published events in one place", "Reserve your spot online", "Keep your event tickets ready for check-in"],
  },
  organisers: {
    eyebrow: "For organisers",
    title: "Bring your event together in one place.",
    description: "Publish events, manage attendee registrations, review vendor applications, and keep check-in organised.",
    action: "Create events",
    actionTo: "/login",
    icon: Users,
    benefits: ["Create and publish event listings", "Track registrations and confirmations", "Review vendor applications and manage check-in"],
  },
  vendors: {
    eyebrow: "For vendors",
    title: "Find the right events for your business.",
    description: "Browse published events with available vendor stands without an account. Create a vendor account when you are ready to apply.",
    action: "Browse events",
    actionTo: "/events?stands=available",
    icon: Store,
    benefits: ["Discover events accepting vendor applications", "Create an account to apply for a stand", "Keep track of your applications"],
  },
} as const;

export default function AudiencePage() {
  const { audience } = useParams();
  const content = audience && audience in audiences ? audiences[audience as keyof typeof audiences] : null;
  if (!content) return <Navigate to="/missing-page" replace />;

  const Icon = content.icon;
  return (
    <div className="min-h-screen bg-[#fff1f2] text-[#0c0a09]">
      <main className="page-container py-8 sm:py-14">
        <section className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-2xl bg-[#0c0a09] px-6 py-10 text-white sm:px-10 sm:py-14 lg:px-14">
          <div aria-hidden="true" className="absolute -right-10 -top-20 z-0 size-72 rotate-12 border-[32px] border-[#e11d48]/35 sm:size-96" />
          <div className="relative z-10 grid items-end gap-8 lg:grid-cols-[1fr_auto]">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#fb7185]">{content.eyebrow}</p>
              <h1 className="font-heading mt-4 text-4xl font-extrabold leading-[1.03] tracking-tight text-white sm:text-6xl">{content.title}</h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-stone-300 sm:text-lg">{content.description}</p>
            </div>
            <Link to={content.actionTo} className="inline-flex h-12 items-center justify-center gap-2 self-start rounded-md bg-[#e11d48] px-5 text-sm font-bold text-white shadow-lg transition hover:bg-[#be123c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:self-end">
              {content.action}<ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
        <section aria-label="How it works" className="mt-8 grid gap-4 sm:grid-cols-3">
            {content.benefits.map((benefit, index) => (
              <article key={benefit} className="relative overflow-hidden rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
                <span aria-hidden="true" className="font-heading absolute -right-2 -top-6 text-7xl font-black text-[#fff1f2]">0{index + 1}</span>
                <span className="relative flex size-11 items-center justify-center rounded-lg bg-[#fff1f2] text-[#9f1239]">
                  {index === 0 ? <Icon aria-hidden="true" className="size-5" /> : <span className="text-sm font-black">0{index + 1}</span>}
                </span>
                <h2 className="font-heading mt-5 text-base font-bold leading-snug text-[#0c0a09]">{benefit}</h2>
              </article>
            ))}
        </section>
      </main>
    </div>
  );
}
