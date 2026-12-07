import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '@/hooks/useNotifications';
import type { AppNotification, NotificationStatus } from '@/services/notificationService';

export default function OrganizerNotificationInbox() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<NotificationStatus>('all');
  const { notifications, unreadCount, page, setPage, totalPages, loading, busy, error, markRead, markAllRead } = useNotifications(status);

  const openNotification = async (notification: AppNotification) => {
    if (!notification.readAt && !await markRead(notification.id)) return;
    navigate(notification.link);
  };

  return (
    <section className="organizer-notification-card overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-sm" aria-labelledby="inbox-heading">
      <div className="flex items-center justify-between gap-3 border-b border-black/20 px-5 py-4">
        <h2 id="inbox-heading" className="font-bold">Inbox ({unreadCount} unread)</h2>
        {unreadCount > 0 && (
          <button type="button" disabled={busy} onClick={() => void markAllRead()} className="text-sm font-semibold underline disabled:opacity-50">
            Mark all as read
          </button>
        )}
      </div>
      <div role="group" aria-label="Filter notifications" className="flex gap-2 border-b border-neutral-200 px-5 py-3">
        {(['all', 'read', 'unread'] as const).map(filter => (
          <button
            key={filter}
            type="button"
            aria-pressed={status === filter}
            onClick={() => { setPage(1); setStatus(filter); }}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize ${status === filter ? 'bg-brand-700 text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'}`}
          >
            {filter}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="px-5 py-4 text-sm font-semibold">{error}</p>}
      {loading ? (
        <p role="status" className="px-5 py-4 text-sm">Loading notifications...</p>
      ) : notifications.length === 0 && !error ? (
        <p className="px-5 py-4 text-sm">{status === 'all' ? 'No notifications yet.' : `No ${status} notifications.`}</p>
      ) : (
        <ul className="divide-y divide-black/20">
          {notifications.map(notification => (
            <li key={notification.id}>
              <button type="button" disabled={busy} onClick={() => void openNotification(notification)} className={`w-full px-5 py-4 text-left hover:bg-black/5 disabled:opacity-50 ${notification.readAt ? '' : 'bg-rose-50'}`}>
                <span className="block font-semibold">{notification.title}{!notification.readAt && ' (unread)'}</span>
                <span className="mt-1 block text-sm">{notification.message}</span>
                <span className="mt-1 block text-xs">{new Date(notification.createdAt).toLocaleString()}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-neutral-200 px-5 py-3 text-sm">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page === 1 || loading} onClick={() => setPage(current => current - 1)} className="rounded border border-neutral-200 px-3 py-1 disabled:opacity-50">Previous</button>
            <button type="button" disabled={page >= totalPages || loading} onClick={() => setPage(current => current + 1)} className="rounded border border-neutral-200 px-3 py-1 disabled:opacity-50">Next</button>
          </div>
        </div>
      )}
    </section>
  );
}
