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

export const notificationsUpdatedEvent = 'organizer-notifications-updated';

export const refreshNotifications = () => window.dispatchEvent(new Event(notificationsUpdatedEvent));

export const getNotifications = (page = 1, limit = 20, status: NotificationStatus = 'all') =>
  api.get<{
    success: boolean;
    data: AppNotification[];
    unreadCount: number;
    pagination: { page: number; limit: number; pageSize: number; total: number; totalPages: number };
  }>('/notifications', { params: { page, limit, status } });

export const markNotificationRead = (id: string) =>
  api.patch<{ success: boolean; message: string }>(`/notifications/${encodeURIComponent(id)}/read`);

export const markAllNotificationsRead = () =>
  api.patch<{ success: boolean; message: string }>('/notifications/read-all');
