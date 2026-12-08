import type { NotificationStatus } from '@/services/notificationService';

interface NotificationActionsProps {
  status: NotificationStatus;
  unreadCount: number;
  totalCount: number;
  busy: boolean;
  onMarkAllRead: () => void;
  onClear: () => void;
}

export default function NotificationActions({
  status,
  unreadCount,
  totalCount,
  busy,
  onMarkAllRead,
  onClear,
}: NotificationActionsProps) {
  const confirmClear = () => {
    const selection = status === 'all' ? 'notifications' : `${status} notifications`;
    if (window.confirm(`Permanently delete all ${selection}, including items not currently visible?`)) {
      onClear();
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={busy || unreadCount === 0}
        onClick={onMarkAllRead}
        className="rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-sm font-bold text-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Working…' : 'Mark all as read'}
      </button>
      <button
        type="button"
        disabled={busy || totalCount === 0}
        onClick={confirmClear}
        className="rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Working…' : 'Clear all'}
      </button>
    </div>
  );
}
