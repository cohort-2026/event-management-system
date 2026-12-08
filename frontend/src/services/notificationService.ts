import api from '@/services/api';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export type NotificationStatus = 'all' | 'read' | 'unread';

export const notificationsChangedEvent = 'eventms:notifications-changed';

const notifyNotificationsChanged = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(notificationsChangedEvent));
  }
};

export type NotificationStatus = 'all' | 'read' | 'unread';

export const notificationsUpdatedEvent = 'organizer-notifications-updated';

export const refreshNotifications = () => window.dispatchEvent(new Event(notificationsUpdatedEvent));

export const getNotifications = (page = 1, limit = 20, status: NotificationStatus = 'all', status: NotificationStatus = 'all') =>
  api.get<{
    success: boolean;
    data: AppNotification[];
    unreadCount: number;
    pagination: { page: number; limit: number; pageSize: number; total: number; totalPages: number };
  }>('/notifications', { params: { page, limit, status } });

  export const markNotificationRead = async (id: string) => {
    const response = await api.patch<{ success: boolean; message: string }>(`/notifications/${encodeURIComponent(id)}/read`);
    notifyNotificationsChanged();
    return response;
  };

  export const markAllNotificationsRead = async () => {
    const response = await api.patch<{ success: boolean; message: string }>('/notifications/read-all');
    notifyNotificationsChanged();
    return response;
  };

  export const deleteNotification = async (id: string) => {
    const response = await api.delete<{ success: boolean; message: string }>(`/notifications/${encodeURIComponent(id)}`);
    notifyNotificationsChanged();
    return response;
  };

  export const clearNotifications = async () => {
    const response = await api.delete<{ success: boolean; deletedCount: number; message: string }>('/notifications');
    notifyNotificationsChanged();
    return response;
  };

export const clearNotifications = (status: NotificationStatus) =>
  api.delete<{ success: boolean; deletedCount: number }>('/notifications', { params: { status } });
