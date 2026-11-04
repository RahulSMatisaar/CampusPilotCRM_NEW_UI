
import React from 'react';
import { TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DashboardScreen from '../modules/dashboard/screens/DashboardScreen';
import LeadsScreen from '../modules/leads/screens/LeadsScreen';
import ActivitiesScreen from '../modules/activities/screens/ActivitiesScreen';
import FollowUpsScreen from '../modules/followup/screens/FollowUpsScreen';
import NotificationsScreen from '../modules/notifications/screens/NotificationsScreen';
import ReportsScreen from '../modules/reports/screens/ReportsScreen';
import ProfileScreen from '../modules/profile/screens/ProfileScreen';

const Tab = createBottomTabNavigator();

export default function BottomTabNavigator() {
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

            case 'Reports':
              iconName = 'analytics';
              break;

            case 'Profile':
              iconName = 'person';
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
        name="Reports"
        component={ReportsScreen}
      />

      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
      />

      {/*
       * Alerts is opened from the bell in the top bar, so it has no tab button.
       * It stays inside the tab navigator so its own header (menu button) keeps working.
       */}
      <Tab.Screen
        name="Alerts"
        component={NotificationsScreen}
        options={{
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
        }}
      />
    </Tab.Navigator>
  );
}
