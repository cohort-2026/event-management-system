import type { ReactNode } from 'react';
import { DashboardMenuButton } from '@/components/layout/RoleSidebar';

export default function DashboardNavbar({
  title,
  actions,
}: {
  title: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="dashboard-navbar sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-3 border-b border-neutral-200 bg-white px-4 py-3 sm:flex-nowrap sm:px-6">
      <DashboardMenuButton />
      <div className="min-w-0 flex-1">{title}</div>
      {actions && <div className="ml-auto flex min-w-0 shrink-0 items-center justify-end gap-2">{actions}</div>}
    </header>
  );
}
