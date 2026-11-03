
import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import NotificationItem from '../components/NotificationItem';
import { notificationsMockData } from '../mock/notificationsMockData';
import { NotificationItemData } from '../types/notification.types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

const BLUE = '#344DB5';

export default function NotificationsScreen({ navigation }: any) {
  const [notifications, setNotifications] =
    useState<NotificationItemData[]>(notificationsMockData);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications],
  );

  const handleMarkAllRead = () => {
    setNotifications((current) =>
      current.map((notification) => ({
        ...notification,
        isRead: true,
      })),
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Separate Alerts header bar */}
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.menuButton}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open navigation menu"
            onPress={() => navigation.openDrawer()}
          >
            <MaterialIcons name="menu" size={23} color="#374151" />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>Alerts</Text>
            <Text style={styles.unreadCount}>
              {unreadCount} unread
            </Text>
          </View>
        </View>

        {/* Mark all read - remains visible */}
        <View style={styles.markAllReadRow}>
          <TouchableOpacity
            onPress={handleMarkAllRead}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
          >
            <Text style={styles.markAllReadText}>
              Mark all read
            </Text>
          </TouchableOpacity>
        </View>

        {/* Notification cards */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {notifications.map((item) => (
            <NotificationItem
              key={item.id}
              item={item}
            />
          ))}

          {notifications.length === 0 && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>
                No notifications
              </Text>
              <Text style={styles.emptyMessage}>
                You're all caught up.
              </Text>
            </View>
          )}
        </ScrollView>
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

  menuButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6FA',
  },

  titleContainer: {
    marginLeft: 9,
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
