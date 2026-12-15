import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import VendorSidebar from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import { useAuth } from '@/context/useAuth';
import {
  clearNotifications,
  deleteNotification,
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

export default function VendorNotifications() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const selectedNotificationId = (location.state as { selectedNotificationId?: string } | null)?.selectedNotificationId;
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<NotificationStatus>('all');
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyNotificationIds, setBusyNotificationIds] = useState<Set<string>>(() => new Set());
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'morning' : currentHour < 18 ? 'afternoon' : 'evening';

  useEffect(() => {
    let active = true;
    getNotifications(page, pageSize, status)
      .then(response => {
        if (!active) return;
        const nextTotalPages = Math.max(1, response.data.pagination.totalPages);
        if (page > nextTotalPages) {
          setPage(nextTotalPages);
          return;
        }
        setNotifications(response.data.data);
        setUnreadCount(response.data.unreadCount);
        setTotalCount(response.data.pagination.total);
        setTotalPages(nextTotalPages);
        setLoadError('');
      })
      .catch(() => { if (active) setLoadError('Unable to load your notifications. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, status, revision]);

  const visibleNotifications = notifications.filter(notification =>
    (status === 'all' || (status === 'read' ? Boolean(notification.readAt) : !notification.readAt)) &&
    `${notification.title} ${notification.message}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  const changeStatus = (nextStatus: NotificationStatus) => {
    if (nextStatus === status) return;
    setPage(1);
    setLoading(true);
    setStatus(nextStatus);
  };

  const changePage = (nextPage: number) => {
    setLoading(true);
    setPage(nextPage);
  };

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
      setRevision(value => value + 1);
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
      setRevision(value => value + 1);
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
      setRevision(value => value + 1);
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

  const clearCurrentFilter = async () => {
    setSaving(true);
    setError('');
    try {
      await clearNotifications(status);
      setPage(1);
      setRevision(value => value + 1);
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
             title={<span className="vendor-notifications-page-title truncate text-base font-bold text-neutral-900">Good {greeting}, {user?.firstname || 'there'}</span>}
             actions={<NotificationBell appearance="header" />}
           />

            <main className="px-4 pb-8 pt-5 sm:px-6 lg:px-8">
              <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-700">Vendor updates</p>
                  <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">Notifications</h1>
                  <p className="mt-1 text-sm text-slate-500">
                    {loading || loadError ? 'Unread count unavailable' : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
                  </p>
                </div>
                <NotificationActions
                  status={status}
                  unreadCount={unreadCount}
                  totalCount={totalCount}
                  busy={loading || Boolean(loadError) || saving || busyNotificationIds.size > 0}
                  onMarkAllRead={() => void markAllRead()}
                  onClear={() => void clearCurrentFilter()}
                />
              </header>

              <NotificationStatusFilter value={status} unreadCount={unreadCount} onChange={changeStatus} />
              <NotificationSearch value={search} onChange={setSearch} />
              {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
              {loading ? (
                <div role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading notifications…</div>
              ) : loadError ? (
                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <p>{loadError}</p>
                  <button type="button" onClick={() => {
                    setLoading(true);
                    setLoadError('');
                    setRevision(value => value + 1);
                  }} className="mt-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold">Try again</button>
                </div>
              ) : visibleNotifications.length ? (
                <section aria-label={`${status} notifications`} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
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
                <NotificationEmptyState status={status} search={search} description="Updates about your applications and events will appear here." />
              )}

              {!loadError && totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between gap-3 text-sm text-slate-600">
                  <span>Page {page} of {totalPages}</span>
                  <div className="flex gap-2">
                    <button type="button" disabled={page === 1 || loading} onClick={() => changePage(page - 1)} className="vendor-notifications-action vendor-button rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-50">Previous</button>
                    <button type="button" disabled={page === totalPages || loading} onClick={() => changePage(page + 1)} className="vendor-notifications-action vendor-button rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-50">Next</button>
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
