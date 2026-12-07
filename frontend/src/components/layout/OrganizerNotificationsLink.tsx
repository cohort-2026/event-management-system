import { Link } from 'react-router-dom';
import { useNotifications } from '@/hooks/useNotifications';

export default function OrganizerNotificationsLink({
  disabled = false,
  confirmNavigation,
}: {
  disabled?: boolean;
  confirmNavigation?: () => boolean;
}) {
  const { unreadCount, error } = useNotifications();
  return (
    <Link
      to="/organizer/notifications"
      aria-label={error ? 'View notifications (unavailable)' : unreadCount ? `View notifications, ${unreadCount} unread` : 'View notifications'}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      title={error || 'Notifications'}
      onClick={event => {
        if (disabled || (confirmNavigation && !confirmNavigation())) event.preventDefault();
      }}
      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:bg-brand-50 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
    >
      <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M18 8a6 6 0 0 0-12 0v5l-2 3h16l-2-3V8ZM10 19a2 2 0 0 0 4 0" />
      </svg>
      {(unreadCount > 0 || error) && (
        <span aria-hidden="true" className="absolute -right-1 -top-1 h-4 w-4 rounded-full border border-white bg-rose-600" />
      )}
    </Link>
  );
}
