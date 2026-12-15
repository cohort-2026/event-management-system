import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/useAuth';
import { useState } from 'react';
import { CalendarDays, ChevronDown, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { useDashboardNavigation } from '@/components/layout/dashboardNavigationState';
import OrganizerTopBar from '@/components/layout/OrganizerTopBar';

export interface SidebarItem {
  label: string;
  to: string;
  icon: ReactNode;
  children?: { label: string; to: string }[];
}

interface DashboardSidebarProps {
  title: string;
  subtitle: string;
  items: SidebarItem[];
  appearance?: 'default' | 'analytics' | 'light';
}

export default function DashboardSidebar({ title, subtitle, items }: DashboardSidebarProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [expandedItems, setExpandedItems] = useState<string[]>([]);
  const navigation = useDashboardNavigation();
  const collapsed = navigation?.collapsed ?? false;
  const mobileOpen = navigation?.mobileOpen ?? false;

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close dashboard sidebar"
          onClick={navigation?.closeMobile}
          className="fixed inset-0 z-40 bg-neutral-950/50 lg:hidden"
        />
      )}
      <aside
        id="dashboard-sidebar"
        className={`shrink-0 self-start transition-[width,transform] duration-200 ${
          mobileOpen
            ? 'fixed inset-y-3 left-3 z-50 w-[min(290px,calc(100vw-1.5rem))] overflow-y-auto lg:sticky lg:inset-auto lg:top-20 lg:z-auto lg:w-[290px] lg:overflow-visible'
            : 'hidden w-full lg:sticky lg:top-20 lg:block'
        } ${!mobileOpen && (collapsed ? 'lg:w-[76px]' : 'lg:w-[290px]')}`}
      >
        <div className="min-h-full overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
          <div className={`flex min-h-[92px] items-center border-b border-neutral-200 bg-white ${
            collapsed && !mobileOpen ? 'justify-center px-2 py-5' : 'gap-3 px-6 py-5'
          }`}>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
              <CalendarDays size={20} aria-hidden="true" />
            </div>
            {(!collapsed || mobileOpen) && <div>
              <p className="text-xs font-semibold text-brand-700">EventMS</p>
              <p className="mt-1 text-base font-bold text-neutral-950">{title}</p>
            </div>}
          </div>

        <div className={`min-h-[calc(100%-92px)] ${collapsed && !mobileOpen ? 'px-2 py-5' : 'px-4 py-5'}`}>
          {(!collapsed || mobileOpen) && <div className="mb-3">
            <span className="px-3 text-xs font-medium text-neutral-500">{subtitle}</span>
          </div>}
          <nav className="space-y-1">
            {items.map(item => {
              const isExpanded = expandedItems.includes(item.to) ||
                Boolean(item.children?.some(child => location.pathname === child.to));
              const itemClass = `flex items-center gap-3 rounded-lg py-3 text-sm font-semibold transition-all duration-200 ${
                collapsed && !mobileOpen ? 'justify-center px-3' : 'px-4'
              }`;
              const activeClass = 'bg-brand-50 font-semibold text-brand-800';
              const inactiveClass = 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950';

              return (
                <div key={item.to}>
                  {item.children ? (
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={`sidebar-submenu-${item.to.replaceAll('/', '-')}`}
                      onClick={() => setExpandedItems(current =>
                        current.includes(item.to)
                          ? current.filter(path => path !== item.to)
                          : [...current, item.to],
                      )}
                      title={collapsed && !mobileOpen ? item.label : undefined}
                      className={`${itemClass} w-full ${item.children.some(child => location.pathname === child.to) ? activeClass : inactiveClass}`}
                    >
                      <span className="w-5 h-5 shrink-0 flex items-center justify-center">{item.icon}</span>
                      {(!collapsed || mobileOpen) && <>
                        <span className="flex-1 text-left">{item.label}</span>
                        <ChevronDown size={16} aria-hidden="true" className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      </>}
                    </button>
                  ) : (
                    <NavLink
                      to={item.to}
                      end={item.to === '/admin' || item.to === '/vendor' || item.to === '/organizer' || item.to === '/attendee' || item.to === '/organizer/events'}
                      onClick={navigation?.closeMobile}
                      title={collapsed && !mobileOpen ? item.label : undefined}
                      className={({ isActive }) => `${itemClass} ${isActive ? activeClass : inactiveClass}`}
                    >
                      <span className="w-5 h-5 shrink-0 flex items-center justify-center">{item.icon}</span>
                      {(!collapsed || mobileOpen) && <span>{item.label}</span>}
                    </NavLink>
                  )}
                  {item.children && isExpanded && (!collapsed || mobileOpen) && (
                    <div id={`sidebar-submenu-${item.to.replaceAll('/', '-')}`} className="mt-1 space-y-1">
                      {item.children.map(child => (
                        <NavLink
                          key={child.to}
                          to={child.to}
                          onClick={navigation?.closeMobile}
                          className={({ isActive }) =>
                            `ml-8 block rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                              isActive
                                ? 'bg-brand-50 text-brand-800'
                                : 'text-neutral-500 hover:bg-neutral-100 hover:text-brand-800'
                            }`
                          }
                        >
                          {child.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className={`border-t border-neutral-200 bg-white ${collapsed && !mobileOpen ? 'px-2 py-4' : 'px-5 py-4'}`}>
          <div className={`flex items-center gap-3 ${collapsed && !mobileOpen ? 'justify-center' : 'justify-between'}`}>
            <button
              type="button"
              onClick={handleLogout}
              title={collapsed && !mobileOpen ? 'Logout' : undefined}
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut size={16} aria-hidden="true" />
              {(!collapsed || mobileOpen) && 'Logout'}
            </button>
          </div>
        </div>
      </div>
    </aside>
    </>
  );
}

export function DashboardHeader({
  title,
  subtitle,
  topBarTitle,
  topBarPageTitle = false,
  topBarSubtitle,
  organizerTitleSize = 'default',
  breadcrumbs = [],
  actions,
  showNavigation = true,
  confirmNotificationNavigation,
  notificationsDisabled = false,
}: {
  title: string;
  subtitle?: string;
  topBarTitle?: string;
  topBarPageTitle?: boolean;
  topBarSubtitle?: string;
  organizerTitleSize?: 'default' | 'large';
  breadcrumbs?: Array<{ label: string; to?: string }>;
  appearance?: 'default' | 'analytics';
  actions?: ReactNode;
  showNavigation?: boolean;
  confirmNotificationNavigation?: () => boolean;
  notificationsDisabled?: boolean;
}) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const initials = `${user?.firstname?.[0] ?? 'E'}${user?.lastname?.[0] ?? 'M'}`;
  const showOrganizerNotifications = user?.role === 'ORGANIZER' &&
    (pathname === '/organizer' || pathname.startsWith('/organizer/'));
  const hasActions = Boolean(actions);

  if (showOrganizerNotifications) {
    return (
      <div className="sticky top-0 z-30 -mx-4 -mt-4 mb-6 border-b border-neutral-200 bg-white sm:-mx-6 sm:-mt-6">
        <OrganizerTopBar title={topBarTitle ?? title} titleAsHeading={topBarPageTitle} subtitle={topBarSubtitle} confirmNavigation={confirmNotificationNavigation} disabled={notificationsDisabled} />
        {!topBarSubtitle && !topBarPageTitle && (
          <div className="px-5 py-4">
            {showNavigation && breadcrumbs.length > 0 && (
              <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-500">
                {breadcrumbs.map((crumb, index) => (
                  <span key={crumb.label} className="flex items-center gap-2">
                    {index > 0 && <span aria-hidden="true">/</span>}
                    {crumb.to ? <Link to={crumb.to} className="hover:text-brand-700 hover:underline">{crumb.label}</Link> : <span>{crumb.label}</span>}
                  </span>
                ))}
              </nav>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className={`font-heading font-bold tracking-tight text-neutral-950 ${organizerTitleSize === 'large' ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'}`}>{title}</h1>
                {subtitle && <p className="mt-1 text-sm text-neutral-600">{subtitle}</p>}
              </div>
              {hasActions && <div className="flex shrink-0 items-center gap-3">{actions}</div>}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`mb-6 gap-4 rounded-xl border border-neutral-200 bg-white px-5 py-4 sm:px-6 ${
      hasActions ? 'grid grid-cols-[minmax(0,1fr)_auto] items-center sm:grid-cols-[minmax(0,1fr)_auto_auto]' : 'flex items-center justify-between'
    }`}>
      <div className="min-w-0">
        {showNavigation && <nav className="mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-500">
          <Link to="/" className="transition-colors hover:text-brand-700">Home</Link>
          {breadcrumbs.length > 0 && <span>/</span>}
          {breadcrumbs.map((crumb, index) => (
            <span key={crumb.label} className="flex items-center gap-2">
              {crumb.to ? (
                <Link to={crumb.to} className="transition-colors hover:text-brand-700">{crumb.label}</Link>
              ) : (
                <span className="text-neutral-700">{crumb.label}</span>
              )}
              {index < breadcrumbs.length - 1 && <span>/</span>}
            </span>
          ))}
        </nav>}
        {showNavigation && <span className="text-xs font-semibold text-brand-700">Dashboard</span>}
        <h1 className="mt-1 font-heading text-xl font-bold tracking-tight text-neutral-950 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-neutral-600">{subtitle}</p>}
      </div>
      {hasActions && (
        <div className="col-span-2 row-start-2 flex min-w-0 items-center justify-end gap-3 sm:col-span-1 sm:col-start-2 sm:row-start-1">
          {actions}
        </div>
      )}
      <div className={`flex shrink-0 items-center gap-3 border-l border-neutral-200 pl-3 ${hasActions ? 'col-start-2 row-start-1 ml-auto sm:col-start-3' : ''}`}>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-800">
          {initials}
        </div>
        <div className="hidden sm:block">
          <span className="block text-sm font-semibold text-neutral-900">{user?.firstname} {user?.lastname}</span>
          <span className="block text-xs text-neutral-500">{user?.role}</span>
        </div>
      </div>
    </div>
  );
}
