import type { NotificationStatus } from '@/services/notificationService';

interface NotificationStatusFilterProps {
  value: NotificationStatus;
  unreadCount: number;
  onChange: (status: NotificationStatus) => void;
}

const statuses: Array<{ value: NotificationStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' },
];

export default function NotificationStatusFilter({ value, unreadCount, onChange }: NotificationStatusFilterProps) {
  return (
    <div role="tablist" aria-label="Filter notifications by read status" className="mb-4 flex w-fit gap-1">
      {statuses.map(status => (
        <button
          key={status.value}
          type="button"
          role="tab"
          aria-selected={value === status.value}
          onClick={() => onChange(status.value)}
          className={`rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${value === status.value ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-700 hover:bg-white/60 hover:text-neutral-900'}`}
        >
          {status.label}{status.value === 'unread' ? ` (${unreadCount})` : ''}
        </button>
      ))}
    </div>
  );
}
