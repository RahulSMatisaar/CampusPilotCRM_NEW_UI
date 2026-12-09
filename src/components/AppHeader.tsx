import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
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
    navigation.navigate('Main', { screen: 'Home', params: { screen: 'Alerts' } });

  return (
    <View style={styles.header}>
      <View style={[styles.bar, children ? styles.barWithExtra : null]}>
        {useBack ? (
          <TouchableOpacity
            style={styles.roundButton}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
          >
            <MaterialIcons name="arrow-back" size={23} color="#374151" />
          </TouchableOpacity>
        ) : null}

        <View style={styles.titleContainer}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {!!subtitle && <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>}
        </View>

        <View style={styles.actions}>
          {!hideProfile && (
            <TouchableOpacity
              style={styles.avatar}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              onPress={openProfile}
            >
              <Text style={styles.avatarText}>{initials}</Text>
            </TouchableOpacity>
          )}
          {!hideBell && (
            <TouchableOpacity
              style={styles.roundButton}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Open notifications"
              onPress={openAlerts}
            >
              <MaterialIcons name={unreadCount > 0 ? "notifications" : "notifications-none"} size={22} color="#374151" />
              {unreadCount > 0 && <View style={styles.notificationDot} />}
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
  titleContainer: { flex: 1, marginLeft: 9, marginRight: 8, minWidth: 0 },
  title: { fontSize: 18, fontWeight: '800', color: '#182238' },
  subtitle: { marginTop: 2, fontSize: 11, color: '#7B8498' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#596AF0' },
  avatarText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF', letterSpacing: 0.4 },
  notificationDot: { position: 'absolute', top: 5, right: 5, width: 9, height: 9, borderRadius: 5, backgroundColor: '#EF4444', borderWidth: 1.5, borderColor: '#FFFFFF' },
});
