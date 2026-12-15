import type { ReactNode } from 'react';
import { DashboardNavigationProvider } from '@/components/layout/DashboardNavigationContext';
import RoleSidebar, { type RoleNavigationItem } from '@/components/layout/RoleSidebar';

export default function DashboardLayout({ role, items, profileTo, accountSubtitle, sidebarContent, children }: {
  role: string;
  items: RoleNavigationItem[];
  profileTo?: string;
  accountSubtitle?: string;
  sidebarContent?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DashboardNavigationProvider>
      <div className="dashboard-design flex min-h-dvh bg-neutral-100 text-neutral-950">
        <RoleSidebar role={role} items={items} profileTo={profileTo} accountSubtitle={accountSubtitle}>{sidebarContent}</RoleSidebar>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </DashboardNavigationProvider>
  );
}
