import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  clearNotifications,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type NotificationStatus,
} from '@/services/notificationService';
import NotificationActions from '@/components/layout/NotificationActions';
import NotificationEmptyState from '@/components/layout/NotificationEmptyState';
import NotificationSearch from '@/components/layout/NotificationSearch';
import NotificationStatusFilter from '@/components/layout/NotificationStatusFilter';

const pageSize = 20;

export default function AdminNotifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<NotificationStatus>('all');
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getNotifications(page, pageSize, status)
      .then(response => {
        if (!active) return;
        setNotifications(response.data.data);
        setUnreadCount(response.data.unreadCount);
        setTotalCount(response.data.pagination.total);
        setTotalPages(Math.max(1, response.data.pagination.totalPages));
        setError('');
      })
      .catch(() => {
        if (active) setError('Unable to load your notifications. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [page, status]);

  const changeStatus = (nextStatus: NotificationStatus) => {
    if (nextStatus === status) return;
    setPage(1);
    setLoading(true);
    setStatus(nextStatus);
  };

  const visibleNotifications = notifications.filter(notification =>
    (status === 'all' || (status === 'read' ? Boolean(notification.readAt) : !notification.readAt)) &&
    `${notification.title} ${notification.message}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  const openNotification = async (notification: AppNotification) => {
    if (!notification.readAt) {
      try {
        await markNotificationRead(notification.id);
        setNotifications(current => current.map(item => item.id === notification.id
          ? { ...item, readAt: new Date().toISOString() }
          : item));
        setUnreadCount(count => Math.max(0, count - 1));
      } catch {
        setError('This notification could not be marked as read.');
        return;
      }
    }
    navigate(notification.link);
  };

  const markAllRead = async () => {
    setSaving(true);
    setError('');
    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      if (status === 'unread') {
        setNotifications([]);
        setTotalPages(1);
        setLoading(page !== 1);
        setPage(1);
      } else {
        setNotifications(current => current.map(item => ({ ...item, readAt })));
      }
      setUnreadCount(0);
      if (status === 'unread') setTotalCount(0);
    } catch {
      setError('Notifications could not be marked as read.');
    } finally {
      setSaving(false);
    }
  };

  const clearCurrentFilter = async () => {
    setSaving(true);
    setError('');
    try {
      await clearNotifications(status);
      setNotifications([]);
      setTotalCount(0);
      setTotalPages(1);
      setLoading(page !== 1);
      setPage(1);
      if (status !== 'read') setUnreadCount(0);
    } catch {
      setError('Notifications could not be cleared.');
    } finally {
      setSaving(false);
    }
  };

  const changePage = (nextPage: number) => {
    setLoading(true);
    setPage(nextPage);
  };

  return (
    <section className="mx-auto w-full max-w-6xl p-4 sm:p-6" aria-labelledby="admin-notifications-heading">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Your updates</p>
          <h1 id="admin-notifications-heading" className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950">Notifications</h1>
          <p className="mt-1 text-sm text-neutral-500">System and account updates in one place.</p>
        </div>
        <NotificationActions
          status={status}
          unreadCount={unreadCount}
          totalCount={totalCount}
          busy={saving}
          onMarkAllRead={() => void markAllRead()}
          onClear={() => void clearCurrentFilter()}
        />
      </header>

      <NotificationStatusFilter value={status} unreadCount={unreadCount} onChange={changeStatus} />
      <NotificationSearch value={search} onChange={setSearch} />
      {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading ? (
        <div role="status" className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">Loading notifications…</div>
      ) : visibleNotifications.length ? (
        <section aria-label={`${status} notifications`} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {visibleNotifications.map(notification => (
            <button
              key={notification.id}
              type="button"
              onClick={() => void openNotification(notification)}
              className="flex w-full items-start gap-3 border-b border-neutral-100 p-4 text-left last:border-b-0 hover:bg-neutral-50"
            >
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${notification.readAt ? 'bg-transparent' : 'bg-rose-600'}`} aria-label={notification.readAt ? 'Read' : 'Unread'} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-neutral-900">{notification.title}</span>
                <span className="mt-1 block text-sm text-neutral-600">{notification.message}</span>
                <span className="mt-2 block text-xs text-neutral-400">{new Date(notification.createdAt).toLocaleString('en-ZA')}</span>
              </span>
              <span aria-hidden="true" className="text-neutral-400">→</span>
            </button>
          ))}
        </section>
      ) : (
        <NotificationEmptyState status={status} search={search} description="System and account updates will appear here." />
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3 text-sm text-neutral-600">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page === 1 || loading} onClick={() => changePage(page - 1)} className="rounded-lg border border-neutral-200 bg-white px-3 py-2 disabled:opacity-50">Previous</button>
            <button type="button" disabled={page === totalPages || loading} onClick={() => changePage(page + 1)} className="rounded-lg border border-neutral-200 bg-white px-3 py-2 disabled:opacity-50">Next</button>
          </div>
        </div>
      )}
    </section>
  );
}
