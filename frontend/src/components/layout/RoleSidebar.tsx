import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/useAuth';
import { useDashboardNavigation } from '@/components/layout/dashboardNavigationState';

export interface RoleNavigationItem {
  label: string;
  to: string;
  icon: ReactNode;
  end?: boolean;
  count?: number | string | null;
  isActive?: (pathname: string) => boolean;
}

export function DashboardMenuButton({ className = '' }: { className?: string }) {
  const navigation = useDashboardNavigation();
  if (!navigation) return null;
  const expanded = navigation.isDesktop ? !navigation.collapsed : navigation.mobileOpen;
  const label = navigation.isDesktop
    ? expanded ? 'Collapse navigation' : 'Expand navigation'
    : expanded ? 'Close navigation' : 'Open navigation';
  return (
    <button
      type="button"
      onClick={navigation.toggle}
      aria-label={label}
      title={label}
      aria-expanded={expanded}
      aria-controls="role-dashboard-navigation"
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${className}`}
    >
      {navigation.isDesktop
        ? navigation.collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />
        : navigation.mobileOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
    </button>
  );
}

export default function RoleSidebar({ role, items, profileTo, accountSubtitle, children, beforeSignOut }: {
  role: string;
  items: RoleNavigationItem[];
  profileTo?: string;
  accountSubtitle?: string;
  children?: ReactNode;
  beforeSignOut?: () => Promise<boolean>;
}) {
  const navigation = useDashboardNavigation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const collapsed = navigation?.collapsed && !navigation.mobileOpen;
  const mobileOpen = navigation?.mobileOpen ?? false;
  const initials = `${user?.firstname?.[0] ?? ''}${user?.lastname?.[0] ?? ''}`.toUpperCase() || 'EM';
  const account = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">{initials}</span>
      {!collapsed && <span className="min-w-0"><span className="block truncate text-sm font-semibold text-neutral-900">{user ? `${user.firstname} ${user.lastname}` : role}</span><span className="block truncate text-xs text-neutral-500">{accountSubtitle || user?.email || role}</span></span>}
    </>
  );

  const signOut = async () => {
    if (beforeSignOut && !await beforeSignOut()) return;
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {mobileOpen && <button type="button" aria-label="Close navigation" onClick={navigation?.closeMobile} className="fixed inset-0 z-40 bg-black/50 lg:hidden" />}
      <div aria-hidden="true" className={`hidden shrink-0 transition-[width] duration-200 lg:block ${collapsed ? 'lg:w-[76px]' : 'lg:w-60'}`} />
      <aside id="role-dashboard-navigation" className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-neutral-200 bg-white transition-[width,transform] duration-200 lg:z-20 lg:h-dvh ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} ${collapsed ? 'lg:w-[76px]' : 'lg:w-60'}`}>
        <div className={`flex h-16 shrink-0 items-center border-b border-neutral-200 ${collapsed ? 'justify-center' : 'gap-3 px-4'}`}>
          <img src="/eventms-logo.png" alt="" className="h-10 w-10 shrink-0 rounded-lg object-contain" />
          {!collapsed && <span className="font-heading text-lg font-bold text-neutral-950">EventMS</span>}
        </div>
        <nav aria-label={`${role} navigation`} className="min-h-0 flex-1 overflow-y-auto px-2 py-4">
          {!collapsed && <p className="px-3 pb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">{role}</p>}
          <div className="space-y-1">
            {items.map(item => (
              <NavLink key={item.to} to={item.to} end={item.end} onClick={navigation?.closeMobile} title={collapsed ? item.label : undefined}
                className={({ isActive }) => {
                  const active = item.isActive ? item.isActive(pathname) : isActive;
                  return `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${collapsed ? 'justify-center' : ''} ${active ? 'bg-brand-50 font-semibold text-brand-800' : 'font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'}`;
                }}>
                <span className="flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden="true">{item.icon}</span>
                {!collapsed && <span className="min-w-0 flex-1">{item.label}</span>}
                {!collapsed && item.count != null && item.count !== 0 && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">{item.count}</span>}
              </NavLink>
            ))}
          </div>
          {children}
        </nav>
        <div className="space-y-2 border-t border-neutral-200 p-2">
          {profileTo ? <Link to={profileTo} onClick={navigation?.closeMobile} title={collapsed ? 'Profile' : undefined} className={`flex items-center gap-2 rounded-lg p-2 hover:bg-neutral-50 ${collapsed ? 'justify-center' : ''}`}>{account}</Link>
            : <div className={`flex items-center gap-2 rounded-lg p-2 ${collapsed ? 'justify-center' : ''}`}>{account}</div>}
          <button type="button" onClick={() => void signOut()} title={collapsed ? 'Sign out' : undefined} className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-neutral-600 hover:bg-rose-50 hover:text-rose-700 ${collapsed ? 'justify-center' : ''}`}>
            <LogOut size={18} aria-hidden="true" />{!collapsed && 'Sign out'}
          </button>
        </div>
      </aside>
    </>
  );
}
