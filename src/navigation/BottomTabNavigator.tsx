
import React, { useEffect } from 'react';
import { AppState, TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DashboardScreen from '../modules/dashboard/screens/DashboardScreen';
import LeadsScreen from '../modules/leads/screens/LeadsScreen';
import ActivitiesScreen from '../modules/activities/screens/ActivitiesScreen';
import WhatsAppScreen from '../modules/whatsapp/screens/WhatsAppScreen';
import AnalyticsScreen from '../modules/analytics/screens/AnalyticsScreen';
import FollowUpsScreen from '../modules/followup/screens/FollowUpsScreen';
import NotificationsScreen from '../modules/notifications/screens/NotificationsScreen';
import { notificationInbox, useUnreadNotificationCount } from '../modules/notifications/services/notificationInbox';

const Tab = createBottomTabNavigator();

export default function BottomTabNavigator() {
  const unreadNotifications = useUnreadNotificationCount();

  // Alerts badge: read when the tabs open (signed in) and whenever the app comes back to the foreground.
  useEffect(() => {
    void notificationInbox.refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void notificationInbox.refresh();
    });
    return () => subscription.remove();
  }, []);
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      initialRouteName="Dashboard"
      screenOptions={({ route }) => ({
        headerShown: false,

        tabBarActiveTintColor: '#596AF0',
        tabBarInactiveTintColor: '#9CA3AF',

        // Replace the default Android ripple/highlight with no press shadow.
        tabBarButton: ({ delayLongPress, ...props }: any) => (
          <TouchableOpacity
            {...props}
            delayLongPress={delayLongPress ?? undefined}
            activeOpacity={1}
          />
        ),

        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 8,
          elevation: 0,
          shadowOpacity: 0,
          borderTopWidth: 0,
        },

        tabBarIcon: ({ color, size }) => {
          // WhatsApp uses MaterialCommunityIcons
          if (route.name === 'WhatsApp') {
            return (
              <MaterialCommunityIcons
                name="whatsapp"
                size={size}
                color={color}
              />
            );
          }

          // All other tabs use MaterialIcons
          let iconName: React.ComponentProps<
            typeof MaterialIcons
          >['name'];

          switch (route.name) {
            case 'Dashboard':
              iconName = 'home';
              break;

            case 'Leads':
              iconName = 'groups';
              break;

            case 'Activities':
              iconName = 'event-note';
              break;

            case 'FollowUps':
              iconName = 'event-available';
              break;

            case 'Alerts':
              iconName = 'notifications-none';
              break;

            case 'Analytics':
              iconName = 'analytics';
              break;

            default:
              iconName = 'dashboard';
          }

          return (
            <MaterialIcons
              name={iconName}
              size={size}
              color={color}
            />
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
        name="Alerts"
        component={NotificationsScreen}
        options={{
          tabBarLabel: 'Alerts',
          tabBarBadge: unreadNotifications > 0 ? (unreadNotifications > 99 ? '99+' : unreadNotifications) : undefined,
        }}
      />

      <Tab.Screen
        name="WhatsApp"
        component={WhatsAppScreen}
      />

      {/*
      <Tab.Screen
        name="Analytics"
        component={AnalyticsScreen}
      />
      */}
    </Tab.Navigator>
  );
}
