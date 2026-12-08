import NotificationBell from '@/components/layout/NotificationBell';
import NotificationBell from '@/components/layout/NotificationBell';

export default function OrganizerNotificationsLink({
  disabled = false,
  confirmNavigation,
}: {
  disabled?: boolean;
  confirmNavigation?: () => boolean;
}) {
  return (
    <NotificationBell
      appearance="header"
      disabled={disabled}
      confirmNavigation={confirmNavigation}
    />
  );
}
