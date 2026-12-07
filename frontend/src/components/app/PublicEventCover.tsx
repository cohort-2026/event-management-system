import { BriefcaseBusiness, Lightbulb, Sparkles, UsersRound, Wrench } from 'lucide-react';

const coverThemes: Record<string, { gradient: string; accent: string; Icon: typeof Lightbulb; motif: string }> = {
  technology: { gradient: 'from-[#0c0a09] via-[#3f121b] to-[#e11d48]', accent: 'text-[#fb7185]', Icon: Lightbulb, motif: 'tech' },
  training: { gradient: 'from-[#7f1d1d] via-[#e11d48] to-[#f97316]', accent: 'text-[#fff1f2]', Icon: Sparkles, motif: 'training' },
  workshop: { gradient: 'from-[#9a3412] via-[#f97316] to-[#e11d48]', accent: 'text-[#ffedd5]', Icon: Wrench, motif: 'workshop' },
  networking: { gradient: 'from-[#0c0a09] via-[#881337] to-[#e11d48]', accent: 'text-[#fda4af]', Icon: UsersRound, motif: 'networking' },
  'company activity': { gradient: 'from-[#292524] via-[#9f1239] to-[#f97316]', accent: 'text-[#fed7aa]', Icon: BriefcaseBusiness, motif: 'company' },
  'company activities': { gradient: 'from-[#292524] via-[#9f1239] to-[#f97316]', accent: 'text-[#fed7aa]', Icon: BriefcaseBusiness, motif: 'company' },
};

export default function PublicEventCover({
  title,
  category,
  imageUrl,
  className = '',
  showTitle = true,
}: {
  title: string;
  category: string;
  imageUrl?: string | null;
  className?: string;
  showTitle?: boolean;
}) {
  const theme = coverThemes[category.toLowerCase()] ?? {
    gradient: 'from-[#0c0a09] via-[#9f1239] to-[#f97316]',
    accent: 'text-[#fff1f2]',
    Icon: Sparkles,
    motif: 'default',
  };
  const Icon = theme.Icon;

  return (
    <div className={`group relative isolate overflow-hidden bg-gradient-to-br ${theme.gradient} ${className}`}>
      {imageUrl ? (
        <img src={imageUrl} alt={`${title} event`} className="absolute inset-0 z-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      ) : (
        <>
          <div aria-hidden="true" className={`absolute inset-0 z-0 ${theme.motif === 'tech' ? '[background-image:linear-gradient(rgba(255,255,255,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.07)_1px,transparent_1px)] [background-size:28px_28px]' : theme.motif === 'networking' ? '[background-image:radial-gradient(circle_at_25%_30%,rgba(255,255,255,.35)_0_2px,transparent_3px),radial-gradient(circle_at_65%_65%,rgba(255,255,255,.25)_0_2px,transparent_3px)] [background-size:42px_42px]' : '[background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.12)_0_2px,transparent_2px_18px)]'}`} />
          <span aria-hidden="true" className="absolute -right-12 -top-20 z-0 size-64 rotate-12 rounded-[2.5rem] border-[28px] border-white/10 sm:size-80" />
          <span aria-hidden="true" className="absolute -bottom-20 left-[28%] z-0 size-48 rounded-full bg-[#f97316]/35 blur-2xl sm:size-64" />
        </>
      )}
      <div aria-hidden="true" className={`absolute inset-0 z-0 ${imageUrl ? 'bg-gradient-to-r from-[#0c0a09]/80 via-[#0c0a09]/30 to-transparent' : 'bg-[#0c0a09]/15'}`} />
      <div className="relative z-10 flex h-full flex-col justify-between p-5 text-white sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex max-w-[75%] items-center gap-2 rounded-full border border-white/30 bg-[#0c0a09]/40 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm">
            <Icon aria-hidden="true" className={`size-4 shrink-0 ${theme.accent}`} />
            <span className="truncate">{category}</span>
          </span>
          <span className="font-heading hidden text-[10px] font-black uppercase tracking-[.24em] text-white/75 sm:inline">EventMS / Live</span>
        </div>
        <div className="max-w-3xl">
          <p className="font-heading mb-2 text-[10px] font-bold uppercase tracking-[.22em] text-white/75 sm:text-xs">Make a day of it</p>
          {showTitle && <h2 className="font-heading text-2xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-4xl lg:text-5xl">{title}</h2>}
        </div>
      </div>
    </div>
  );
}
