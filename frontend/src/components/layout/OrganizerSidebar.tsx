import { BarChart3, Bell, CalendarDays, ClipboardCheck, CreditCard, LayoutDashboard, Plus, Building2 } from 'lucide-react';
import RoleSidebar, { type RoleNavigationItem } from '@/components/layout/RoleSidebar';

const items: RoleNavigationItem[] = [
  { label: 'Overview', to: '/organizer', icon: <LayoutDashboard size={18} />, end: true },
  { label: 'Create event', to: '/organizer/events/new', icon: <Plus size={18} /> },
  { label: 'My events', to: '/organizer/events', icon: <CalendarDays size={18} />, isActive: path => path === '/organizer/events' || (path.startsWith('/organizer/events/') && path !== '/organizer/events/new' && !path.endsWith('/check-in')) },
  { label: 'Check-in', to: '/organizer/check-in', icon: <ClipboardCheck size={18} />, isActive: path => path === '/organizer/check-in' || /^\/organizer\/events\/[^/]+\/check-in$/.test(path) },
  // { label: 'Stand payments', to: '/organizer/payments', icon: <CreditCard size={18} /> },
  // { label: 'Vendors', to: '/organizer/vendors', icon: <Store size={18} /> },
  { label: 'Reports', to: '/organizer/reports', icon: <BarChart3 size={18} /> },
  { label: 'Notifications', to: '/organizer/notifications', icon: <Bell size={18} /> },
  { label: 'Profile Organization', to: '/organizer/profile', icon: <Building2 size={18} /> },
];

export default function OrganizerSidebar({ beforeSignOut }: { beforeSignOut?: () => Promise<boolean> }) {
  return <RoleSidebar role="Organizer" items={items} profileTo="/organizer/profile" beforeSignOut={beforeSignOut} />;
}
