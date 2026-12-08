import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { BarChart3, Bell, LayoutDashboard, Shield, Store, Users } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import { type RoleNavigationItem } from '@/components/layout/RoleSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import { getOrganizers } from '@/services/organizerService';
import { getPendingVendorProfiles } from '@/services/vendorService';

export default function AdminLayout() {
  const [pendingCounts, setPendingCounts] = useState<{ organizers: number; vendors: number } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([getOrganizers(), getPendingVendorProfiles()])
      .then(([organizers, vendors]) => {
        if (active) setPendingCounts({
          organizers: organizers.data.data.filter(person => person.profileApprovalStatus === 'PENDING_APPROVAL' && person.isActive).length,
          vendors: vendors.data.data.filter(profile => profile.user.isActive).length,
        });
      })
      .catch(() => { if (active) setError('Review counts could not be loaded.'); });
    return () => { active = false; };
  }, []);

  const items: RoleNavigationItem[] = [
    { label: 'Dashboard', to: '/admin', icon: <LayoutDashboard size={18} />, end: true },
    { label: 'Organizers', to: '/admin/users/organizers/pending', icon: <Users size={18} />, count: pendingCounts?.organizers, isActive: path => path.startsWith('/admin/users/organizers') },
    { label: 'Vendors', to: '/admin/users/vendors/pending', icon: <Store size={18} />, count: pendingCounts?.vendors, isActive: path => path.startsWith('/admin/users/vendors') },
    { label: 'People', to: '/admin/user-accounts', icon: <Users size={18} /> },
    { label: 'Reports', to: '/admin/reports', icon: <BarChart3 size={18} /> },
    { label: 'Audit history', to: '/admin/audit', icon: <Shield size={18} /> },
    { label: 'Notifications', to: '/admin/notifications', icon: <Bell size={18} /> },
  ];
  return (
    <DashboardLayout role="Administrator" items={items} sidebarContent={error && <p role="alert" className="px-3 pt-3 text-xs text-rose-700">{error}</p>}>
      <DashboardNavbar title={<span className="text-sm font-semibold text-neutral-700">Administrator</span>} actions={<NotificationBell />} />
      <main className="mx-auto w-full max-w-[1440px] min-w-0 p-4 sm:p-6">
        <Outlet />
      </main>
    </DashboardLayout>
  );
}
