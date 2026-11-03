import baseApi from './baseApi';

import { API_ENDPOINTS } from '../../config/endpoints';

import type { NotificationInboxPage } from '../modules/notifications/types/notification.types';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export const getNotificationsApi = async (
  page = 1,
  pageSize = 20,
  unreadOnly = false,
): Promise<NotificationInboxPage> => {
  const response = await baseApi.get<ApiResponse<NotificationInboxPage>>(
    API_ENDPOINTS.NOTIFICATIONS.LIST,
    { params: { page, pageSize, unreadOnly } },
  );

  return response.data.data;
};

export const getUnreadNotificationCountApi = async (): Promise<number> => {
  const response = await baseApi.get<ApiResponse<number>>(
    API_ENDPOINTS.NOTIFICATIONS.UNREAD_COUNT,
  );

  return Number(response.data.data ?? 0);
};

export const markNotificationReadApi = (id: number) =>
  baseApi.post(API_ENDPOINTS.NOTIFICATIONS.READ(id));

export const markAllNotificationsReadApi = () =>
  baseApi.post(API_ENDPOINTS.NOTIFICATIONS.READ_ALL);
