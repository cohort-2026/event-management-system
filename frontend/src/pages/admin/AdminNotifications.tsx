import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '@/services/notificationService';

const pageSize = 20;

export default function AdminNotifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getNotifications(page, pageSize)
      .then(response => {
        if (!active) return;
        setNotifications(response.data.data);
        setUnreadCount(response.data.unreadCount);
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
  }, [page]);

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
      setNotifications(current => current.map(item => ({ ...item, readAt })));
      setUnreadCount(0);
    } catch {
      setError('Notifications could not be marked as read.');
    } finally {
      setSaving(false);
    }
  };

  const changePage = (nextPage: number) => {
    setLoading(true);
    setPage(nextPage);
  };

  return (
    <section className="mx-auto w-full max-w-5xl p-4 sm:p-6" aria-labelledby="admin-notifications-heading">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Your updates</p>
          <h1 id="admin-notifications-heading" className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950">Notifications</h1>
          <p className="mt-1 text-sm text-neutral-500">System and account updates in one place.</p>
        </div>
        <button
          type="button"
          disabled={saving || unreadCount === 0}
          onClick={() => void markAllRead()}
          className="rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-sm font-bold text-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Marking as read…' : 'Mark all as read'}
        </button>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading ? (
        <div role="status" className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">Loading notifications…</div>
      ) : notifications.length ? (
        <section aria-label="All notifications" className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
          {notifications.map(notification => (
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
        <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
          <Bell aria-hidden="true" className="h-7 w-7 text-neutral-400" />
          <h2 className="mt-3 text-base font-bold text-neutral-900">No notifications yet</h2>
          <p className="mt-1 text-sm text-neutral-500">System and account updates will appear here.</p>
        </div>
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
