import { CheckCircle2 } from 'lucide-react';

export default function PublishedEventNotice({ eventTitle }: { eventTitle: string }) {
  return (
    <section role="status" aria-label="Event published" className="mb-5 flex items-start gap-4 rounded-xl border border-emerald-900 bg-[#14251b] p-5">
      <CheckCircle2 aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-emerald-400" />
      <div>
        <h2 className="font-bold text-white">Your event is now live</h2>
        <p className="mt-1 text-sm leading-6 text-emerald-400">
          <span className="font-semibold">{eventTitle}</span> is published. Attendees can see it and book tickets.
        </p>
        <p className="mt-1 text-sm leading-6 text-emerald-400">New event stand open for vendors</p>
      </div>
    </section>
  );
}
