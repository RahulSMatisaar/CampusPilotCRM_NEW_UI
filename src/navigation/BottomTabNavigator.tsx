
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
import TeamScreenRM from '../roles/reporting-manager/screens/TeamScreen';
import TeamScreenAdmin from '../roles/admin/screens/TeamScreen';
import { useRole } from '../roles/useRole';

const Tab = createBottomTabNavigator();

export default function BottomTabNavigator() {
  const insets = useSafeAreaInsets();
  const role = useRole();
  const isCounselor = role === 'counselor';
  const TeamScreen = role === 'admin' ? TeamScreenAdmin : TeamScreenRM;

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

            case 'Team':
              iconName = 'supervisor-account';
              break;

            case 'Reports':
              iconName = 'analytics';
              break;

            case 'Profile':
              iconName = 'person';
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

      {/* Reporting manager and admin get a Team tab before Reports. */}
      {!isCounselor && (
        <Tab.Screen
          name="Team"
          component={TeamScreen}
        />
      )}

      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
      />

      {/*
       * Counselor: Profile is a normal tab.
       * Reporting manager / admin: Profile has no tab button (it is opened from
       * the initials circle in the top bar and from the menu), so the five
       * tabs are Home, Leads, Follow-ups, Team, Reports.
       */}
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={
          isCounselor
            ? undefined
            : {
                tabBarButton: () => null,
                tabBarItemStyle: { display: 'none' },
              }
        }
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
