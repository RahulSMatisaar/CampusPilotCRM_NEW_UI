import { useSyncExternalStore } from 'react';

import { getUnreadNotificationCountApi } from '../../../api/notificationsApi';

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
    const next = Math.max(0, count);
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

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export const useUnreadNotificationCount = () =>
  useSyncExternalStore(notificationInbox.subscribe, notificationInbox.getUnreadCount);
