import type { ReactNode } from 'react';
import OrganizerEventSearch from '@/components/layout/OrganizerEventSearch';
import OrganizerNotificationsLink from '@/components/layout/OrganizerNotificationsLink';
import { DashboardMenuButton } from '@/components/layout/RoleSidebar';

export default function OrganizerTopBar({
  title,
  subtitle,
  confirmNavigation,
  onSearch,
  disabled = false,
  showTitle = true,
  titleAsHeading = false,
  heading,
  headingDetail,
  compactHeading = false,
  actions,
}: {
  title: string;
  subtitle?: string;
  confirmNavigation?: () => boolean;
  onSearch?: () => void;
  disabled?: boolean;
  showTitle?: boolean;
  titleAsHeading?: boolean;
  heading?: ReactNode;
  headingDetail?: string;
  compactHeading?: boolean;
  actions?: ReactNode;
}) {
  const Title = titleAsHeading ? 'h1' : 'span';
  return (
    <header className="organizer-topbar flex min-h-16 flex-wrap items-center gap-3 border-b border-neutral-200 bg-white px-4 py-3 text-neutral-900 sm:flex-nowrap sm:px-6">
      <DashboardMenuButton />
      {showTitle && (
        <div className="min-w-0 flex-1">
          {title && <Title className={`block truncate ${subtitle ? 'font-heading text-xl font-bold sm:text-2xl' : titleAsHeading ? 'font-heading text-2xl font-bold sm:text-3xl' : 'text-sm font-semibold'}`}>{title}</Title>}
          {subtitle && <span className="mt-1 block text-sm text-neutral-500">{subtitle}</span>}
        </div>
      )}
      {heading && (
        <div className="min-w-0 flex-1">
          <div className={`whitespace-pre-line font-heading font-bold text-neutral-950 ${compactHeading ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'}`}>{heading}</div>
          {headingDetail && <span className="block text-sm font-normal text-neutral-600">{headingDetail}</span>}
        </div>
      )}
      <div className="ml-auto flex min-w-0 w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
        {actions}
        <OrganizerEventSearch confirmSearch={confirmNavigation} onSearch={onSearch} disabled={disabled} />
        <OrganizerNotificationsLink confirmNavigation={confirmNavigation} disabled={disabled} />
      </div>
    </header>
  );
}
