import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PageWrapper from '@/components/layout/PageWrapper';
import DashboardNavbar from '@/components/layout/DashboardNavbar';
import VendorSidebar from '@/components/layout/VendorSidebar';
import NotificationBell from '@/components/layout/NotificationBell';
import { useAuth } from '@/context/useAuth';
import {
  clearNotifications,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '@/services/notificationService';
import type { NotificationStatus } from '@/services/notificationService';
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
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'morning' : currentHour < 18 ? 'afternoon' : 'evening';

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
      .catch(() => { if (active) setError('Unable to load your notifications. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, status]);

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

  const openNotification = async (notification: AppNotification) => {
    if (!notification.readAt) {
      try {
        await markNotificationRead(notification.id);
        setNotifications(current => current.map(item => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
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

            <main className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 sm:px-6 lg:px-8">
              <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-700">Your updates</p>
                  <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950">Notifications</h1>
                  <p className="mt-1 text-sm text-neutral-500">Updates about your applications and events in one place.</p>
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
                <div role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading notifications…</div>
              ) : visibleNotifications.length ? (
                <section aria-label={`${status} notifications`} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                  {visibleNotifications.map(notification => (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => void openNotification(notification)}
                      className={`vendor-notifications-action flex w-full items-start gap-3 border-b border-slate-100 p-4 text-left last:border-b-0 hover:bg-slate-50 ${selectedNotificationId === notification.id ? 'bg-rose-50/60' : ''}`}
                    >
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${notification.readAt ? 'bg-transparent' : 'bg-rose-600'}`} aria-label={notification.readAt ? 'Read' : 'Unread'} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-slate-900">{notification.title}</span>
                        <span className="mt-1 block text-sm text-slate-600">{notification.message}</span>
                        <span className="mt-2 block text-xs text-slate-400">{new Date(notification.createdAt).toLocaleString()}</span>
                      </span>
                      <span aria-hidden="true" className="text-slate-400">→</span>
                    </button>
                  ))}
                </section>
              ) : (
                <NotificationEmptyState status={status} search={search} description="Updates about your applications and events will appear here." />
              )}

              {totalPages > 1 && (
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
