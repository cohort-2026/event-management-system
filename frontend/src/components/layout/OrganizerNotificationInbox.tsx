import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '@/hooks/useNotifications';
import { useState } from 'react';
import type { AppNotification, NotificationStatus, NotificationStatus } from '@/services/notificationService';
import NotificationActions from '@/components/layout/NotificationActions';
import NotificationEmptyState from '@/components/layout/NotificationEmptyState';
import NotificationSearch from '@/components/layout/NotificationSearch';
import NotificationStatusFilter from '@/components/layout/NotificationStatusFilter';

export default function OrganizerNotificationInbox() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<NotificationStatus>('all');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<NotificationStatus>('all');
  const { notifications, unreadCount, totalCount, page, setPage, totalPages, loading, busy, error, markRead, markAllRead, clearAll } = useNotifications(statusstatus);
  const visibleNotifications = notifications.filter(notification =>
    (status === 'all' || (status === 'read' ? Boolean(notification.readAt) : !notification.readAt)) &&
    `${notification.title} ${notification.message}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  const openNotification = async (notification: AppNotification) => {
    if (!notification.readAt && !await markRead(notification.id)) return;
    navigate(notification.link);
  };

  return (
    <section className="text-neutral-900" aria-labelledby="inbox-heading">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Your updates</p>
          <h1 id="inbox-heading" className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950">Notifications</h1>
          <p className="mt-1 text-sm text-neutral-500">Event and organization updates in one place.</p>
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
        <NotificationActions
          status={status}
          unreadCount={unreadCount}
          totalCount={totalCount}
          busy={busy}
          onMarkAllRead={() => void markAllRead()}
          onClear={() => void clearAll(status)}
        />
      </header>
      <NotificationStatusFilter value={status} unreadCount={unreadCount} onChange={setStatus} />
      <NotificationSearch value={search} onChange={setSearch} />
      {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading ? (
        <p role="status" className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">Loading notifications…</p>
      ) : visibleNotifications.length === 0 && !error ? (
        <NotificationEmptyState status={status} search={search} description="Event and organization updates will appear here." />
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {visibleNotifications.map(notification => (
            <li key={notification.id}>
              <button type="button" disabled={busy} onClick={() => void openNotification(notification)} className={`flex w-full items-start gap-3 border-b border-neutral-100 p-4 text-left last:border-b-0 hover:bg-rose-50/50 sm:p-5 disabled:opacity-50 ${notification.readAt ? '' : 'bg-rose-50/30'}`}>
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${notification.readAt ? 'bg-transparent' : 'bg-rose-600'}`} aria-label={notification.readAt ? 'Read' : 'Unread'} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-neutral-900">{notification.title}</span>
                  <span className="mt-1 block text-sm text-neutral-600">{notification.message}</span>
                  <span className="mt-2 block text-xs text-neutral-400">{new Date(notification.createdAt).toLocaleString()}</span>
                </span>
                <span aria-hidden="true" className="text-neutral-400">→</span>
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
