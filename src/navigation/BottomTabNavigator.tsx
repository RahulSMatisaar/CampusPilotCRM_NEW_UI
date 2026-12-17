import React, { useEffect } from 'react';
import { AppState, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useBottomBarInset } from './useBottomBarInset';

import DashboardScreen from '../modules/dashboard/screens/DashboardScreen';
import LeadsScreen from '../modules/leads/screens/LeadsScreen';
import FollowUpsScreen from '../modules/followup/screens/FollowUpsScreen';
import ReportsScreen from '../modules/reports/screens/ReportsScreen';
import ProfileScreen from '../modules/profile/screens/ProfileScreen';
import NotificationsScreen from '../modules/notifications/screens/NotificationsScreen';
import AdminTeamScreen from '../roles/admin/screens/TeamScreen';
import ManagerTeamScreen from '../roles/reporting-manager/screens/TeamScreen';
import { useRole } from '../roles/useRole';
import { notificationInbox } from '../modules/notifications/services/notificationInbox';
import { useOverdueFollowUpCount } from '../modules/followup/services/followUpApi';

const Tab = createBottomTabNavigator();

const ACTIVE_COLOR = '#2F4AA6';
const INACTIVE_COLOR = '#475569';

const HIDDEN_TAB_OPTIONS = {
  tabBarButton: () => null,
  tabBarItemStyle: { display: 'none' as const },
};

export default function BottomTabNavigator() {
  useEffect(() => {
    void notificationInbox.refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void notificationInbox.refresh();
    });
    return () => subscription.remove();
  }, []);

  const role = useRole();
  const isCounselor = role === 'counselor';
  const TeamComponent = role === 'admin' ? AdminTeamScreen : ManagerTeamScreen;
  const overdueCount = useOverdueFollowUpCount();
  const bottomInset = useBottomBarInset();
  const bottomPadding = Math.max(bottomInset, 8);

  return (
    <Tab.Navigator
      initialRouteName="Dashboard"
      safeAreaInsets={{ bottom: bottomInset }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: ACTIVE_COLOR,
        tabBarInactiveTintColor: INACTIVE_COLOR,

        tabBarButton: ({ delayLongPress, ...props }: any) => (
          <TouchableOpacity
            {...props}
            delayLongPress={delayLongPress ?? undefined}
            activeOpacity={0.85}
          />
        ),

        tabBarStyle: {
          height: 64 + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: 7,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E5E7EB',
          elevation: 0,
          shadowOpacity: 0,
        },

        tabBarLabel: ({ focused, color, children }) => (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit={Platform.OS === 'ios'}
            minimumFontScale={Platform.OS === 'ios' ? 0.85 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
            style={[
              styles.tabLabel,
              { color, fontWeight: focused ? '700' : '500' },
            ]}
          >
            {children}
          </Text>
        ),

        tabBarIcon: ({ focused, color }) => {
          let iconNode: React.ReactNode;

          switch (route.name) {
            case 'Dashboard':
              iconNode = (
                <Ionicons
                  name={focused ? 'home' : 'home-outline'}
                  size={21}
                  color={color}
                />
              );
              break;

            case 'Leads':
              iconNode = (
                <MaterialCommunityIcons
                  name={focused ? 'contacts' : 'contacts-outline'}
                  size={21}
                  color={color}
                />
              );
              break;

            case 'FollowUps':
              iconNode = (
                <View style={styles.iconWithBadge}>
                  <MaterialCommunityIcons
                    name={focused ? 'calendar-check' : 'calendar-check-outline'}
                    size={21}
                    color={color}
                  />
                  {overdueCount > 0 ? (
                    <View style={styles.badge}>
                      <Text
                        style={styles.badgeText}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
                      >
                        {overdueCount > 99 ? '99+' : overdueCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
              break;

            case 'Team':
              iconNode = (
                <MaterialCommunityIcons
                  name={focused ? 'account-group' : 'account-group-outline'}
                  size={22}
                  color={color}
                />
              );
              break;

            case 'Reports':
              iconNode = (
                <MaterialCommunityIcons
                  name="chart-line"
                  size={21}
                  color={color}
                />
              );
              break;

            case 'Profile':
              iconNode = (
                <Ionicons
                  name={focused ? 'person-circle' : 'person-circle-outline'}
                  size={23}
                  color={color}
                />
              );
              break;

            default:
              iconNode = (
                <Ionicons
                  name="ellipse-outline"
                  size={21}
                  color={color}
                />
              );
          }

          return (
            <View style={[styles.iconPill, focused && styles.iconPillActive]}>
              {iconNode}
            </View>
          );
        },
      })}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ tabBarLabel: 'Home' }}
      />

      <Tab.Screen
        name="Leads"
        component={LeadsScreen}
      />

      <Tab.Screen
        name="FollowUps"
        component={FollowUpsScreen}
        options={{ tabBarLabel: 'Follow-ups' }}
      />

      <Tab.Screen
        name="Team"
        component={TeamComponent}
        options={isCounselor ? HIDDEN_TAB_OPTIONS : { tabBarLabel: 'Team' }}
      />

      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{ tabBarLabel: 'Reports' }}
      />

      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={isCounselor ? { tabBarLabel: 'Profile' } : HIDDEN_TAB_OPTIONS}
      />

      {/*
       * Alerts is opened from the bell in the top bar, so it has no tab button.
       * It stays inside the tab navigator so its own header keeps working.
       */}
      <Tab.Screen
        name="Alerts"
        component={NotificationsScreen}
        options={HIDDEN_TAB_OPTIONS}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 54,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: '#E9EEFF',
  },
  tabLabel: {
    fontSize: 11.5,
    marginTop: 3,
    ...(Platform.OS === 'ios' ? { paddingHorizontal: 2 } : null),
  },
  iconWithBadge: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#DC2626',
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
