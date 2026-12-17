import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import notifee from '@notifee/react-native';

import { getUnreadNotificationCountApi, markNotificationReadApi } from '../../../api/notificationsApi';

/**
 * The unread notification count shared by the Alerts tab badge and the Alerts screen. Refreshed when the screen
 * loads, when a notification push arrives in the foreground, and after marking read.
 */
let unreadCount = 0;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach(listener => listener());

export const notificationInbox = {
  getUnreadCount: () => unreadCount,

  setUnreadCount(count: number) {
    const next = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
    if (Platform.OS === 'ios') {
      void notifee.setBadgeCount(next).catch(() => {});
    }
    if (next === unreadCount) return;
    unreadCount = next;
    emit();
  },

  /** Re-reads the count from the API; failures (offline, signed out) keep the last value. */
  async refresh() {
    try {
      notificationInbox.setUnreadCount(await getUnreadNotificationCountApi());
    } catch (error) {
      console.warn('[Notifications] Could not refresh the unread count:', error);
    }
  },

  /**
   * A tapped CRM push carries its inbox row's id (`notificationId`): mark that row read, then re-read the count.
   * Without an id (older server, or in-app turned off for the event) only the count is refreshed.
   */
  async markReadFromPush(notificationId: unknown) {
    const id = Number(notificationId);
    if (Number.isInteger(id) && id > 0) {
      try {
        await markNotificationReadApi(id);
      } catch (error) {
        console.warn('[Notifications] Could not mark the tapped notification read:', error);
      }
    }
    await notificationInbox.refresh();
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export const useUnreadNotificationCount = () =>
  useSyncExternalStore(notificationInbox.subscribe, notificationInbox.getUnreadCount);
