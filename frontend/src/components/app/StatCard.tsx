import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon: ReactNode;
  color?: 'brand' | 'emerald' | 'amber' | 'rose' | 'purple';
  appearance?: 'default' | 'analytics' | 'organizer' | 'organizer-warm' | 'organizer-blue' | 'organizer-purple' | 'organizer-dark';
}

export default function StatCard({ label, value, sub, icon }: StatCardProps) {
  return (
    <div className="flex min-w-0 items-start gap-4 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700">{icon}</div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-neutral-500">{label}</p>
        <p className="mt-1 break-words text-2xl font-bold tracking-tight text-neutral-900">{value}</p>
        {sub && <p className="mt-1 text-xs text-neutral-500">{sub}</p>}
      </div>
    </div>
  );
}
