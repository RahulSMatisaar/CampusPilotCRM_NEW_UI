import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import NotificationItem from '../components/NotificationItem';
import {
  NotificationInboxItem,
  NotificationItemData,
  NotificationKind,
} from '../types/notification.types';
import {
  getNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from '../../../api/notificationsApi';
import {
  notificationInbox,
  useUnreadNotificationCount,
} from '../services/notificationInbox';
import { openNotificationTarget } from '../services/notificationLinks';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

const BLUE = '#344DB5';
const PAGE_SIZE = 20;

const kindOf = (item: NotificationInboxItem): NotificationKind =>
  item.entityType === 'followUp' ? 'followUp'
    : item.entityType === 'lead' ? 'lead'
    : 'other';

/** "8:05 AM" today, else "29 Oct". */
const timeLabelOf = (createdAt: string) => {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return '';
  return at.toDateString() === new Date().toDateString()
    ? at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : at.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

const toItemData = (item: NotificationInboxItem): NotificationItemData => ({
  id: String(item.id),
  kind: kindOf(item),
  title: item.title,
  message: item.message,
  timeLabel: timeLabelOf(item.createdAt),
  isRead: item.isRead,
});

/** Alerts screen: the signed-in user's notifications from the API, newest first, with paging and pull to refresh. */
export default function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const [notifications, setNotifications] = useState<NotificationInboxItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const pageRef = useRef(1);
  const loadingMoreRef = useRef(false);
  const unreadCount = useUnreadNotificationCount();

  const loadFirstPage = useCallback(async () => {
    try {
      const result = await getNotificationsApi(1, PAGE_SIZE);
      pageRef.current = 1;
      setNotifications(result.items ?? []);
      setTotal(result.total ?? 0);
      notificationInbox.setUnreadCount(result.unreadCount ?? 0);
      setError('');
    } catch (loadError) {
      console.warn('[Notifications] Could not load notifications:', loadError);
      setError('Could not load notifications. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadFirstPage();
    }, [loadFirstPage]),
  );

  const handleRefresh = () => {
    setRefreshing(true);
    void loadFirstPage();
  };

  const handleLoadMore = async () => {
    if (loadingMoreRef.current || notifications.length >= total) return;
    loadingMoreRef.current = true;
    try {
      const result = await getNotificationsApi(pageRef.current + 1, PAGE_SIZE);
      pageRef.current += 1;
      setNotifications(current => [
        ...current,
        ...(result.items ?? []).filter(item => !current.some(existing => existing.id === item.id)),
      ]);
      setTotal(result.total ?? 0);
    } catch (loadError) {
      console.warn('[Notifications] Could not load more notifications:', loadError);
    } finally {
      loadingMoreRef.current = false;
    }
  };

  const handleOpen = (item: NotificationInboxItem) => {
    void trackGoogleAnalyticsEvent('notification_opened', { source: 'inbox' });
    if (!item.isRead) {
      setNotifications(current =>
        current.map(n => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      notificationInbox.setUnreadCount(unreadCount - 1);
      markNotificationReadApi(item.id).catch(() => notificationInbox.refresh());
    }
    openNotificationTarget(item);
  };

  const handleMarkAllRead = () => {
    void trackGoogleAnalyticsEvent('notifications_mark_all_read');
    setNotifications(current =>
      current.map(notification => ({
        ...notification,
        isRead: true,
      })),
    );
    notificationInbox.setUnreadCount(0);
    markAllNotificationsReadApi().catch(() => notificationInbox.refresh());
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Notifications header bar */}
        <View style={styles.headerBar}>
          {navigation.canGoBack() && (
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => navigation.goBack()}
            >
              <MaterialIcons name="arrow-back" size={23} color="#374151" />
            </TouchableOpacity>
          )}
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>Notifications</Text>
            <Text style={styles.unreadCount}>
              {unreadCount} unread
            </Text>
          </View>
        </View>

        {/* Mark all read - remains visible */}
        <View style={styles.markAllReadRow}>
          <TouchableOpacity
            onPress={handleMarkAllRead}
            disabled={unreadCount === 0}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
          >
            <Text style={[styles.markAllReadText, unreadCount === 0 && styles.disabledText]}>
              Mark all read
            </Text>
          </TouchableOpacity>
        </View>

        {/* Notification cards */}
        {loading ? (
          <ActivityIndicator style={styles.loader} color={BLUE} />
        ) : (
          <FlatList
            style={styles.scrollView}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            data={notifications}
            keyExtractor={item => String(item.id)}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`${item.isRead ? '' : 'Unread. '}${item.title}. ${item.message}`}
                onPress={() => handleOpen(item)}
              >
                <NotificationItem item={toItemData(item)} />
              </TouchableOpacity>
            )}
            onEndReached={() => void handleLoadMore()}
            onEndReachedThreshold={0.4}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[BLUE]} />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyTitle}>
                  {error ? 'Something went wrong' : 'No notifications'}
                </Text>
                <Text style={styles.emptyMessage}>
                  {error || "You're all caught up."}
                </Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F4F6FB',
  },

  container: {
    flex: 1,
    backgroundColor: '#F4F6FB',
  },

  headerBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E6EAF2',
    flexDirection: 'row',
    alignItems: 'center',
  },

  backButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6FA',
  },

  titleContainer: {
    marginLeft: 0,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#172033',
  },

  unreadCount: {
    marginTop: 2,
    fontSize: 11,
    color: '#7B8498',
  },

  markAllReadRow: {
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
  },

  markAllReadText: {
    color: BLUE,
    fontSize: 11,
    fontWeight: '600',
  },

  disabledText: {
    color: '#9AA3B5',
  },

  loader: {
    marginTop: 40,
  },

  scrollView: {
    flex: 1,
  },

  listContent: {
    paddingHorizontal: 10,
    paddingBottom: 24,
  },

  emptyContainer: {
    paddingVertical: 40,
    paddingHorizontal: 16,
    alignItems: 'center',
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#263247',
  },

  emptyMessage: {
    marginTop: 5,
    fontSize: 12,
    color: '#7B8498',
  },
});
