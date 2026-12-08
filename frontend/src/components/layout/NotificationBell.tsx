import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/useAuth';
import type { UserRole } from '@/types/user';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationsChangedEvent,
  type AppNotification,
} from '@/services/notificationService';

export default function NotificationBell({
  appearance = 'default',
  compact = false,
  initiallyOpen = false,
  disabled = false,
  confirmNavigation,
  onClose,
  disabled = false,
  confirmNavigation,
}: {
  appearance?: 'default' | 'sidebar' | 'header';
  compact?: boolean;
  initiallyOpen?: boolean;
  disabled?: boolean;
  confirmNavigation?: () => boolean;
  onClose?: () => void;
  disabled?: boolean;
  confirmNavigation?: () => boolean;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);
  const { notifications, unreadCount, error, busy, loading, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(initiallyOpen);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const allNotificationsPath: Record<UserRole, string> = {
    ADMIN: '/admin/notifications',
    ORGANIZER: '/organizer/notifications',
    VENDOR: '/vendor/notifications',
    ATTENDEE: '/attendee/notifications',
  };

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      try {
        const response = await getNotifications(1, 5);
        if (!active) return;
        setNotifications(response.data.data);
        setUnreadCount(response.data.unreadCount);
        setError('');
      } catch {
        if (active) setError('Notifications could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadNotifications();
    const intervalId = window.setInterval(() => void loadNotifications(), 30_000);
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (
        containerRef.current?.contains(target as Node)
        || (target instanceof Element && target.closest('[data-notification-panel]'))
      ) return;
      setOpen(false);
      onClose?.();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        onClose?.();
      }
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener(notificationsChangedEvent, loadNotifications);
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  const openNotification = async (notification: AppNotification) => {
    if (confirmNavigation && !confirmNavigation()) return;
    if (confirmNavigation && !confirmNavigation()) return;
    if (!notification.readAt && !await markRead(notification.id)) return;

    setOpen(false);
    onClose?.();
    if (user?.role === 'ATTENDEE') {
      navigate('/attendee/notifications', { state: { selectedNotificationId: notification.id } });
      return;
    }
    if (appearance === 'header' && user?.role === 'VENDOR') {
      navigate('/vendor/notifications', { state: { selectedNotificationId: notification.id } });
      return;
    }
    navigate(notification.link);
  };

  const viewAllNotifications = () => {
    if (!user || (confirmNavigation && !confirmNavigation())) return;
    setOpen(false);
    onClose?.();
    navigate(allNotificationsPath[user.role]);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (open) onClose?.();
          else refreshNotifications();
          setOpen(current => !current);
        }}
        className={appearance === 'sidebar'
          ? `relative flex shrink-0 items-center gap-1.5 rounded-lg font-medium transition-colors hover:bg-brand-50 hover:text-neutral-950 ${
            compact ? 'w-full px-2.5 py-2 text-[12px]' : 'w-full px-2.5 py-2.5 text-[12px]'
          } ${open ? 'bg-brand-50 text-brand-800' : 'text-neutral-700'}`
          : appearance === 'header'
            ? 'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:bg-brand-50 hover:text-brand-800 disabled:cursor-not-allowed disabled:opacity-50'
            : 'relative flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50'}
      >
        <svg className={appearance === 'sidebar' ? 'h-4 w-4 shrink-0' : appearance === 'header' ? 'h-4 w-4' : 'h-5 w-5'} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V4a2 2 0 10-4 0v1.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0a3 3 0 11-6 0m6 0H9" />
        </svg>
        {appearance === 'sidebar' && <span className="flex-1 text-left">Notifications</span>}
        {unreadCount > 0 && (
          <span aria-hidden="true" className={appearance === 'header'
            ? 'absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full border border-white bg-rose-600 px-0.5 text-[10px] font-bold leading-none text-white'
            : appearance === 'sidebar'
              ? 'ml-auto flex min-h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white'
              : 'absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-rose-600 px-1 text-[10px] font-bold leading-none text-white'}>
            {appearance === 'header' && user?.role !== 'ORGANIZER' ? '' : unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && createPortal(
        <section
          data-notification-panel
          role="region"
          aria-label="Notifications"
          className={`${user?.role === 'VENDOR' ? 'vendor-notification-panel ' : ''}fixed right-3 top-14 z-[60] flex max-h-[calc(100dvh-5rem)] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xl sm:right-5 sm:top-[4.5rem]`}
        >
            <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
              <h2 className="notification-panel-title text-sm font-bold text-neutral-900">Notifications</h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void markAllRead()}
                  className="notification-panel-action text-xs font-semibold text-brand-700 hover:text-brand-900 disabled:opacity-50"
                >
                  Mark all as read
                </button>
              )}
            </div>
            {error && <p role="alert" className="px-4 py-2 text-xs text-rose-700">{error}</p>}
            {loading ? (
              <p role="status" className="px-4 py-8 text-center text-sm text-neutral-500">Loading notifications…</p>
            ) : notifications.length === 0 && !error ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-500">You’re all caught up.</p>
            ) : notifications.length > 0 ? (
              <ul className="min-h-0 flex-1 divide-y divide-neutral-100 overflow-y-auto">
                {notifications.slice(0, recentNotificationLimit).map(notification => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void openNotification(notification)}
                      className={`w-full px-4 py-3 text-left transition-colors hover:bg-neutral-50 ${notification.readAt ? '' : 'bg-brand-50/60'}`}
                    >
                      <span className="flex items-start gap-3">
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.readAt ? 'bg-transparent' : 'bg-amber-500'}`} />
                        <span className="min-w-0">
                          <span className="notification-item-title block text-sm font-semibold text-neutral-900">{notification.title}</span>
                          <span className="notification-item-message mt-1 block text-sm text-neutral-600">{notification.message}</span>
                          <span className="notification-item-date mt-1 block text-xs text-neutral-400">
                            {new Date(notification.createdAt).toLocaleString()}
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {(user?.role === 'VENDOR' || user?.role === 'ATTENDEE' || user?.role === 'ORGANIZER') && (
              <div className="border-t border-neutral-100 p-3 text-right">
                <button type="button" onClick={() => {
                  if (confirmNavigation && !confirmNavigation()) return;
                  setOpen(false);
                  onClose?.();
                  navigate(user?.role === 'VENDOR' ? '/vendor/notifications' : user?.role === 'ORGANIZER' ? '/organizer/notifications' : '/attendee/notifications');
                }} className="text-xs font-semibold text-brand-700 hover:underline">
                  View all notifications
                </button>
              </div>
            )}
        </section>,
        document.body,
      )}
    </div>
  );
}
