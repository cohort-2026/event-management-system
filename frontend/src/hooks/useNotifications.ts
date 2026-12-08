import { useCallback, useEffect, useState } from 'react';
import {
  clearNotifications,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type NotificationStatus,
} from '@/services/notificationService';

const updatedEvent = 'organizer-notifications-updated';

export function useNotifications(status: NotificationStatus = 'all') {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let requestId = 0;
    const load = async () => {
      const currentRequest = ++requestId;
      try {
        const response = await getNotifications(1, 20, status);
        if (!active || currentRequest !== requestId) return;
        setNotifications(response.data.data);
        setUnreadCount(response.data.unreadCount);
        setTotalCount(response.data.pagination.total);
        setError('');
      } catch {
        if (active && currentRequest === requestId) setError('Notifications could not be loaded.');
      } finally {
        if (active && currentRequest === requestId) setLoading(false);
      }
    };
    void load();
    const interval = window.setInterval(() => void load(), 30_000);
    window.addEventListener(updatedEvent, load);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener(updatedEvent, load);
    };
  }, [status]);

  const markRead = useCallback(async (id: string) => {
    setBusy(true);
    setError('');
    try {
      await markNotificationRead(id);
      window.dispatchEvent(new Event(updatedEvent));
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
      window.dispatchEvent(new Event(updatedEvent));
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
