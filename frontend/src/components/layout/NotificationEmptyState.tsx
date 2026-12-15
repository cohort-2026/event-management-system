import { Bell } from 'lucide-react';
import type { NotificationStatus } from '@/services/notificationService';

interface NotificationEmptyStateProps {
  status: NotificationStatus;
  search: string;
  description: string;
}

export default function NotificationEmptyState({ status, search, description }: NotificationEmptyStateProps) {
  const title = search
    ? 'No matching notifications'
    : status === 'all'
      ? 'No notifications yet'
      : `No ${status} notifications`;

  return (
    <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
      <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-700">
        <Bell className="h-7 w-7" />
      </span>
      <h2 className="mt-5 text-lg font-bold text-neutral-950">{title}</h2>
      <p className="mt-2 text-sm text-neutral-500">{search ? 'Try another search.' : description}</p>
    </div>
  );
}
