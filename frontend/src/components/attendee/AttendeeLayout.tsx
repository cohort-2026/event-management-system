import type { ReactNode } from 'react';
import { Bell, CalendarDays, LayoutDashboard, Ticket, CalendarCheck } from 'lucide-react';
import NotificationBell from '@/components/layout/NotificationBell';
import DashboardLayout from '@/components/layout/DashboardLayout';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import { type RoleNavigationItem } from '@/components/layout/RoleSidebar';
import { useAuth } from '@/context/useAuth';

interface AttendeeLayoutProps {
  children: ReactNode;
  mainClassName?: string;
}

export default function AttendeeLayout(props: AttendeeLayoutProps) {
  return <AttendeeDashboardLayout {...props} />;
}

const dashboardItems: RoleNavigationItem[] = [
  { label: 'Overview', to: '/attendee', icon: <LayoutDashboard size={18} />, end: true },
  { label: 'My bookings', to: '/attendee/bookings', icon: <CalendarCheck size={18} /> },
  { label: 'All events', to: '/attendee/events', icon: <CalendarDays size={18} /> },
  { label: 'Ticket', to: '/attendee/tickets', icon: <Ticket size={18} /> },
  { label: 'Notifications', to: '/attendee/notifications', icon: <Bell size={18} /> },
];

function AttendeeDashboardLayout({ children, mainClassName = 'mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6' }: AttendeeLayoutProps) {
  const { user } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return (
    <DashboardLayout role="Attendee" items={dashboardItems}>
      <DashboardNavbar
        title={<p className="font-heading truncate text-base font-bold text-neutral-900 sm:text-xl">{greeting}{user?.firstname ? `, ${user.firstname}` : ''}</p>}
        actions={<NotificationBell compact />}
      />
      <main className={mainClassName}>{children}</main>
    </DashboardLayout>
  );
}
