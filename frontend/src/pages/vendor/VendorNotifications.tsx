import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import VendorSidebar from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import VendorSearchField from '@/components/layout/VendorSearchField';
import {
  clearNotifications,
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '@/services/notificationService';

const pageSize = 20;

export default function VendorNotifications() {
  const location = useLocation();
  const navigate = useNavigate();
  const selectedNotificationId = (location.state as { selectedNotificationId?: string } | null)?.selectedNotificationId;
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalNotifications, setTotalNotifications] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loadedPage, setLoadedPage] = useState<number | null>(null);
  const loading = loadedPage !== page;
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyNotificationIds, setBusyNotificationIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let active = true;
    getNotifications(page, pageSize)
      .then(response => {
        if (!active) return;
        setNotifications(response.data.data);
        setUnreadCount(response.data.unreadCount);
        setTotalNotifications(response.data.pagination.total);
        setTotalPages(Math.max(1, response.data.pagination.totalPages));
        setError('');
      })
      .catch(() => { if (active) setError('Unable to load your notifications. Please try again.'); })
      .finally(() => { if (active) setLoadedPage(page); });
    return () => { active = false; };
  }, [page]);

  const visibleNotifications = notifications.filter(notification =>
    `${notification.title} ${notification.message}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  const markRead = async (notification: AppNotification): Promise<boolean> => {
    if (notification.readAt) return true;
    setBusyNotificationIds(current => new Set(current).add(notification.id));
    setError('');
    try {
      await markNotificationRead(notification.id);
      setNotifications(current => current.map(item =>
        item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item,
      ));
      setUnreadCount(count => Math.max(0, count - 1));
      return true;
    } catch {
      setError('This notification could not be marked as read.');
      return false;
    } finally {
      setBusyNotificationIds(current => {
        const next = new Set(current);
        next.delete(notification.id);
        return next;
      });
    }
  };

  const openNotification = async (notification: AppNotification) => {
    if (!await markRead(notification)) return;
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

  const removeNotification = async (notification: AppNotification) => {
    setBusyNotificationIds(current => new Set(current).add(notification.id));
    setError('');
    try {
      await deleteNotification(notification.id);
      setNotifications(current => current.filter(item => item.id !== notification.id));
      setTotalNotifications(count => Math.max(0, count - 1));
      if (!notification.readAt) setUnreadCount(count => Math.max(0, count - 1));
      if (notifications.length === 1 && page > 1) setPage(current => current - 1);
    } catch {
      setError('This notification could not be deleted.');
    } finally {
      setBusyNotificationIds(current => {
        const next = new Set(current);
        next.delete(notification.id);
        return next;
      });
    }
  };

  const clearAll = async () => {
    setSaving(true);
    setError('');
    try {
      await clearNotifications();
      setNotifications([]);
      setUnreadCount(0);
      setTotalNotifications(0);
      setTotalPages(1);
      setPage(1);
    } catch {
      setError('Notifications could not be cleared.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageWrapper>
      <div className="vendor-dashboard-page min-h-screen bg-[#fafafa] text-[#171717]">
        <div className="flex min-h-screen">
          <VendorSidebar />
          <div className="min-w-0 flex-1">
           <DashboardNavbar
             title={<span className="vendor-notifications-page-title truncate text-[12px] font-bold text-[#333]">Notifications</span>}
             actions={<><VendorSearchField value={search} onChange={setSearch} /><NotificationBell appearance="header" /></>}
           />

            <main className="px-4 pb-8 pt-5 sm:px-6 lg:px-8">
              <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-700">Vendor updates</p>
                  <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Notifications</h1>
                  <p className="mt-1 text-sm text-slate-500">
                    {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={saving || unreadCount === 0} onClick={() => void markAllRead()} className="vendor-notifications-action vendor-button rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
                    {saving ? 'Updating…' : 'Mark all as read'}
                  </button>
                  <button type="button" disabled={saving || totalNotifications === 0} onClick={() => void clearAll()} className="vendor-notifications-action vendor-button rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50">
                    {saving ? 'Updating…' : 'Clear all'}
                  </button>
                </div>
              </header>

              {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
              {loading ? (
                <div role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading notifications…</div>
              ) : visibleNotifications.length ? (
                <section aria-label="All notifications" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <ul className="divide-y divide-slate-100">
                    {visibleNotifications.map(notification => {
                      const notificationBusy = saving || busyNotificationIds.has(notification.id);
                      return (
                        <li key={notification.id} className={`p-4 transition-colors ${notification.readAt ? 'bg-white' : 'bg-rose-50/50'} ${selectedNotificationId === notification.id ? 'ring-1 ring-inset ring-rose-200' : ''}`}>
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              disabled={notificationBusy}
                              onClick={() => void openNotification(notification)}
                              className="vendor-notifications-action flex min-w-0 flex-1 items-start gap-3 text-left disabled:cursor-wait"
                            >
                              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${notification.readAt ? 'bg-slate-300' : 'bg-rose-600'}`} aria-hidden="true" />
                              <span className="min-w-0 flex-1">
                                <span className={`block text-sm text-slate-900 ${notification.readAt ? 'font-semibold' : 'font-bold'}`}>{notification.title}</span>
                                <span className="mt-1 block text-sm leading-5 text-slate-600">{notification.message}</span>
                                <time
                                  dateTime={notification.createdAt}
                                  title={new Date(notification.createdAt).toLocaleString('en-ZA')}
                                  className="mt-2 block text-xs text-slate-400"
                                >
                                  {formatRelativeTime(notification.createdAt)}
                                </time>
                              </span>
                              <span aria-hidden="true" className="text-slate-400">→</span>
                            </button>
                            <div className="flex shrink-0 flex-wrap justify-end gap-2">
                              {!notification.readAt && (
                                <button
                                  type="button"
                                  disabled={notificationBusy}
                                  onClick={() => void markRead(notification)}
                                  className="vendor-notifications-action rounded-md px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                  aria-label={`Mark ${notification.title} as read`}
                                >
                                  Mark read
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={notificationBusy}
                                onClick={() => void removeNotification(notification)}
                                className="vendor-notifications-action rounded-md px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-rose-700 disabled:opacity-50"
                                aria-label={`Delete ${notification.title}`}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : (
                <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                  <BellOutlineIcon />
                  <h2 className="mt-3 text-base font-bold text-slate-900">{search ? 'No matching notifications' : 'No notifications yet'}</h2>
                  <p className="mt-1 text-sm text-slate-500">{search ? 'Try a different search.' : 'Updates about your applications and events will appear here.'}</p>
                </div>
              )}

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between gap-3 text-sm text-slate-600">
                  <span>Page {page} of {totalPages}</span>
                  <div className="flex gap-2">
                    <button type="button" disabled={page === 1 || loading} onClick={() => setPage(value => value - 1)} className="vendor-notifications-action vendor-button rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-50">Previous</button>
                    <button type="button" disabled={page === totalPages || loading} onClick={() => setPage(value => value + 1)} className="vendor-notifications-action vendor-button rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-50">Next</button>
                  </div>
                </div>
              )}
            </main>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}

function formatRelativeTime(timestamp: string): string {
  const createdAt = new Date(timestamp);
  const elapsedMinutes = Math.floor((Date.now() - createdAt.getTime()) / 60_000);
  if (!Number.isFinite(elapsedMinutes)) return 'Date unavailable';
  if (elapsedMinutes < 1) return 'Just now';
  if (elapsedMinutes < 60) return `${elapsedMinutes} minute${elapsedMinutes === 1 ? '' : 's'} ago`;

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${elapsedHours} hour${elapsedHours === 1 ? '' : 's'} ago`;

  const elapsedDays = Math.floor(elapsedHours / 24);
  if (elapsedDays === 1) return 'Yesterday';
  if (elapsedDays < 7) return `${elapsedDays} days ago`;
  return createdAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

function BellOutlineIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7 text-slate-400" stroke="currentColor" strokeWidth="1.7"><path strokeLinecap="round" strokeLinejoin="round" d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>;
}
