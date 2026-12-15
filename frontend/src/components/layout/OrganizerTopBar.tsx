import type { ReactNode } from 'react';
import OrganizerNotificationsLink from '@/components/layout/OrganizerNotificationsLink';
import DashboardNavbar from '@/components/layout/DashboardNavbar';

export default function OrganizerTopBar({
  title,
  subtitle,
  confirmNavigation,
  disabled = false,
  showTitle = true,
  titleAsHeading = false,
  heading,
  headingDetail,
  actions,
}: {
  title: string;
  subtitle?: string;
  confirmNavigation?: () => boolean;
  disabled?: boolean;
  showTitle?: boolean;
  titleAsHeading?: boolean;
  heading?: ReactNode;
  headingDetail?: string;
  actions?: ReactNode;
}) {
  const Title = titleAsHeading ? 'h1' : 'span';
  return (
    <DashboardNavbar
      title={<>
        {showTitle && (
          <div className="min-w-0">
            {title && <Title className="block truncate text-2xl font-bold text-neutral-900 sm:text-3xl">{title}</Title>}
            {subtitle && <span className="mt-1 block text-sm text-neutral-500">{subtitle}</span>}
          </div>
        )}
        {heading && (
          <div className="min-w-0">
            <div className="whitespace-pre-line font-heading text-2xl font-bold text-neutral-900 sm:text-3xl">{heading}</div>
            {headingDetail && <span className="block text-sm font-normal text-neutral-600">{headingDetail}</span>}
          </div>
        )}
      </>}
      actions={<>
        {actions}
        <OrganizerNotificationsLink confirmNavigation={confirmNavigation} disabled={disabled} />
      </>}
    />
  );
}
