import { Bell, CalendarDays, CreditCard, FileText, LayoutDashboard, Store, Users } from 'lucide-react';
import RoleSidebar, { DashboardMenuButton, type RoleNavigationItem } from '@/components/layout/RoleSidebar';
import { useVendorApplicationCount } from '@/hooks/useVendorApplicationCount';

export default function VendorSidebar({ accountSubtitle }: { accountSubtitle?: string }) {
  const { count, error } = useVendorApplicationCount();
  const items: RoleNavigationItem[] = [
    { label: 'Overview', to: '/vendor', icon: <LayoutDashboard size={18} />, end: true },
    { label: 'Find events', to: '/vendor/events', icon: <CalendarDays size={18} /> },
    { label: 'My applications', to: '/vendor/applications', icon: <FileText size={18} />, count: error ? '!' : count },
    { label: 'Payment history', to: '/vendor/payments', icon: <CreditCard size={18} /> },
    { label: 'Staff passes', to: '/vendor/staff', icon: <Users size={18} /> },
    { label: 'Business profile', to: '/vendor/profile', icon: <Store size={18} /> },
    { label: 'Notifications', to: '/vendor/notifications', icon: <Bell size={18} /> },
  ];
  return <RoleSidebar role="Vendor" items={items} profileTo="/vendor/profile" accountSubtitle={accountSubtitle}>{error && <p role="alert" className="px-3 pt-2 text-xs text-rose-700">{error}</p>}</RoleSidebar>;
}

export function VendorMenuButton() {
  return <DashboardMenuButton />;
}
