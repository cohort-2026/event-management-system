import { useCallback, useEffect, useState } from 'react';
import {
  clearNotifications,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationsUpdatedEvent,
  refreshNotifications,
  type AppNotification,
  type NotificationStatus,
  type NotificationStatus,
} from '@/services/notificationService';

export function useNotifications(status: NotificationStatus = 'all'status: NotificationStatus = 'all') {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loadedQuery, setLoadedQuery] = useState('');
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let requestId = 0;
    let firstRequest = true;
    const load = async () => {
      const currentRequest = ++requestId;
      if (firstRequest) {
        firstRequest = false;
        setLoading(true);
        setError('');
      }
      try {
        const response = await getNotifications(page, 20, status1, 20, status);
        if (!active || currentRequest !== requestId) return;
        const nextTotalPages = Math.max(1, response.data.pagination.totalPages);
        if (page > nextTotalPages) {
          setPage(nextTotalPages);
          return;
        }
        setNotifications(response.data.data);
        setUnreadCount(response.data.unreadCount);
        setTotalCount(response.data.pagination.total);
        setTotalPages(nextTotalPages);
        setLoadedQuery(`${page}:${status}`);
        setError('');
      } catch {
        if (active && currentRequest === requestId) setError('Notifications could not be loaded.');
      } finally {
        if (active && currentRequest === requestId) setLoading(false);
      }
    };
    void load();
    const interval = window.setInterval(() => void load(), 30_000);
    window.addEventListener(notificationsUpdatedEvent, load);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener(notificationsUpdatedEvent, load);
    };
  }, [page, statusstatus]);

  const markRead = useCallback(async (id: string) => {
    setBusy(true);
    setError('');
    try {
      await markNotificationRead(id);
      refreshNotifications();
      return true;
    } catch {
      setError('This notification could not be marked as read.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const markAllRead = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      await markAllNotificationsRead();
      refreshNotifications();
    } catch {
      setError('Notifications could not be marked as read.');
    } finally {
      setBusy(false);
    }
  }, []);

  const clearAll = useCallback(async (selectedStatus: NotificationStatus) => {
    setBusy(true);
    setError('');
    try {
      await clearNotifications(selectedStatus);
      window.dispatchEvent(new Event(updatedEvent));
      return true;
    } catch {
      setError('Notifications could not be cleared.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { notifications, unreadCount, totalCount, loading, busy, error, markRead, markAllRead, clearAll };
}
