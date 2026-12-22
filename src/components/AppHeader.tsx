import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { useUnreadNotificationCount, notificationInbox } from '../modules/notifications/services/notificationInbox';
import { useEffect } from 'react';
import { useSelector } from 'react-redux';

import type { RootState } from '../store';
import { getInitials } from '../utils/getInitials';

type Props = {
  title: string;
  subtitle?: string;
  /** Show a back arrow instead of the menu button (for screens opened on top of the tabs). */
  showBack?: boolean;
  /** Hide the initials circle (used on the Profile screen itself). */
  hideProfile?: boolean;
  /** Hide the bell (used on the Alerts screen itself). */
  hideBell?: boolean;
  /** Extra content shown under the bar, inside the same white header. */
  children?: React.ReactNode;
};

/**
 * The top bar used on every screen:
 * [menu or back]  title / subtitle  ...  [initials -> Profile] [bell -> Alerts]
 */
export default function AppHeader({
  title,
  subtitle,
  showBack = false,
  hideProfile = false,
  hideBell = false,
  children,
}: Props) {
  const navigation = useNavigation<any>();
  const user = useSelector((state: RootState) => state.auth.user);
  const initials = getInitials(user?.fullName || user?.username, '?');
  const unreadCount = useUnreadNotificationCount();
  useEffect(() => { void notificationInbox.refresh(); }, []);
  const useBack = showBack && navigation.canGoBack();

  // Works from any screen, including ones opened on top of the tabs.
  const openProfile = () =>
    navigation.navigate('Main', { screen: 'Home', params: { screen: 'Profile' } });
  const openAlerts = () =>
    navigation.navigate('Alerts');

  return (
    <View style={styles.header}>
      <View style={[styles.bar, children ? styles.barWithExtra : null]}>
        {useBack ? (
          <TouchableOpacity
            style={styles.roundButton}
            activeOpacity={0.8}
            hitSlop={Platform.OS === 'ios' ? { top: 5, bottom: 5, left: 5, right: 5 } : undefined}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
          >
            <MaterialIcons name="arrow-back" size={23} color="#374151" />
          </TouchableOpacity>
        ) : null}

        <View style={styles.titleContainer}>
          <Text
            style={styles.title}
            numberOfLines={1}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {title}
          </Text>
          {!!subtitle && (
            <Text
              style={styles.subtitle}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {subtitle}
            </Text>
          )}
        </View>

        <View style={styles.actions}>
          {!hideBell && (
            <TouchableOpacity
              style={styles.bellButton}
              activeOpacity={0.8}
              hitSlop={Platform.OS === 'ios' ? { top: 4, bottom: 4, left: 4, right: 4 } : undefined}
              accessibilityRole="button"
              accessibilityLabel={
                unreadCount > 0
                  ? `Open notifications, ${unreadCount} unread`
                  : 'Open notifications'
              }
              onPress={openAlerts}
            >
              <MaterialCommunityIcons
                name="bell-outline"
                size={23}
                color="#1F2937"
              />
              {unreadCount > 0 ? (
                <View style={styles.badge}>
                  <Text
                    style={styles.badgeText}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          )}
          {!hideProfile && (
            <TouchableOpacity
              style={styles.avatar}
              activeOpacity={0.8}
              hitSlop={Platform.OS === 'ios' ? { top: 5, bottom: 5, left: 5, right: 5 } : undefined}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              onPress={openProfile}
            >
              <Text
                style={styles.avatarText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
              >
                {initials}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#EEF0F3' },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 12, paddingBottom: 12 },
  barWithExtra: { paddingBottom: 8 },
  roundButton: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F6FA' },
  bellButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  titleContainer: { flex: 1, marginLeft: 9, marginRight: 8, minWidth: 0 },
  title: { fontSize: 18, fontWeight: '800', color: '#182238' },
  subtitle: { marginTop: 2, fontSize: 11, color: '#7B8498' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, ...(Platform.OS === 'ios' ? { flexShrink: 0 } : null) },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#596AF0' },
  avatarText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF', letterSpacing: 0.4 },
  badge: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? -2 : 1,
    right: Platform.OS === 'ios' ? -4 : 0,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 12,
  },
});
